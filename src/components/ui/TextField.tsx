import type { InputHTMLAttributes, ReactNode } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
  // Etiket yalnızca ekran okuyucuya söylenir, yerine placeholder görünür
  hideLabel?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  hint?: ReactNode
}

// Yazı 18px: 16px altında iPhone alana dokununca sayfayı büyütüyor
export function TextField({ label, hideLabel = false, leading, trailing, hint, ...input }: TextFieldProps) {
  return (
    <label className="block">
      <span className={hideLabel ? 'sr-only' : 'block text-soft font-medium mb-2 px-1'}>{label}</span>
      <span className="h-14 px-4 rounded-2xl bg-raised flex items-center gap-3 focus-within:ring-2 focus-within:ring-tile">
        {leading && <span className="text-muted shrink-0">{leading}</span>}
        <input
          {...input}
          className="flex-1 min-w-0 h-full bg-transparent text-white text-lg placeholder:text-muted outline-none"
        />
        {trailing}
      </span>
      {hint && <span className="block text-sm mt-2 px-1">{hint}</span>}
    </label>
  )
}
