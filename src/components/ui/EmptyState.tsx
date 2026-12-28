import type { ReactNode } from 'react'
import { AvatarStack } from '@/components/AvatarGroup'
import { AVATAR_URLS } from '@/lib/avatars'

// Boş listede ne yapılacağını söyler, düğmesi altında durur
export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <div className="bg-surface rounded-3xl px-6 py-8 flex flex-col items-center text-center">
      <AvatarStack faces={[1, 14, 6].map((i) => ({ name: AVATAR_URLS[i], avatarUrl: AVATAR_URLS[i] }))} size={72} />
      <p className="text-white text-xl font-semibold mt-5">{title}</p>
      <p className="text-soft mt-1 max-w-72">{text}</p>
      {children && <div className="w-full flex flex-col gap-2 mt-6">{children}</div>}
    </div>
  )
}
