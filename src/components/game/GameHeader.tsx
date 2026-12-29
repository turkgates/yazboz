import type { ReactNode } from 'react'
import { BackButton } from '@/components/layout/BackButton'
import { getGameBadgeLabel, getTarget } from '@/lib/gameTypes'
import type { Game } from '@/types'

interface GameHeaderProps {
  game: Game
  title: string
  subtitle?: string
  children?: ReactNode
}

export function GameHeader({ game, title, subtitle, children }: GameHeaderProps) {
  const note = 'note' in game.settings ? game.settings.note : undefined

  const target = getTarget(game)

  return (
    <header className="px-2 pt-safe-top shrink-0">
      <div className="flex items-center gap-1 h-16">
        <BackButton className="w-11 h-11 justify-center shrink-0" />
        <div className="flex-1 min-w-0">
          <h1 className="text-white font-semibold text-lg leading-tight truncate">{title}</h1>
          <p className="text-muted text-sm leading-tight truncate">
            {subtitle ?? [getGameBadgeLabel(game), target && `hedef ${target}`, note].filter(Boolean).join(', ')}
          </p>
        </div>
        {children}
      </div>
    </header>
  )
}
