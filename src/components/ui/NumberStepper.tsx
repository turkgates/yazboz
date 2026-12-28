import { Minus, Plus } from 'lucide-react'

export function NumberStepper({
  value,
  min,
  max,
  onChange,
  prefix = '',
  step = 1,
}: {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  prefix?: string
  step?: number
}) {
  const buttonClass =
    'w-11 h-11 rounded-xl bg-raised active:bg-line text-white flex items-center justify-center disabled:opacity-40'
  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        aria-label="Azalt"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - step))}
        className={buttonClass}
      >
        <Minus size={18} />
      </button>
      <span className="text-white font-score font-semibold text-xl w-12 text-center tabular-nums">
        {prefix}{value}
      </span>
      <button
        type="button"
        aria-label="Artır"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + step))}
        className={buttonClass}
      >
        <Plus size={18} />
      </button>
    </div>
  )
}
