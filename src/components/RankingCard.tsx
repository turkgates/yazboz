import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { AvatarStack, type Face } from '@/components/AvatarGroup'

export interface RankingEntry {
  key: string
  name: string
  faces: Face[]
  wins: number
  detail: string
  isMe?: boolean
  onClick?: () => void
}

const PODIUM = [
  { face: 88, block: 'h-24 bg-tile text-tile-ink', number: 'text-5xl' },
  { face: 68, block: 'h-18 bg-raised text-white', number: 'text-4xl' },
  { face: 68, block: 'h-14 bg-raised text-soft', number: 'text-3xl' },
]

// İlk üç kürsüde, kalanlar altında liste
export function RankingCard({ entries }: { entries: RankingEntry[] }) {
  const top = entries.slice(0, 3)
  const rest = entries.slice(3)
  // Birinci ortada durur
  const order = top.length === 3 ? [1, 0, 2] : top.map((_, i) => i)

  return (
    <div className="bg-surface rounded-3xl overflow-hidden">
      <div className="flex items-end justify-center gap-2 px-3 pt-5">
        {order.map((place) => {
          const entry = top[place]
          // Galibiyeti eşit olanlar aynı basamakta durur
          const step = entry.wins > 0 ? top.filter((other) => other.wins > entry.wins).length : 2
          const { face, block, number } = PODIUM[step]
          return (
            <Pressable key={entry.key} onClick={entry.onClick} className="flex-1 min-w-0 max-w-36 flex flex-col items-center">
              <AvatarStack faces={entry.faces} size={face} />
              <EntryName entry={entry} className="mt-2" />
              <span className="text-muted text-sm truncate max-w-full">{entry.detail}</span>
              <span
                className={`w-full mt-2 rounded-t-2xl font-score font-bold tabular-nums flex items-center justify-center ${block} ${number}`}
              >
                {entry.wins}
              </span>
            </Pressable>
          )
        })}
      </div>
      {rest.length > 0 && (
        <div className="border-t border-line divide-y divide-line/60">
          {rest.map((entry, i) => (
            <Pressable
              key={entry.key}
              onClick={entry.onClick}
              className="w-full min-h-18 px-4 py-3 flex items-center gap-3 text-left"
            >
              <span className="w-5 text-muted font-score font-semibold text-xl shrink-0">{i + 4}</span>
              <AvatarStack faces={entry.faces} size={48} />
              <span className="flex-1 min-w-0">
                <EntryName entry={entry} className="block" />
                <span className="block text-muted text-sm truncate">{entry.detail}</span>
              </span>
              <span className="text-white font-score font-bold text-2xl tabular-nums shrink-0">{entry.wins}</span>
              {entry.onClick && <ChevronRight size={18} className="text-muted shrink-0" />}
            </Pressable>
          ))}
        </div>
      )}
    </div>
  )
}

function EntryName({ entry, className }: { entry: RankingEntry; className: string }) {
  return (
    <span className={`text-white font-medium truncate max-w-full ${className}`}>
      {entry.name}
      {entry.isMe && <span className="text-muted font-normal"> (sen)</span>}
    </span>
  )
}

function Pressable({
  onClick,
  className,
  children,
}: {
  onClick?: () => void
  className: string
  children: ReactNode
}) {
  return onClick ? (
    <button type="button" onClick={onClick} className={`${className} active:bg-raised/40`}>
      {children}
    </button>
  ) : (
    <div className={className}>{children}</div>
  )
}
