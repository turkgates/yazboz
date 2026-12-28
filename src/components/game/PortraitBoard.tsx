import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { BoardTotal } from '@/components/game/BoardTotal'
import { CellMark } from '@/components/game/CellMark'
import { TotalsToggle } from '@/components/game/RoundActions'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { useViewStore } from '@/stores/viewStore'
import type { BoardRow } from '@/components/game/LandscapeBoard'
import type { BoardCell } from '@/lib/boardCells'

export interface PortraitColumn {
  key: string
  players: string[]
  tone: number
  extra?: ReactNode
}

interface PortraitBoardProps {
  columns: PortraitColumn[]
  rows: BoardRow[]
  totals: BoardCell[]
  leaders: boolean[]
  canHideTotals?: boolean
  // Oynanacak el sayısı belliyse boş satırlar da çizilir
  plannedRounds?: number
  onNextRound?: () => void
}

export function PortraitBoard({
  columns,
  rows,
  totals,
  leaders,
  canHideTotals = true,
  plannedRounds = 0,
  onNextRound,
}: PortraitBoardProps) {
  const navigate = useNavigate()
  const { avatarOf, idOf } = useSavedPlayers()
  const hideTotals = useViewStore((s) => s.hideTotals) && canHideTotals
  const lastRowRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    lastRowRef.current?.scrollIntoView({ block: 'nearest' })
  }, [rows.length])

  const emptyRows = Array.from(
    { length: Math.max(0, plannedRounds - rows.length) },
    (_, i) => rows.length + i + 1
  )

  return (
    <div className="sheet-board" style={{ '--board-columns': columns.length } as CSSProperties}>
      <div className="board-row shrink-0 pt-1 pb-3 items-start">
        <span />
        {columns.map((column) => (
          <div key={column.key} className="min-w-0 px-1 flex flex-col items-center gap-1.5">
            <div className="flex">
              {column.players.map((player, i) => {
                const playerId = idOf(player)
                return (
                  <PlayerAvatar
                    key={player}
                    name={player}
                    avatarUrl={avatarOf(player)}
                    tone={column.tone + i}
                    size={48}
                    className={i > 0 ? '-ml-3 ring-3 ring-page' : ''}
                    onClick={
                      playerId
                        ? () => navigate({ to: '/player/$playerId', params: { playerId } })
                        : undefined
                    }
                  />
                )
              })}
            </div>
            <span className="text-white text-sm font-medium truncate max-w-full">{column.key}</span>
            {column.extra}
          </div>
        ))}
      </div>

      <div className="sheet-body border-t border-line">
        {rows.length === 0 && emptyRows.length === 0 && (
          <p className="m-auto text-muted">Henüz el girilmedi</p>
        )}
        {rows.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={row.onTap}
            disabled={!row.onTap}
            className="board-row board-round active:bg-surface"
          >
            <span className="text-soft text-sm">{row.label}</span>
            {row.cells.map((cell, i) => (
              <span key={columns[i].key} className={`board-score ${cell.tone}`}>
                {cell.text}
                {cell.mark && <CellMark text={cell.mark} />}
              </span>
            ))}
          </button>
        ))}
        <div ref={lastRowRef} />
        {emptyRows.map((roundNumber, i) => {
          const isNext = i === 0 && !!onNextRound
          const content = (
            <>
              <span className={`text-sm text-center ${isNext ? 'text-accent-bright font-semibold' : 'text-line-strong'}`}>
                {roundNumber}
              </span>
              {columns.map((column) => (
                <span key={column.key} className={`text-center ${isNext ? 'text-accent-bright' : 'text-line'}`}>
                  {isNext ? '–' : '·'}
                </span>
              ))}
            </>
          )
          return isNext ? (
            <button
              key={roundNumber}
              type="button"
              aria-label={`${roundNumber}. eli gir`}
              onClick={onNextRound}
              className="board-row board-round active:bg-surface"
            >
              {content}
            </button>
          ) : (
            <div key={roundNumber} className="board-row board-round" aria-hidden>{content}</div>
          )
        })}
      </div>

      <div className="board-row shrink-0 h-16 bg-surface">
        {canHideTotals ? <TotalsToggle className="mx-auto" /> : <span />}
        {totals.map((total, i) => (
          <BoardTotal key={columns[i].key} cell={total} leader={leaders[i]} hidden={hideTotals} />
        ))}
      </div>
    </div>
  )
}
