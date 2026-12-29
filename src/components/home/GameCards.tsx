import { Link } from '@tanstack/react-router'
import { ChevronRight, Play } from 'lucide-react'
import { AvatarCluster, AvatarStack, type Face } from '@/components/AvatarGroup'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { getLeaders, scoreTone } from '@/lib/boardCells'
import { formatDistanceToNow } from '@/lib/dateUtils'
import {
  getEntities,
  getGameBadgeLabel,
  getGameRanking,
  getPlannedRounds,
  getProgressLabel,
  getTeams,
  isEsliGame,
  isHighWins,
  isSayiliGame,
} from '@/lib/gameTypes'
import { getGroupGameWinners } from '@/lib/groupStatsUtils'
import { useViewStore } from '@/stores/viewStore'
import type { Game, Round } from '@/types'

function countPlayed(rounds: Round[]): number {
  return rounds.filter((r) => !r.is_indicator_only).length
}

function getProgress(game: Game, rounds: Round[]): string {
  return getProgressLabel(game, countPlayed(rounds))
}

function getTitle(game: Game): string {
  return ('note' in game.settings && game.settings.note) || getGameBadgeLabel(game)
}

// Oyuncunun rengi yazbozdaki sırasından gelir, her ekranda aynı kalır
export function useGameFaces(game: Game): (players: string[]) => Face[] {
  const { avatarOf } = useSavedPlayers({ refresh: false })
  return (players) =>
    players.map((name) => ({ name, avatarUrl: avatarOf(name), tone: Math.max(0, game.players.indexOf(name)) }))
}

const FACE_SIZE: Record<number, number> = { 2: 88, 3: 76, 4: 62 }

// Masada duran oyun: puan durumu açmadan görünür
export function ActiveGameCard({ game, rounds }: { game: Game; rounds: Round[] }) {
  const facesOf = useGameFaces(game)
  const hideTotals = useViewStore((s) => s.hideTotals) && !isSayiliGame(game)
  const highWins = isHighWins(game)
  const plannedRounds = getPlannedRounds(game)
  const entities = getEntities(game)
  const teams = isEsliGame(game) ? getTeams(game) : []
  const totalByName = Object.fromEntries(getGameRanking(game, rounds).map((r) => [r.name, r.total]))
  const totals = entities.map((entity) => totalByName[entity] ?? 0)
  const leaders = rounds.length > 0 && !hideTotals ? getLeaders(totals, highWins) : entities.map(() => false)

  return (
    <Link
      to="/game/$gameId"
      params={{ gameId: game.id }}
      className="block bg-surface active:bg-raised rounded-3xl p-4"
    >
      <span className="flex items-baseline justify-between gap-3 px-1">
        <span className="text-white text-xl font-semibold truncate">{getTitle(game)}</span>
        <span className="text-soft shrink-0">{getProgress(game, rounds)}</span>
      </span>
      {plannedRounds !== undefined && (
        <span className="block h-1.5 mt-3 mx-1 rounded-full bg-line overflow-hidden">
          <span
            className="block h-full rounded-full bg-gold"
            style={{ width: `${Math.min(100, (countPlayed(rounds) / plannedRounds) * 100)}%` }}
          />
        </span>
      )}
      <span
        className="grid gap-1 mt-5"
        style={{ gridTemplateColumns: `repeat(${entities.length}, minmax(0, 1fr))` }}
      >
        {entities.map((entity, i) => (
          <span key={entity} className="flex flex-col items-center gap-2 min-w-0">
            <AvatarStack
              faces={facesOf(teams[i] ?? [entity])}
              size={teams.length > 0 ? 62 : (FACE_SIZE[entities.length] ?? 62)}
            />
            <span className="text-white font-medium truncate max-w-full">{entity}</span>
            <span
              className={`font-score font-bold text-3xl tabular-nums leading-tight ${
                leaders[i] ? 'leader-tile px-2.5' : hideTotals ? 'text-muted' : totals[i] < 0 ? scoreTone(totals[i], highWins) : 'text-white'
              }`}
            >
              {hideTotals ? '•••' : totals[i]}
            </span>
          </span>
        ))}
      </span>
      <span className="h-12 mt-5 rounded-2xl bg-raised text-white font-semibold flex items-center justify-center gap-2">
        <Play size={18} fill="currentColor" />
        Oyuna dön
      </span>
    </Link>
  )
}

export function ActiveGameRow({ game, rounds }: { game: Game; rounds: Round[] }) {
  const facesOf = useGameFaces(game)
  return (
    <Link
      to="/game/$gameId"
      params={{ gameId: game.id }}
      className="flex items-center gap-3 px-4 py-3 active:bg-raised"
    >
      <AvatarCluster faces={facesOf(game.players)} />
      <span className="flex-1 min-w-0">
        <span className="block text-white font-medium truncate">{game.players.join(', ')}</span>
        <span className="block text-soft text-sm truncate">
          {getTitle(game)}, {getProgress(game, rounds).toLocaleLowerCase('tr')}
        </span>
        <span className="block text-muted text-sm truncate">{formatDistanceToNow(game.created_at)}</span>
      </span>
      <ChevronRight size={18} className="text-muted shrink-0" />
    </Link>
  )
}

export function FinishedGameRow({
  game,
  rounds,
  onClick,
}: {
  game: Game
  rounds: Round[]
  onClick: () => void
}) {
  const facesOf = useGameFaces(game)
  const winners = getGroupGameWinners(game, rounds)
  const winnerPlayers = winners.flatMap((name) => getTeams(game).find((t) => t.join(' & ') === name) ?? [name])
  const best = getGameRanking(game, rounds)[0]

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-3 px-4 py-3 text-left active:bg-raised"
    >
      <AvatarCluster faces={facesOf(winnerPlayers.length > 0 ? winnerPlayers : game.players)} />
      <span className="flex-1 min-w-0">
        <span className="block text-white font-medium truncate">
          {winners.length > 0 ? `${winners.join(', ')} kazandı` : game.players.join(', ')}
        </span>
        <span className="block text-soft text-sm truncate">{getTitle(game)}</span>
        <span className="block text-muted text-sm truncate">
          {formatDistanceToNow(game.finished_at ?? game.created_at)}
        </span>
      </span>
      {best && rounds.length > 0 && (
        <span className={`font-score font-bold text-2xl tabular-nums shrink-0 ${scoreTone(best.total, isHighWins(game))}`}>
          {best.total}
        </span>
      )}
    </button>
  )
}
