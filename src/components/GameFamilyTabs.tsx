import type { GameFamily } from '@/lib/gameTypes'

export function GameFamilyTabs({
  families,
  value,
  onChange,
}: {
  families: GameFamily[]
  value: string
  onChange: (key: string) => void
}) {
  if (families.length < 2) return null
  return (
    <div className="flex gap-6 overflow-x-auto no-scrollbar -mx-4 px-5 border-b border-line">
      {families.map((family) => (
        <button
          key={family.key}
          type="button"
          aria-pressed={value === family.key}
          onClick={() => onChange(family.key)}
          className={`h-12 shrink-0 text-lg font-semibold border-b-3 ${
            value === family.key ? 'text-white border-tile' : 'text-muted border-transparent'
          }`}
        >
          {family.label}
        </button>
      ))}
    </div>
  )
}
