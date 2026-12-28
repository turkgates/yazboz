export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  size = 'md',
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
  size?: 'md' | 'sm'
}) {
  return (
    <div className="flex gap-1 p-1 bg-black/25 rounded-xl">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`flex-1 rounded-lg font-medium ${size === 'sm' ? 'h-9 text-sm' : 'h-11'} ${
            value === option.value ? 'bg-tile text-tile-ink' : 'text-soft'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
