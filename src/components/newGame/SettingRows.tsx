import type { ReactNode } from 'react'

export function OnOffToggle({
  label,
  value,
  onChange,
}: {
  label: string
  value: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={value}
      onClick={() => onChange(!value)}
      className={`w-14 h-8 rounded-full p-1 shrink-0 transition-colors ${value ? 'bg-accent' : 'bg-line-strong'}`}
    >
      <span className={`block w-6 h-6 rounded-full bg-white transition-transform ${value ? 'translate-x-6' : ''}`} />
    </button>
  )
}

export function SettingRow({ label, detail, children }: { label: string; detail?: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 min-h-16 py-2">
      <span className="min-w-0">
        <span className="block text-white font-medium">{label}</span>
        {detail && <span className="block text-muted text-sm mt-0.5">{detail}</span>}
      </span>
      {children}
    </div>
  )
}

export function StackedSetting({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="py-3.5">
      <p className="text-white font-medium mb-2.5">{label}</p>
      {children}
    </div>
  )
}
