import { Eye, EyeOff } from 'lucide-react'
import { useViewStore } from '@/stores/viewStore'

export function TotalsToggle({ className = '' }: { className?: string }) {
  const { hideTotals, toggleTotals } = useViewStore()
  return (
    <button
      type="button"
      onClick={toggleTotals}
      aria-label={hideTotals ? 'Toplamı göster' : 'Toplamı gizle'}
      aria-pressed={hideTotals}
      className={`w-10 h-10 flex items-center justify-center rounded-lg text-soft ${className}`}
    >
      {hideTotals ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  )
}

export function HiddenTotal({ className = '' }: { className?: string }) {
  return (
    <span className={`text-muted tracking-widest ${className}`} aria-label="Gizli">
      •••
    </span>
  )
}
