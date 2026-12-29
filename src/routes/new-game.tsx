import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { supabase, getSessionUser, getLocalSession } from '@/lib/supabase'
import { fetchGroupMembers } from '@/lib/socialSupabase'
import { useSettingsStore, useGameStore } from '@/stores/gameStore'
import { AnimatePresence } from 'framer-motion'
import { ChevronDown, Plus } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { loadGameWithRounds, syncCreateGame } from '@/lib/gameSync'
import type {
  BatakVariant,
  Game,
  GameEnding,
  GameSubtype,
  GameType,
  OkeyYuzbirSettings,
  SayiliOkeySettings,
  ScoreGameSettings,
  ScoreGameType,
} from '@/types'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Segmented } from '@/components/ui/Segmented'
import { PageHeader } from '@/components/layout/PageHeader'
import { PlayerPickerSheet } from '@/components/newGame/PlayerPickerSheet'
import { OnOffToggle, SettingRow, StackedSetting } from '@/components/newGame/SettingRows'
import { NumberStepper } from '@/components/ui/NumberStepper'
import { TargetInput } from '@/components/ui/TargetInput'
import { TextField } from '@/components/ui/TextField'
import {
  DEFAULT_101_SETTINGS,
  DEFAULT_SAYILI_SETTINGS,
  DEFAULT_SCORE_SETTINGS,
  getScoreSettings,
  getTotalRounds,
  isEsliGame,
  isSayiliGame,
  isScoreGameType,
} from '@/lib/gameTypes'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { GameRulesModal } from '@/components/GameRulesModal'
import type { GameRulesKey } from '@/lib/gameRules'

export const Route = createFileRoute('/new-game')({
  // again: kadrosu ve ayarları tekrarlanacak oyun
  validateSearch: (search: Record<string, unknown>): { group?: string; again?: string } => ({
    group: typeof search.group === 'string' ? search.group : undefined,
    again: typeof search.again === 'string' ? search.again : undefined,
  }),
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: NewGamePage,
})

type MainCategory = 'cezali' | 'sayili' | '101' | 'bankolu' | ScoreGameType

const MAX_PLAYERS = 4

const CATEGORY_BY_TYPE: Record<GameType, MainCategory> = {
  cezali_okey: 'cezali',
  cezali_esli: 'cezali',
  sayili_okey: 'sayili',
  '101_okey': '101',
  bankolu_cezali_okey: 'bankolu',
  pisti: 'pisti',
  king: 'king',
  batak: 'batak',
  serbest: 'serbest',
}

interface GameTypeOption {
  key: MainCategory
  gameType: GameType
  label: string
  description: string
  rules?: GameRulesKey
  // Verilmezse iki, üç ya da dört kişi
  playerCounts?: number[]
}

const OKEY_TYPES: GameTypeOption[] = [
  { key: 'cezali', gameType: 'cezali_okey', label: 'Cezalı', description: 'Elde kalan taş, okeyin rengine göre katlanıp ceza yazılır.', rules: 'cezali_okey' },
  { key: '101', gameType: '101_okey', label: '101', description: 'Yüz birle el açılır, açamayan 202 yazar.', rules: 'yuzbir_okey' },
  { key: 'bankolu', gameType: 'bankolu_cezali_okey', label: 'Bankolu', description: 'Cezalı gibi, ama herkes oyun boyunca bir kez banko demek zorunda.', rules: 'bankolu_cezali_okey' },
  { key: 'sayili', gameType: 'sayili_okey', label: 'Sayılı', description: 'Her bitiş sayını düşürür, sıfıra ilk inen kazanır.', rules: 'sayili_okey' },
]

const OTHER_TYPES: GameTypeOption[] = [
  { key: 'pisti', gameType: 'pisti', label: 'Pişti', description: 'Topladığın kartlar ve piştiler puan olur, hedefe ilk ulaşan kazanır.', rules: 'pisti' },
  { key: 'king', gameType: 'king', label: 'King', description: 'Dört kişi 20 el oynar: 12 ceza, 8 koz. En çok puan kazanır.', rules: 'king', playerCounts: [4] },
  { key: 'batak', gameType: 'batak', label: 'Batak', description: 'Sözünü tutan dediği kadar yazar, batan dediği kadar eksi.', rules: 'batak', playerCounts: [3, 4] },
  { key: 'serbest', gameType: 'serbest', label: 'Serbest', description: 'Listede olmayan her oyun için: puanları kendin yazarsın.' },
]

const TYPE_GROUPS = [
  { title: 'Okey', types: OKEY_TYPES },
  { title: 'Diğer oyunlar', types: OTHER_TYPES },
]

const DEFAULT_PLAYER_COUNTS = [2, 3, MAX_PLAYERS]

const ENDING_LABELS: Record<GameEnding, string> = {
  manual: 'Ben bitiririm',
  rounds: 'El sayısı',
  target: 'Hedef puan',
}

function NewGamePage() {
  const navigate = useNavigate()
  const { group: groupId, again: againId } = Route.useSearch()
  const { settings: cezaliSettings } = useSettingsStore()
  const { startGame } = useGameStore()

  const [userId, setUserId] = useState<string | null>(null)
  const [category, setCategory] = useState<MainCategory>('cezali')
  const [subtype, setSubtype] = useState<GameSubtype>('solo')
  const [names, setNames] = useState<string[]>(['', '', '', ''])
  // Açık olan yer seçme penceresi
  const [seat, setSeat] = useState<number | null>(null)
  const [playerCount, setPlayerCount] = useState(4)
  const [totalRounds, setTotalRounds] = useState(cezaliSettings.defaultRounds)
  const [sayiliSettings, setSayiliSettings] = useState<SayiliOkeySettings>(DEFAULT_SAYILI_SETTINGS)
  const [yuzbirSettings, setYuzbirSettings] = useState<OkeyYuzbirSettings>(DEFAULT_101_SETTINGS)
  const [scoreSettings, setScoreSettings] = useState(DEFAULT_SCORE_SETTINGS)
  const [winnersCount, setWinnersCount] = useState(1)
  const { players: savedPlayers, avatarOf } = useSavedPlayers()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showRules, setShowRules] = useState(false)
  const [showDrops, setShowDrops] = useState(false)

  const selectedType = [...OKEY_TYPES, ...OTHER_TYPES].find((t) => t.key === category)!
  const scoreType = isScoreGameType(category) ? category : null
  const score = scoreType && scoreSettings[scoreType]
  const updateScore = (changes: Partial<ScoreGameSettings>) => {
    if (scoreType) setScoreSettings((prev) => ({ ...prev, [scoreType]: { ...prev[scoreType], ...changes } }))
  }

  // King ve koz maçada herkes kendine oynar
  const canPair = category !== 'king' && !(category === 'batak' && score?.batakVariant === 'koz_maca')
  const isEsli = subtype === 'esli' && canPair
  const playerCounts = selectedType.playerCounts ?? DEFAULT_PLAYER_COUNTS
  const effectivePlayerCount = isEsli ? 4 : playerCounts.includes(playerCount) ? playerCount : MAX_PLAYERS
  // En az bir kişi kaybetmeli; eşlide tek takım kazanır
  const maxWinners = isEsli ? 1 : effectivePlayerCount - 1
  const effectiveWinners = Math.min(winnersCount, maxWinners)

  useEffect(() => {
    getSessionUser().then(({ data }) => setUserId(data.user?.id ?? null))
  }, [])

  // Gruptan başlatılan oyunda üyeler hazır gelir, kişi kendini ilk sırada görür
  useEffect(() => {
    if (!groupId || !navigator.onLine) return
    const fillFromGroup = async () => {
      const [{ data: { user } }, { data: members }] = await Promise.all([
        supabase.auth.getUser(),
        fetchGroupMembers(groupId),
      ])
      const memberNames = [...members]
        .sort((a, b) => Number(b.user_id === user?.id) - Number(a.user_id === user?.id))
        .map((m) => m.profiles?.display_name?.trim())
        .filter((name): name is string => !!name)
        .slice(0, MAX_PLAYERS)
      if (memberNames.length < 2) return

      setPlayerCount(memberNames.length)
      setNames((prev) => prev.map((_, i) => memberNames[i] ?? ''))
    }
    fillFromGroup()
  }, [groupId])

  // Aynı kadroyla yeniden: oyuncular, tür ve ayarlar o oyundan gelir
  useEffect(() => {
    if (!againId) return
    loadGameWithRounds(againId).then(({ game }) => {
      if (!game) return
      const { settings } = game
      setCategory(CATEGORY_BY_TYPE[game.game_type])
      setSubtype(isEsliGame(game) ? 'esli' : 'solo')
      setNames((prev) => prev.map((_, i) => game.players[i] ?? ''))
      setPlayerCount(game.players.length)
      setWinnersCount(settings.winnersCount ?? 1)
      const savedScore = getScoreSettings(game)
      if (savedScore) {
        setScoreSettings((prev) => ({ ...prev, [game.game_type]: { ...savedScore, note: undefined } }))
        if (savedScore.ending === 'rounds' && game.game_type !== 'king') setTotalRounds(game.total_rounds)
      } else if (isSayiliGame(game)) {
        setSayiliSettings({ ...DEFAULT_SAYILI_SETTINGS, ...(settings as SayiliOkeySettings) })
      } else {
        setTotalRounds(game.total_rounds)
      }
      if (game.game_type === '101_okey') {
        setYuzbirSettings({ ...DEFAULT_101_SETTINGS, ...(settings as OkeyYuzbirSettings) })
      }
    })
  }, [againId])

  const fillSeat = (index: number, name: string) => {
    setError('')
    const next = names.map((prev, i) => (i === index ? name : prev))
    setNames(next)
    // Boş yer kaldıkça pencere sıradakine geçer
    const empty = next.slice(0, effectivePlayerCount).findIndex((n) => !n)
    setSeat(name && empty !== -1 ? empty : null)
  }

  const getPlayerNames = (): string[] =>
    names.slice(0, effectivePlayerCount).map((name, i) => name || `Oyuncu ${i + 1}`)

  const handleStart = async () => {
    const filledNames = getPlayerNames()

    // Skorlar isimle tutulduğu için aynı isim iki oyuncunun puanını birbirine yazar
    if (new Set(filledNames.map((n) => n.toLocaleLowerCase('tr'))).size !== filledNames.length) {
      setError('Aynı isim iki kez kullanılamaz')
      return
    }
    if (score?.ending === 'target' && !score.target) {
      setError('Hedef puanı yaz')
      return
    }

    const { data: { user } } = await getSessionUser()
    if (!user) {
      navigate({ to: '/auth' })
      return
    }

    setLoading(true)
    setError('')

    const gameId = uuidv4()
    const teams = isEsli
      ? [[filledNames[0], filledNames[1]], [filledNames[2], filledNames[3]]] as string[][]
      : null

    const gameData = {
      id: gameId,
      user_id: user.id,
      recorded_by: user.id,
      game_type: selectedType.gameType,
      game_subtype: isEsli ? ('esli' as const) : ('solo' as const),
      status: 'active' as const,
      total_rounds:
        scoreType && score
          ? getTotalRounds(scoreType, score, totalRounds)
          : category === 'sayili'
            ? 99
            : totalRounds,
      players: filledNames,
      teams,
      katlamali: category === '101' ? yuzbirSettings.katlamali : undefined,
      banko_history: category === 'bankolu' ? {} : undefined,
      settings: score
        ? { ...score, winnersCount: effectiveWinners }
        : category === 'sayili'
        ? { ...sayiliSettings, winnersCount: effectiveWinners }
        : category === '101'
          ? { ...yuzbirSettings, winnersCount: effectiveWinners }
          : { ...cezaliSettings, winnersCount: effectiveWinners },
      finished_at: null,
    }

    const localGame: Game = {
      ...gameData,
      created_at: new Date().toISOString(),
    }

    const { error: createError } = await syncCreateGame(gameData)

    if (createError) {
      console.error('Create game error:', createError)
      setError('Oyun başlatılamadı: ' + createError.message)
      setLoading(false)
      return
    }

    startGame(localGame)
    navigate({ to: '/game/$gameId', params: { gameId }, replace: true })
    setLoading(false)
  }

  const seated = names.slice(0, effectivePlayerCount)
  const emptySeat = seated.findIndex((name) => !name)
  const seatedKeys = new Set(seated.map((name) => name.toLocaleLowerCase('tr')))
  const quickPlayers =
    emptySeat === -1 ? [] : savedPlayers.filter((p) => !seatedKeys.has(p.name.toLocaleLowerCase('tr'))).slice(0, 12)

  const renderSeat = (i: number) => (
    <button
      key={i}
      type="button"
      onClick={() => setSeat(i)}
      aria-label={names[i] ? `${names[i]}, değiştir` : `${i + 1}. oyuncuyu seç`}
      className="min-w-0 rounded-2xl bg-raised active:bg-line px-1 pt-3 pb-2.5 flex flex-col items-center gap-2"
    >
      {names[i] ? (
        <PlayerAvatar name={names[i]} avatarUrl={avatarOf(names[i])} tone={i} size={62} />
      ) : (
        <span className="w-[62px] h-[62px] rounded-full border-2 border-dashed border-line-strong text-soft flex items-center justify-center">
          <Plus size={24} />
        </span>
      )}
      <span className={`max-w-full truncate font-medium ${names[i] ? 'text-white' : 'text-muted'}`}>
        {names[i] || `Oyuncu ${i + 1}`}
      </span>
    </button>
  )

  const updateSayili = (changes: Partial<SayiliOkeySettings>) =>
    setSayiliSettings((prev) => ({ ...prev, ...changes }))

  return (
    <div className="min-h-dvh">
      <PageHeader title="Yeni oyun" />

      <main className="px-4 pt-1 pb-36 max-w-lg mx-auto space-y-7">
        <section>
          {TYPE_GROUPS.map((group) => (
            <div key={group.title} className="mb-4">
              <h2 className="text-soft text-sm font-medium mb-2 px-1">{group.title}</h2>
              <div className="grid grid-cols-4 gap-2">
                {group.types.map((type) => {
                  const isSelected = category === type.key
                  return (
                    <button
                      key={type.key}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        setCategory(type.key)
                        setError('')
                      }}
                      className={`h-14 rounded-2xl font-semibold ${
                        isSelected
                          ? 'bg-tile text-tile-ink shadow-[0_3px_0_var(--color-tile-edge)]'
                          : 'bg-surface text-white active:bg-raised'
                      }`}
                    >
                      {type.label}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 min-h-10 px-1">
            <p className="text-soft text-sm">{selectedType.description}</p>
            {selectedType.rules && (
              <button
                type="button"
                onClick={() => setShowRules(true)}
                className="h-10 px-1 text-accent-bright text-sm font-medium shrink-0"
              >
                Kurallar
              </button>
            )}
          </div>
          {category === 'serbest' && (
            <div className="mt-3">
              <TextField
                label="Oyunun adı"
                hideLabel
                placeholder="Oyunun adı, örneğin Tavla"
                value={score?.gameName ?? ''}
                maxLength={24}
                onChange={(e) => updateScore({ gameName: e.target.value })}
              />
            </div>
          )}
          {category === 'batak' && (
            <div className="mt-3">
              <Segmented
                options={[
                  { value: 'ihaleli' as BatakVariant, label: 'İhaleli' },
                  { value: 'koz_maca' as BatakVariant, label: 'Koz maça' },
                ]}
                value={score?.batakVariant ?? 'ihaleli'}
                onChange={(batakVariant) => updateScore({ batakVariant })}
              />
            </div>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-white text-lg font-semibold px-1">Oyuncular</h2>
            {canPair && (
              <div className="w-40">
                <Segmented
                  size="sm"
                  options={[
                    { value: 'solo' as GameSubtype, label: 'Tekli' },
                    { value: 'esli' as GameSubtype, label: 'Eşli' },
                  ]}
                  value={subtype}
                  onChange={setSubtype}
                />
              </div>
            )}
          </div>

          {isEsli ? (
            <div className="grid grid-cols-2 gap-2">
              {[0, 1].map((team) => (
                <div key={team} className="bg-surface rounded-3xl p-1.5">
                  <p className="text-soft text-sm text-center h-8 flex items-center justify-center">{team + 1}. takım</p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {renderSeat(team * 2)}
                    {renderSeat(team * 2 + 1)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              <div
                className="grid gap-1.5 p-1.5 bg-surface rounded-3xl"
                style={{ gridTemplateColumns: `repeat(${effectivePlayerCount}, minmax(0, 1fr))` }}
              >
                {seated.map((_, i) => renderSeat(i))}
              </div>
              {playerCounts.length > 1 && (
                <div className="mt-2">
                  <Segmented
                    size="sm"
                    options={playerCounts.map((count) => ({ value: count, label: `${count} kişi` }))}
                    value={effectivePlayerCount}
                    onChange={setPlayerCount}
                  />
                </div>
              )}
            </>
          )}

          {quickPlayers.length > 0 && (
            <div className="flex gap-3 overflow-x-auto no-scrollbar mt-5 -mx-4 px-4 pb-1">
              {quickPlayers.map((player) => (
                <button
                  key={player.id}
                  type="button"
                  aria-label={`${player.name} otursun`}
                  onClick={() => setNames((prev) => prev.map((name, i) => (i === emptySeat ? player.name : name)))}
                  className="w-16 shrink-0 flex flex-col items-center gap-1.5"
                >
                  <PlayerAvatar name={player.name} avatarUrl={player.avatar_url} size={54} />
                  <span className="max-w-full text-soft text-sm truncate">{player.name}</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="bg-surface rounded-2xl px-4 divide-y divide-line/60">
          {category === 'serbest' && score && (
            <StackedSetting label="Kim kazanır?">
              <Segmented
                options={[
                  { value: 'high', label: 'En çok puan' },
                  { value: 'low', label: 'En az puan' },
                ]}
                value={score.highWins ? 'high' : 'low'}
                onChange={(value) => updateScore({ highWins: value === 'high' })}
              />
            </StackedSetting>
          )}
          {score && (category === 'serbest' || category === 'batak') && (
            <StackedSetting label="Ne zaman biter?">
              <Segmented
                size={category === 'serbest' ? 'sm' : 'md'}
                options={(['manual', 'rounds', 'target'] as const)
                  .filter((ending) => category === 'serbest' || ending !== 'manual')
                  .map((ending) => ({ value: ending as GameEnding, label: ENDING_LABELS[ending] }))}
                value={score.ending}
                onChange={(ending) => updateScore({ ending })}
              />
            </StackedSetting>
          )}
          {(score ? score.ending === 'rounds' && category !== 'king' : category !== 'sayili') && (
            <SettingRow label="El sayısı">
              <NumberStepper value={totalRounds} min={1} max={50} onChange={setTotalRounds} />
            </SettingRow>
          )}
          {score?.ending === 'target' && (
            <SettingRow label="Hedef puan" detail="Biri ulaşınca oyun biter.">
              <TargetInput value={score.target} onChange={(target) => updateScore({ target })} />
            </SettingRow>
          )}
          {maxWinners > 1 && (
            <SettingRow label="Kaç kişi kazanır?">
              <NumberStepper value={effectiveWinners} min={1} max={maxWinners} onChange={setWinnersCount} />
            </SettingRow>
          )}
          {category === '101' && (
            <SettingRow
              label="Katlamalı"
              detail="Aynı elde sonra açan, öncekinden en az 1 fazlasıyla açar. Yeni elde baraj başa döner."
            >
              <OnOffToggle
                label="Katlamalı"
                value={yuzbirSettings.katlamali}
                onChange={(katlamali) => setYuzbirSettings((s) => ({ ...s, katlamali }))}
              />
            </SettingRow>
          )}
          {category === 'sayili' && (
            <>
              <SettingRow label="Başlangıç sayısı">
                <NumberStepper
                  value={sayiliSettings.startScore}
                  min={1}
                  max={99}
                  onChange={(startScore) => updateSayili({ startScore })}
                />
              </SettingRow>
              <SettingRow label="Gösterge">
                <OnOffToggle
                  label="Gösterge"
                  value={sayiliSettings.showIndicator}
                  onChange={(showIndicator) => updateSayili({ showIndicator })}
                />
              </SettingRow>
              <button
                type="button"
                aria-expanded={showDrops}
                onClick={() => setShowDrops(!showDrops)}
                className="w-full min-h-16 flex items-center justify-between gap-3 text-white font-medium"
              >
                Kaç düşer?
                <ChevronDown size={20} className={`text-soft transition-transform ${showDrops ? 'rotate-180' : ''}`} />
              </button>
              {showDrops && (
                <>
                  {sayiliSettings.showIndicator && (
                    <SettingRow label="Gösterge yapan">
                      <NumberStepper
                        prefix="-"
                        value={sayiliSettings.indicatorValue}
                        min={1}
                        max={10}
                        onChange={(indicatorValue) => updateSayili({ indicatorValue })}
                      />
                    </SettingRow>
                  )}
                  <SettingRow label="Normal biten">
                    <NumberStepper
                      prefix="-"
                      value={sayiliSettings.normalFinish}
                      min={1}
                      max={20}
                      onChange={(normalFinish) => updateSayili({ normalFinish })}
                    />
                  </SettingRow>
                  <SettingRow label="Okey atan ya da çiftten biten">
                    <NumberStepper
                      prefix="-"
                      value={sayiliSettings.okeyOrDouble}
                      min={1}
                      max={20}
                      onChange={(okeyOrDouble) => updateSayili({ okeyOrDouble })}
                    />
                  </SettingRow>
                  <SettingRow label="Çiftten bitip okey atan">
                    <NumberStepper
                      prefix="-"
                      value={sayiliSettings.okeyAndDouble}
                      min={1}
                      max={30}
                      onChange={(okeyAndDouble) => updateSayili({ okeyAndDouble })}
                    />
                  </SettingRow>
                </>
              )}
            </>
          )}
        </section>
      </main>

      <div className="fixed bottom-0 inset-x-0 z-30 bg-page pb-safe">
        <div className="max-w-lg mx-auto px-4 pt-3">
          {error && <p className="text-danger text-sm mb-2 text-center">{error}</p>}
          <button
            type="button"
            onClick={handleStart}
            disabled={loading}
            className="w-full h-14 bg-accent active:bg-accent-hover disabled:opacity-60 text-white text-lg font-semibold rounded-2xl"
          >
            {loading ? 'Başlatılıyor...' : 'Başlat'}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {seat !== null && (
          <PlayerPickerSheet
            title={isEsli ? `${Math.floor(seat / 2) + 1}. takım, ${(seat % 2) + 1}. oyuncu` : `${seat + 1}. oyuncu`}
            userId={userId}
            current={names[seat]}
            taken={seated}
            onPick={(name) => fillSeat(seat, name)}
            onClose={() => setSeat(null)}
          />
        )}
      </AnimatePresence>

      {selectedType.rules && (
        <GameRulesModal gameType={selectedType.rules} isOpen={showRules} onClose={() => setShowRules(false)} />
      )}
    </div>
  )
}
