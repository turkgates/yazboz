import type { ReactNode } from 'react'
import { LogoMark, Wordmark } from '@/components/Logo'

export function AuthLayout({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-page">
      <div className="max-w-md mx-auto w-full px-5 pt-[calc(env(safe-area-inset-top)+3rem)] pb-8 flex flex-col gap-8">
        <div className="flex items-center gap-3">
          <LogoMark size={56} />
          <span className="text-3xl text-white">
            <Wordmark />
          </span>
        </div>
        <div>
          <h1 className="text-white text-3xl font-semibold">{title}</h1>
          {text && <p className="text-soft text-lg mt-1">{text}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}

export const AUTH_BUTTON =
  'w-full h-14 rounded-2xl bg-accent active:bg-accent-hover disabled:opacity-60 text-white text-lg font-semibold'
