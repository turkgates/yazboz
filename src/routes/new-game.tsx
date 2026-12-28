import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { supabase, getSessionUser, getLocalSession } from '@/lib/supabase'
import { fetchGroupMembers } from '@/lib/socialSupabase'
import { useSettingsStore, useGameStore } from '@/stores/gameStore'
import { AnimatePresence } from 'framer-motion'
import { ChevronDown, Plus } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { loadGameWithRounds, syncCreateGame } from '@/lib/gameSync'
import type { Game, GameSubtype, GameType, OkeyYuzbirSettings, SayiliOkeySettings } from '@/types'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Segmented } from '@/components/ui/Segmented'
import { PageHeader } from '@/components/layout/PageHeader'
import { PlayerPickerSheet } from '@/components/newGame/PlayerPickerSheet'
import { NumberStepper } from '@/components/ui/NumberStepper'
import { DEFAULT_101_SETTINGS, DEFAULT_SAYILI_SETTINGS, isEsliGame, isSayiliGame } from '@/lib/gameTypes'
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

type MainCategory = 'cezali' | 'sayili' | '101' | 'bankolu'

const MAX_PLAYERS = 4

const CATEGORY_BY_TYPE: Record<GameType, MainCategory> = {
  cezali_okey: 'cezali',
  cezali_esli: 'cezali',
  sayili_okey: 'sayili',
  '101_okey': '101',
  bankolu_cezali_okey: 'bankolu',
}

const GAME_TYPES: {
  key: MainCategory
  label: string
  description: string
  rules: GameRulesKey
}[] = [
  { key: 'cezali', label: 'Cezalı', description: 'Elde kalan taş, okeyin rengine göre katlanıp ceza yazılır.', rules: 'cezali_okey' },
  { key: '101', label: '101', description: 'Yüz birle el açılır, açamayan 202 yazar.', rules: 'yuzbir_okey' },
  { key: 'bankolu', label: 'Bankolu', description: 'Cezalı gibi, ama herkes oyun boyunca bir kez banko demek zorunda.', rules: 'bankolu_cezali_okey' },
  { key: 'sayili', label: 'Sayılı', description: 'Her bitiş sayını düşürür, sıfıra ilk inen kazanır.', rules: 'sayili_okey' },
]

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
  const [winnersCount, setWinnersCount] = useState(1)
  const { players: savedPlayers, avatarOf } = useSavedPlayers()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showRules, setShowRules] = useState(false)
  const [showDrops, setShowDrops] = useState(false)

  const isEsli = subtype === 'esli'
  const effectivePlayerCount = isEsli ? 4 : playerCount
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
      if (isSayiliGame(game)) {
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

    const { data: { user } } = await getSessionUser()
    if (!user) {
      navigate({ to: '/auth' })
      return
    }

    setLoading(true)
    setError('')

    const gameId = uuidv4()
    const gameType: GameType =
      category === 'sayili'
        ? 'sayili_okey'
        : category === '101'
          ? '101_okey'
          : category === 'bankolu'
            ? 'bankolu_cezali_okey'
            : 'cezali_okey'

    const teams = isEsli
      ? [[filledNames[0], filledNames[1]], [filledNames[2], filledNames[3]]] as string[][]
      : null

    const gameData = {
      id: gameId,
      user_id: user.id,
      recorded_by: user.id,
      game_type: gameType,
      game_subtype: subtype,
      status: 'active' as const,
      total_rounds: category === 'sayili' ? 99 : totalRounds,
      players: filledNames,
      teams,
      katlamali: category === '101' ? yuzbirSettings.katlamali : undefined,
      banko_history: category === 'bankolu' ? {} : undefined,
      settings: category === 'sayili'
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

  const selectedType = GAME_TYPES.find((t) => t.key === category)!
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
          <div className="grid grid-cols-4 gap-2">
            {GAME_TYPES.map((type) => {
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
          <div className="flex items-center justify-between gap-4 mt-3 px-1">
            <p className="text-soft text-sm">{selectedType.description}</p>
            <button
              type="button"
              onClick={() => setShowRules(true)}
              className="h-10 px-1 text-accent-bright text-sm font-medium shrink-0"
            >
              Kurallar
            </button>
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-white text-lg font-semibold px-1">Oyuncular</h2>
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
                style={{ gridTemplateColumns: `repeat(${playerCount}, minmax(0, 1fr))` }}
              >
                {seated.map((_, i) => renderSeat(i))}
              </div>
              <div className="mt-2">
                <Segmented
                  size="sm"
                  options={[2, 3, MAX_PLAYERS].map((count) => ({ value: count, label: `${count} kişi` }))}
                  value={playerCount}
                  onChange={setPlayerCount}
                />
              </div>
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
          {category !== 'sayili' && (
            <SettingRow label="El sayısı">
              <NumberStepper value={totalRounds} min={1} max={50} onChange={setTotalRounds} />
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

      <GameRulesModal gameType={selectedType.rules} isOpen={showRules} onClose={() => setShowRules(false)} />
    </div>
  )
}

function OnOffToggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={`w-14 h-8 rounded-full p-1 shrink-0 transition-colors ${value ? 'bg-accent' : 'bg-line-strong'}`}
    >
      <span className={`block w-6 h-6 rounded-full bg-white transition-transform ${value ? 'translate-x-6' : ''}`} />
    </button>
  )
}

function SettingRow({ label, detail, children }: { label: string; detail?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-16 py-2">
      <span className="min-w-0">
        <span className="block text-white font-medium">{label}</span>
        {detail && <span className="block text-muted text-sm mt-0.5">{detail}</span>}
      </span>
      {children}
    </div>
  )
}
