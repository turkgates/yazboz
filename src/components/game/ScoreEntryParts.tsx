import type { ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'
import { ColumnChip, EntryColumns } from '@/components/game/RoundEntryParts'
import { getColumns, isHighWins } from '@/lib/gameTypes'
import type { RoundDetails } from '@/lib/roundDetails'
import type { Game, Round } from '@/types'

export interface ScoreRound {
  scores: Record<string, number>
  details: RoundDetails
}

export interface ScoreEntryProps {
  game: Game
  rounds: Round[]
  roundNumber: number
  editingRound: Round | null
  onSave: (round: ScoreRound) => Promise<boolean>
  onClose: () => void
}

// Oyuncu ya da takım sütunları: puanlar takım olarak girilir, eşler ayrılmaz
export function EntityColumns({
  game,
  scores,
  highlighted = [],
  onSelect,
  renderFields,
}: {
  game: Game
  scores?: Record<string, number> | null
  highlighted?: string[]
  onSelect?: (key: string) => void
  renderFields?: (key: string) => ReactNode
}) {
  const columns = getColumns(game)
  return (
    <EntryColumns
      players={columns.map((column) => column.key)}
      teams={[]}
      winners={highlighted}
      scores={scores}
      facesOf={(key) => columns.find((column) => column.key === key)?.players ?? [key]}
      order={game.players}
      highWins={isHighWins(game)}
      onSelect={onSelect}
      renderFields={renderFields}
    />
  )
}

// Dar sütuna sığan sayaç. Yan ekranda yer yatayda bol: eksi solda, artı sağda tek satır olur
export function CountField({
  label,
  unit,
  value,
  remaining,
  onChange,
}: {
  label: string
  unit: string
  value: number
  remaining: number
  onChange: (value: number) => void
}) {
  const buttonClass =
    'w-full h-12 wide:w-auto wide:flex-1 wide:h-11 rounded-xl flex items-center justify-center bg-line text-white active:bg-line-strong disabled:opacity-40 group-data-winner:bg-tile-ink/10 group-data-winner:text-tile-ink'
  return (
    <div className="w-full flex flex-col wide:flex-row-reverse items-center gap-1.5">
      <button
        type="button"
        aria-label={`${label}, artır`}
        disabled={remaining <= 0}
        onClick={() => onChange(value + 1)}
        className={buttonClass}
      >
        <Plus size={20} />
      </button>
      <span className="font-score font-semibold text-xl leading-tight tabular-nums whitespace-nowrap">
        {value} <span className="font-sans font-normal text-sm">{unit}</span>
      </span>
      <button
        type="button"
        aria-label={`${label}, azalt`}
        disabled={value <= 0}
        onClick={() => onChange(value - 1)}
        className={buttonClass}
      >
        <Minus size={20} />
      </button>
    </div>
  )
}

// Yer hep ayrılır: sayı tamamlanınca düğmeler kaymasın
export function RemainingChip({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  return (
    <span className={`w-full ${remaining > 1 ? '' : 'invisible'}`}>
      <ColumnChip label={`Kalan ${remaining}`} onClick={onClick} />
    </span>
  )
}
