import { createFileRoute, Link, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import { fetchMyStatsGames, fetchUserProfile } from '@/lib/socialSupabase'
import type { Game, Round } from '@/types'
import { formatDate } from '@/lib/dateUtils'
import { GameResultModal } from '@/components/GameResultModal'
import { AvatarStack } from '@/components/AvatarGroup'
import { RankingCard } from '@/components/RankingCard'
import { EmptyState } from '@/components/ui/EmptyState'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  computeGlobalStats,
  computeGlobal101Stats,
  groupRoundsByGame,
} from '@/lib/statsUtils'
import { matchesGameFilter, is101Game, isBankoluGame, isHighWins, type GameTypeFilter } from '@/lib/gameTypes'
import { computeGlobalBankoluStats } from '@/lib/bankoluStatsUtils'
import { GameFamilyTabs } from '@/components/GameFamilyTabs'
import { GameTypeFilterTabs } from '@/components/GameTypeFilterTabs'
import { useGameFamily } from '@/hooks/useGameFamily'
import { FinishedGameRow } from '@/components/home/GameCards'
import { computeEsliTeamStats } from '@/lib/teamStatsUtils'

export const Route = createFileRoute('/stats')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: StatsPage,
})

const PAGE_SIZE = 5

function StatsPage() {
  const navigate = useNavigate()
  const { avatarOf, idOf } = useSavedPlayers()
  const [allGames, setAllGames] = useState<Game[]>([])
  const [allRounds, setAllRounds] = useState<Round[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [gameFilter, setGameFilter] = useState<GameTypeFilter>([])
  const [listVisibleCount, setListVisibleCount] = useState(PAGE_SIZE)

  useEffect(() => {
    loadStats()
  }, [])

  const loadStats = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return

    try {
      const profileRes = await fetchUserProfile(user.id)
      const { games, rounds } = await fetchMyStatsGames(user.id, profileRes.data?.display_name ?? '')
      setAllGames(games)
      setAllRounds(rounds)
    } catch (err: unknown) {
      console.error('İstatistik yükleme hatası:', err)
    }

    setLoading(false)
  }

  const { families, family, setFamily, familyGames } = useGameFamily(allGames)
  const isOkey = family === 'okey'

  useEffect(() => {
    setListVisibleCount(PAGE_SIZE)
  }, [gameFilter, family])

  const games = isOkey ? familyGames.filter((g) => matchesGameFilter(g, gameFilter)) : familyGames
  const highWins = games.length > 0 && isHighWins(games[0])
  const gameIds = new Set(games.map((g) => g.id))
  const globalStats =
    games.length > 0 ? computeGlobalStats(games, allRounds.filter((r) => gameIds.has(r.game_id))) : null
  const listGames = games.slice(0, listVisibleCount)
  const hasMoreList = listVisibleCount < games.length

  const roundsByGame = groupRoundsByGame(allRounds)
  // Eşli oyun yoksa takım listesi zaten boş kalır
  const { topTeams } = computeEsliTeamStats(games, roundsByGame)

  const show101Stats = games.some((g) => is101Game(g))
  const stats101 = show101Stats
    ? computeGlobal101Stats(games, roundsByGame)
    : null

  const showBankoluStats = games.some((g) => isBankoluGame(g))
  const statsBankolu = showBankoluStats
    ? computeGlobalBankoluStats(games, roundsByGame)
    : null

  const facesOf = (names: string[]) => names.map((name) => ({ name, avatarUrl: avatarOf(name) }))

  const records = globalStats?.records
  const generalRecords = [
    records?.highestPenalty && {
      title: highWins ? 'En iyi el' : 'En ağır el',
      who: records.highestPenalty.player,
      value: String(records.highestPenalty.score),
      date: records.highestPenalty.date,
    },
    records?.lowestScore && {
      title: highWins ? 'En kötü el' : records.lowestScore.okeyThrown ? 'En iyi el, okey atarak' : 'En iyi el',
      who: records.lowestScore.player,
      value: String(records.lowestScore.score),
      date: records.lowestScore.date,
    },
    records?.mostOkeyThrows && {
      title: 'En çok okey atan',
      who: records.mostOkeyThrows.player,
      value: `${records.mostOkeyThrows.count} kez`,
    },
    records?.mostOkeyBurns && {
      title: 'En çok okey yakan',
      who: records.mostOkeyBurns.player,
      value: `${records.mostOkeyBurns.count} kez`,
    },
  ]

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="İstatistikler" back={false} />

      <div className="flex-1 px-4 pt-2 pb-28 max-w-lg mx-auto w-full">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-3 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : allGames.length === 0 ? (
          <EmptyState title="İlk oyunu bekliyor" text="Bir oyun bitince kimin kaç kez kazandığı ve rekorlar burada toplanır.">
            <Link
              to="/new-game"
              className="h-14 rounded-3xl bg-accent text-white text-lg font-semibold flex items-center justify-center"
            >
              Yeni oyun
            </Link>
          </EmptyState>
        ) : (
          <div className="space-y-8">
            {(families.length > 1 || isOkey) && (
              <div className="space-y-4">
                <GameFamilyTabs families={families} value={family} onChange={setFamily} />
                {isOkey && <GameTypeFilterTabs value={gameFilter} onChange={setGameFilter} />}
              </div>
            )}

            {games.length === 0 || !globalStats ? (
              <p className="text-muted text-center py-6">Bu türde biten oyun yok</p>
            ) : (
              <>
                <div className={`grid ${isOkey ? 'grid-cols-4' : 'grid-cols-2'} bg-surface rounded-3xl py-4 text-center`}>
                  <Count label="oyun" value={globalStats.totalGames} />
                  <Count label="el" value={globalStats.totalRounds} />
                  {isOkey && (
                    <>
                      <Count label="okey atıldı" value={globalStats.totalOkeyThrows} />
                      <Count label="okey yandı" value={globalStats.totalOkeyBurns} />
                    </>
                  )}
                </div>

                <section>
                  <SectionTitle>En çok kazananlar</SectionTitle>
                  <RankingCard
                    entries={globalStats.playerStats.map((player) => {
                      const playerId = idOf(player.name)
                      return {
                        key: player.name,
                        name: player.name,
                        faces: facesOf([player.name]),
                        wins: player.wins,
                        detail: `${player.gamesPlayed} oyun, %${player.winPercentage}`,
                        onClick: playerId
                          ? () => navigate({ to: '/player/$playerId', params: { playerId } })
                          : undefined,
                      }
                    })}
                  />
                </section>

                <RecordSection title="Rekorlar" records={generalRecords} />

                {topTeams.length > 0 && (
                  <section>
                    <SectionTitle>Takımlar</SectionTitle>
                    <RankingCard
                      entries={topTeams.slice(0, 5).map((team) => ({
                        key: team.teamKey,
                        name: team.teamKey,
                        faces: facesOf(team.players),
                        wins: team.wins,
                        detail: `${team.gamesPlayed} oyun, %${team.winRate}`,
                      }))}
                    />
                  </section>
                )}

                {showBankoluStats && statsBankolu && (
                  <RecordSection
                    title="Bankolu"
                    records={[
                      statsBankolu.mostBankos && {
                        title: 'En çok banko diyen',
                        who: statsBankolu.mostBankos.player,
                        value: `${statsBankolu.mostBankos.count} kez`,
                      },
                      statsBankolu.highestBankoPenalty && {
                        title: 'En pahalı banko',
                        who: statsBankolu.highestBankoPenalty.player,
                        value: String(statsBankolu.highestBankoPenalty.score),
                      },
                    ]}
                  />
                )}

                {show101Stats && stats101 && (
                  <RecordSection
                    title="101"
                    records={[
                      stats101.mostElden && {
                        title: 'En çok elden biten',
                        who: stats101.mostElden.player,
                        value: `${stats101.mostElden.count} kez`,
                      },
                      stats101.mostEldenOkey && {
                        title: 'Elden bitip okey atan',
                        who: stats101.mostEldenOkey.player,
                        value: `${stats101.mostEldenOkey.count} kez`,
                      },
                      stats101.highestRound && {
                        title: 'En ağır el',
                        who: stats101.highestRound.player,
                        value: String(stats101.highestRound.score),
                        date: stats101.highestRound.date,
                      },
                      stats101.lowestRound && {
                        title: 'En iyi el',
                        who: stats101.lowestRound.player,
                        value: String(stats101.lowestRound.score),
                        date: stats101.lowestRound.date,
                      },
                    ]}
                  />
                )}

                <section>
                  <SectionTitle>Son oyunlar</SectionTitle>
                  <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                    {listGames.map((game) => (
                      <FinishedGameRow
                        key={game.id}
                        game={game}
                        rounds={roundsByGame[game.id] ?? []}
                        onClick={() => setSelectedGameId(game.id)}
                      />
                    ))}
                  </div>
                  {hasMoreList && (
                    <button
                      type="button"
                      onClick={() => setListVisibleCount((c) => c + PAGE_SIZE)}
                      className="w-full h-12 mt-1 text-soft font-medium"
                    >
                      Daha eskiler
                    </button>
                  )}
                </section>
              </>
            )}
          </div>
        )}
      </div>

      <GameResultModal
        gameId={selectedGameId ?? ''}
        isOpen={!!selectedGameId}
        onClose={() => setSelectedGameId(null)}
        onViewScoreboard={(gameId) => {
          setSelectedGameId(null)
          navigate({ to: '/game/$gameId', params: { gameId } })
        }}
      />
    </div>
  )
}

interface RecordItem {
  title: string
  who: string
  value: string
  date?: string
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-white text-lg font-semibold mb-3 px-1">{children}</h2>
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-1">
      <p className="text-white font-score font-bold text-3xl tabular-nums leading-none">{value}</p>
      <p className="text-soft text-sm mt-1.5">{label}</p>
    </div>
  )
}

function RecordSection({ title, records }: { title: string; records: (RecordItem | null | undefined)[] }) {
  const { avatarOf } = useSavedPlayers({ refresh: false })
  const shown = records.filter((r): r is RecordItem => !!r)
  if (shown.length === 0) return null
  return (
    <section>
      <SectionTitle>{title}</SectionTitle>
      <div className="bg-surface rounded-3xl divide-y divide-line/60">
        {shown.map((record) => (
          <div key={record.title} className="min-h-20 px-4 py-3 flex items-center gap-4">
            {/* Eşli oyunda rekor takımındır: "Ayşe & Zeynep" */}
            <AvatarStack
              faces={record.who.split(' & ').map((name) => ({ name, avatarUrl: avatarOf(name) }))}
              size={48}
            />
            <div className="flex-1 min-w-0">
              <p className="text-soft text-sm truncate">{record.title}</p>
              <p className="text-white font-medium truncate">{record.who}</p>
              {record.date && <p className="text-muted text-sm truncate">{formatDate(record.date)}</p>}
            </div>
            <p className="text-white font-score font-bold text-2xl tabular-nums shrink-0">{record.value}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
