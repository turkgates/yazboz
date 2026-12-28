import type { GameFilterKey, GameTypeFilter } from '@/lib/gameTypes'

const FILTERS: { id: GameFilterKey | 'all'; label: string }[] = [
  { id: 'all', label: 'Tümü' },
  { id: 'cezali', label: 'Cezalı' },
  { id: 'sayili', label: 'Sayılı' },
  { id: '101', label: '101' },
  { id: 'bankolu', label: 'Bankolu' },
  { id: 'solo', label: 'Tekli' },
  { id: 'esli', label: 'Eşli' },
]

interface GameTypeFilterTabsProps {
  value: GameTypeFilter
  onChange: (filter: GameTypeFilter) => void
}

export function GameTypeFilterTabs({ value, onChange }: GameTypeFilterTabsProps) {
  const toggle = (id: GameFilterKey | 'all') => {
    if (id === 'all') {
      onChange([])
      return
    }
    if (value.includes(id)) {
      onChange(value.filter((f) => f !== id))
    } else {
      onChange([...value, id])
    }
  }

  const isActive = (id: GameFilterKey | 'all') =>
    id === 'all' ? value.length === 0 : value.includes(id)

  return (
    <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
      {FILTERS.map((f) => (
        <button
          key={f.id}
          type="button"
          onClick={() => toggle(f.id)}
          aria-pressed={isActive(f.id)}
          className={`h-11 px-4 rounded-full font-medium shrink-0 ${
            isActive(f.id) ? 'bg-tile text-tile-ink' : 'bg-surface text-soft'
          }`}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}
