import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { AvatarStack } from '@/components/AvatarGroup'
import type { GroupSummary } from '@/lib/socialSupabase'

const VISIBLE_FACES = 4

export function GroupRow({ group }: { group: GroupSummary }) {
  return (
    <Link
      to="/group/$groupId"
      params={{ groupId: group.id }}
      className="min-h-18 px-4 py-3 flex items-center gap-3 active:bg-raised"
    >
      <span className="flex-1 min-w-0">
        <span className="block text-white font-medium truncate">{group.name}</span>
        <span className="block text-muted text-sm">
          {group.members.length} üye, {group.gamesCount} oyun
        </span>
      </span>
      <AvatarStack
        faces={group.members.slice(0, VISIBLE_FACES).map((m) => ({ name: m.name, avatarUrl: m.avatar_url, userId: m.user_id }))}
        size={40}
      />
      <ChevronRight size={18} className="text-muted shrink-0" />
    </Link>
  )
}
