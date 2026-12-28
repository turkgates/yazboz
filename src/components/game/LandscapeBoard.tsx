import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { BackButton } from '@/components/layout/BackButton'
import { BoardTotal } from '@/components/game/BoardTotal'
import { CellMark } from '@/components/game/CellMark'
import { TotalsToggle } from '@/components/game/RoundActions'
import { useViewStore } from '@/stores/viewStore'
import type { BoardCell } from '@/lib/boardCells'

export interface BoardRow {
  id: string
  label: ReactNode
  cells: BoardCell[]
  onTap?: () => void
}

interface LandscapeBoardProps {
  columns: { key: string; extra?: ReactNode }[]
  rows: BoardRow[]
  totals: BoardCell[]
  leaders: boolean[]
  canHideTotals?: boolean
  progress: string
  note?: string
  action?: { label: string; onClick: () => void; tone?: 'accent' | 'gold' }
}

export function LandscapeBoard({
  columns,
  rows,
  totals,
  leaders,
  canHideTotals = true,
  progress,
  note,
  action,
}: LandscapeBoardProps) {
  const hideTotals = useViewStore((s) => s.hideTotals) && canHideTotals

  // Uzun oyunda son girilen el görünsün
  useEffect(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight })
  }, [rows.length])

  const style = {
    '--board-columns': columns.length,
    '--board-rows': Math.max(rows.length, 1),
  } as CSSProperties

  return (
    <div className="board" style={style}>
      <div className="board-row board-head">
        <BackButton className="w-11 h-11 justify-center" />
        {columns.map(({ key, extra }) => (
          <div key={key} className="min-w-0 px-1 flex flex-col items-center gap-1">
            <span className="board-name truncate max-w-full">{key}</span>
            {extra}
          </div>
        ))}
        <div className="text-center leading-tight">
          <p className="text-white text-sm font-semibold">{progress}</p>
          {note && <p className="text-gold text-xs">{note}</p>}
        </div>
      </div>

      <div className="board-body">
        {rows.length === 0 && <p className="m-auto text-soft text-base">Henüz el girilmedi</p>}
        {rows.map((row) => {
          const content = (
            <>
              <span className="text-soft text-base text-center">{row.label}</span>
              {row.cells.map((cell, i) => (
                <span key={columns[i].key} className={`board-score ${cell.tone}`}>
                  {cell.text}
                  {cell.mark && <CellMark text={cell.mark} />}
                </span>
              ))}
              <span />
            </>
          )
          return row.onTap ? (
            <button
              key={row.id}
              type="button"
              onClick={row.onTap}
              className="board-row board-round active:bg-raised"
            >
              {content}
            </button>
          ) : (
            <div key={row.id} className="board-row board-round">{content}</div>
          )
        })}
      </div>

      <div className="board-row board-foot">
        {canHideTotals ? <TotalsToggle className="mx-auto" /> : <span />}
        {totals.map((total, i) => (
          <BoardTotal key={columns[i].key} cell={total} leader={leaders[i]} hidden={hideTotals} />
        ))}
        {action ? (
          <button
            type="button"
            onClick={action.onClick}
            className={`h-11 mx-1 rounded-xl text-sm font-semibold ${
              action.tone === 'gold' ? 'bg-gold text-tile-ink' : 'bg-accent text-white'
            }`}
          >
            {action.label}
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  )
}
