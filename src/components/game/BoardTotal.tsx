import { HiddenTotal } from '@/components/game/RoundActions'
import type { BoardCell } from '@/lib/boardCells'

export function BoardTotal({ cell, leader, hidden }: { cell: BoardCell; leader: boolean; hidden: boolean }) {
  return (
    <span className={`board-total ${hidden || leader ? '' : cell.tone}`}>
      {hidden ? (
        <HiddenTotal />
      ) : leader ? (
        <span className="leader-tile px-2 py-0.5" aria-label={`${cell.text}, önde`}>
          {cell.text}
        </span>
      ) : (
        cell.text
      )}
    </span>
  )
}
