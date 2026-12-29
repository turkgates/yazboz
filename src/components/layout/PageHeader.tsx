import type { ReactNode } from 'react'
import { BackButton } from '@/components/layout/BackButton'

interface PageHeaderProps {
  title: string
  // Alt menüden açılan ana sayfalarda geri düğmesi olmaz
  back?: boolean
  // Yatayda içeriği kenarlara yayılan sayfalar için
  wide?: boolean
  children?: ReactNode
}

export function PageHeader({ title, back = true, wide = false, children }: PageHeaderProps) {
  return (
    <header className={`pt-safe-top shrink-0 ${back ? 'px-2' : 'px-4'} ${wide ? 'wide:px-safe' : ''}`}>
      <div className={`flex items-center gap-1 h-16 max-w-lg mx-auto ${wide ? 'wide:max-w-none wide:h-13' : ''}`}>
        {back && <BackButton className="w-11 h-11 justify-center shrink-0" />}
        <h1 className={`flex-1 min-w-0 truncate text-white font-semibold ${back ? 'text-xl' : 'text-2xl'}`}>
          {title}
        </h1>
        {children}
      </div>
    </header>
  )
}

export function HeaderAction({
  label,
  icon,
  tone = 'default',
  onClick,
}: {
  label: string
  icon: ReactNode
  tone?: 'default' | 'accent'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${
        tone === 'accent' ? 'bg-accent text-white' : 'text-soft'
      }`}
    >
      {icon}
    </button>
  )
}
