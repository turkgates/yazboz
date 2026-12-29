import { useEffect, useMemo, useState } from 'react'
import type { Game, Round } from '@/types'
import { fetchMyStatsGames } from '@/lib/socialSupabase'
import {
  computePlayerProfileStats,
  computePlayer101Stats,
  filterGamesWithPlayer,
  getPlayerGameResult,
  getPlayerRoundScore,
  isRoundWinner,
} from '@/lib/statsUtils'
import {
  isBankoluGame,
  isCezaliGame,
  isSayiliGame,
  getSayiliEntityScore,
  getGameBadgeLabel,
  hasRoundWinner,
  is101Game,
  isHighWins,
  matchesGameFilter,
  type GameFilterKey,
  type GameTypeFilter,
} from '@/lib/gameTypes'
import { computePlayerBankoluStats } from '@/lib/bankoluStatsUtils'
import { formatDate } from '@/lib/dateUtils'
import { scoreTone } from '@/lib/boardCells'
import { GameResultModal } from '@/components/GameResultModal'
import { GameFamilyTabs } from '@/components/GameFamilyTabs'
import { GameTypeFilterTabs } from '@/components/GameTypeFilterTabs'
import { useGameFamily } from '@/hooks/useGameFamily'
import { computePlayerSpecials } from '@/lib/scoreGameStats'

export interface PlayerStatsProps {
  playerName: string
  ownerUserId?: string
  games?: Game[]
  roundsByGame?: Record<string, Round[]>
  showHistory?: boolean
}

function computeRoundWinStats(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>
) {
  let totalRounds = 0
  let winnerRounds = 0
  let roundScoreTotal = 0

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []
    for (const round of gameRounds) {
      if (round.is_indicator_only) continue
      totalRounds++
      const score = getPlayerRoundScore(game, round, playerName)
      roundScoreTotal += score

      if (isRoundWinner(game, round, playerName)) winnerRounds++
    }
  }

  return {
    totalRounds,
    winnerRounds,
    roundWinRate: totalRounds > 0 ? Math.round((winnerRounds / totalRounds) * 100) : 0,
    averageRoundScore:
      totalRounds > 0 ? Math.round((roundScoreTotal / totalRounds) * 10) / 10 : 0,
  }
}

function computeSpecialStats(
  playerName: string,
  games: Game[],
  roundsByGame: Record<string, Round[]>,
  filter: GameTypeFilter
) {
  let fakeOkeyCount = 0
  let bankoCount = 0
  let indicatorCount = 0
  let sayiliFinishTotal = 0
  let sayiliGameCount = 0

  const showCezali = includesAny(filter, ['cezali', 'bankolu'])
  const showSayili = includesAny(filter, ['sayili'])
  const show101 = includesAny(filter, ['101'])

  for (const game of games) {
    const gameRounds = roundsByGame[game.id] ?? []

    if (showSayili && isSayiliGame(game)) {
      sayiliGameCount++
      sayiliFinishTotal += getSayiliEntityScore(game, gameRounds, playerName)
    }

    for (const round of gameRounds) {
      if (showCezali && (isCezaliGame(game) || isBankoluGame(game))) {
        if (round.fake_okey && getPlayerRoundScore(game, round, playerName) > 0) {
          fakeOkeyCount++
        }
        if (isBankoluGame(game) && (round.banko_players ?? []).includes(playerName)) {
          bankoCount++
        }
      }

      if (showSayili && isSayiliGame(game)) {
        if ((round.indicator_players ?? []).some(
          (p) => p.toLowerCase() === playerName.toLowerCase()
        )) {
          indicatorCount++
        }
      }

    }
  }

  const stats101 = show101 ? computePlayer101Stats(playerName, games, roundsByGame) : null
  const statsBankolu =
    includesAny(filter, ['bankolu'])
      ? computePlayerBankoluStats(playerName, games.filter(isBankoluGame), roundsByGame)
      : null

  return {
    fakeOkeyCount,
    bankoCount,
    indicatorCount,
    sayiliAvgFinish:
      sayiliGameCount > 0 ? Math.round(sayiliFinishTotal / sayiliGameCount) : null,
    stats101,
    statsBankolu,
  }
}

// Tür seçilmemişse hepsi görünür
function includesAny(filter: GameTypeFilter, types: GameFilterKey[]): boolean {
  const chosen = filter.filter((key) => key !== 'solo' && key !== 'esli')
  return chosen.length === 0 || chosen.some((key) => types.includes(key))
}

function StatGroup({ title, stats }: { title: string; stats: [label: string, value: string | number][] }) {
  return (
    <section>
      <h2 className="text-white text-lg font-semibold mb-3 px-1">{title}</h2>
      <dl className="bg-surface rounded-3xl px-4 divide-y divide-line/60">
        {stats.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 min-h-12">
            <dt className="text-soft">{label}</dt>
            <dd className="text-white font-score font-semibold text-xl tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function PlayerStats({
  playerName,
  ownerUserId,
  games: externalGames,
  roundsByGame: externalRoundsByGame,
  showHistory = true,
}: PlayerStatsProps) {
  const [loading, setLoading] = useState(!externalGames)
  const [allGames, setAllGames] = useState<Game[]>(externalGames ?? [])
  const [allRoundsByGame, setAllRoundsByGame] = useState<Record<string, Round[]>>(
    externalRoundsByGame ?? {}
  )
  const [filter, setFilter] = useState<GameTypeFilter>([])
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)

  useEffect(() => {
    if (externalGames) {
      setAllGames(externalGames)
      setAllRoundsByGame(externalRoundsByGame ?? {})
      setLoading(false)
      return
    }

    if (!playerName || !ownerUserId) return
    setLoading(true)
    fetchMyStatsGames(ownerUserId, playerName)
      .then(({ games, roundsByGame }) => {
        setAllGames(filterGamesWithPlayer(games, playerName))
        setAllRoundsByGame(roundsByGame)
      })
      .catch((err: unknown) => console.error('İstatistik yükleme hatası:', err))
      .finally(() => setLoading(false))
  }, [playerName, ownerUserId, externalGames, externalRoundsByGame])

  const { families, family, setFamily, familyGames } = useGameFamily(allGames)
  const isOkey = family === 'okey'

  const filteredGames = useMemo(
    () => (isOkey ? familyGames.filter((game) => matchesGameFilter(game, filter)) : familyGames),
    [familyGames, isOkey, filter]
  )

  const filteredRoundsByGame = useMemo(() => {
    const map: Record<string, Round[]> = {}
    for (const game of filteredGames) {
      map[game.id] = allRoundsByGame[game.id] ?? []
    }
    return map
  }, [filteredGames, allRoundsByGame])

  const profileStats = useMemo(
    () => computePlayerProfileStats(playerName, filteredGames, filteredRoundsByGame),
    [playerName, filteredGames, filteredRoundsByGame]
  )

  const roundStats = useMemo(
    () => computeRoundWinStats(playerName, filteredGames, filteredRoundsByGame),
    [playerName, filteredGames, filteredRoundsByGame]
  )

  const specialStats = useMemo(
    () => computeSpecialStats(playerName, filteredGames, filteredRoundsByGame, filter),
    [playerName, filteredGames, filteredRoundsByGame, filter]
  )

  const fourthPlaceCount = useMemo(() => {
    let count = 0
    for (const game of filteredGames) {
      if (getPlayerGameResult(game, filteredRoundsByGame[game.id] ?? [], playerName)?.rank === 4) count++
    }
    return count
  }, [filteredGames, filteredRoundsByGame, playerName])

  const history = useMemo(() => {
    return filteredGames.slice(0, 10).map((game) => {
      const rounds = filteredRoundsByGame[game.id] ?? []
      const result = getPlayerGameResult(game, rounds, playerName)
      const total = isSayiliGame(game)
        ? getSayiliEntityScore(game, rounds, playerName)
        : rounds.reduce((sum, r) => sum + getPlayerRoundScore(game, r, playerName), 0)
      return {
        game,
        total,
        rank: result?.rank ?? 1,
        isWinner: result?.won ?? false,
      }
    })
  }, [filteredGames, filteredRoundsByGame, playerName])


  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!allGames.length) {
    return <p className="text-muted text-center py-8">Henüz oyun kaydı yok</p>
  }

  return (
    <div className="flex flex-col gap-7">
      {(families.length > 1 || isOkey) && (
        <div className="space-y-4">
          <GameFamilyTabs families={families} value={family} onChange={setFamily} />
          {isOkey && <GameTypeFilterTabs value={filter} onChange={setFilter} />}
        </div>
      )}

      {filteredGames.length === 0 ? (
        <p className="text-muted text-center py-6">Bu türde biten oyun yok</p>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2">
            <HeadlineStat label="Oyun" value={profileStats.totalGames} />
            <HeadlineStat label="Kazandı" value={profileStats.wins} />
            <HeadlineStat label="Kazanma" value={`%${profileStats.winPercentage}`} highlight />
          </div>

          <section>
            <h2 className="text-white text-lg font-semibold mb-3 px-1">Sıralama</h2>
            <PlacementBars
              counts={[
                profileStats.firstPlaceCount,
                profileStats.secondPlaceCount,
                profileStats.thirdPlaceCount,
                fourthPlaceCount,
              ]}
            />
          </section>

          <StatGroup
            title="Puanlar"
            stats={[
              ['Oyun ortalaması', profileStats.averageGameScore],
              ['En iyi oyun', profileStats.bestGame ?? '–'],
              ['En kötü oyun', profileStats.worstGame ?? '–'],
              ['El ortalaması', roundStats.averageRoundScore],
              ['En iyi el', profileStats.bestRound ?? '–'],
              ['En kötü el', profileStats.worstRound ?? '–'],
            ]}
          />

          <StatGroup
            title="Eller"
            stats={[
              ['Oynadığı el', roundStats.totalRounds],
              ...(filteredGames.some(hasRoundWinner)
                ? ([[isOkey ? 'Bittiği el' : 'Kazandığı el', `${roundStats.winnerRounds} (%${roundStats.roundWinRate})`]] as [string, string][])
                : []),
              ...computePlayerSpecials(playerName, filteredGames, filteredRoundsByGame),
              ...(isOkey && includesAny(filter, ['cezali', 'bankolu'])
                ? ([
                    ['Okey attı', profileStats.okeyCount],
                    ['Okeyi yaktı', profileStats.burnedCount],
                    ['Sahte okeyde ceza yedi', specialStats.fakeOkeyCount],
                  ] as [string, number][])
                : []),
              ...(isOkey && specialStats.statsBankolu
                ? ([['Banko dedi', specialStats.statsBankolu.totalBankos]] as [string, number][])
                : []),
            ]}
          />

          {specialStats.sayiliAvgFinish !== null && (
            <StatGroup
              title="Sayılı"
              stats={[
                ['Gösterge yaptı', specialStats.indicatorCount],
                ['Ortalama bitiş sayısı', specialStats.sayiliAvgFinish],
              ]}
            />
          )}

          {specialStats.stats101 && filteredGames.some(is101Game) && (
            <StatGroup
              title="101"
              stats={[
                ['El ortalaması', specialStats.stats101.avgRoundScore],
                ['Elden bitti', specialStats.stats101.eldenCount],
                ['Çiftten bitti', specialStats.stats101.ciftCount],
                ['Elden bitip okey attı', specialStats.stats101.eldenOkeyCount],
              ]}
            />
          )}
        </>
      )}

      {showHistory && history.length > 0 && (
        <section>
          <h2 className="text-white text-lg font-semibold mb-3 px-1">Son oyunlar</h2>
          <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
            {history.map((item) => (
              <button
                key={item.game.id}
                type="button"
                onClick={() => setSelectedGameId(item.game.id)}
                className="w-full min-h-16 px-4 py-3 flex items-center gap-3 text-left active:bg-raised"
              >
                <span
                  className={`w-9 h-9 rounded-lg font-score font-semibold text-lg flex items-center justify-center shrink-0 ${
                    item.isWinner ? 'bg-tile text-tile-ink' : 'bg-raised text-soft'
                  }`}
                >
                  {item.rank}.
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-white font-medium truncate">{getGameBadgeLabel(item.game)}</span>
                  <span className="block text-muted text-sm">
                    {formatDate(item.game.finished_at ?? item.game.created_at)}
                  </span>
                </span>
                <span className={`font-score font-semibold text-xl tabular-nums ${scoreTone(item.total, isHighWins(item.game))}`}>
                  {item.total}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <GameResultModal
        gameId={selectedGameId ?? ''}
        isOpen={!!selectedGameId}
        onClose={() => setSelectedGameId(null)}
      />
    </div>
  )
}

function HeadlineStat({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
  return (
    <div className={`rounded-3xl p-4 ${highlight ? 'bg-tile text-tile-ink' : 'bg-surface text-white'}`}>
      <p className="font-score font-bold text-3xl tabular-nums leading-none">{value}</p>
      <p className={`text-sm mt-1.5 ${highlight ? '' : 'text-soft'}`}>{label}</p>
    </div>
  )
}

function PlacementBars({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts)
  return (
    <div className="bg-surface rounded-3xl px-4 py-3 space-y-2">
      {counts.map((count, i) => (
        <div key={i} className="flex items-center gap-3">
          <span className="w-6 text-soft shrink-0">{i + 1}.</span>
          <span className="flex-1 h-3 rounded-full bg-raised overflow-hidden">
            <span
              className={`block h-full rounded-full ${i === 0 ? 'bg-gold' : 'bg-line-strong'}`}
              style={{ width: `${(count / max) * 100}%` }}
            />
          </span>
          <span className="w-8 text-right text-white font-score font-semibold text-lg tabular-nums">{count}</span>
        </div>
      ))}
    </div>
  )
}
