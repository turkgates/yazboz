import { Link, useRouterState } from '@tanstack/react-router'
import { Home, User, Users, BarChart2, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getSessionUser } from '@/lib/supabase'
import { countPendingMergeApprovals, countPendingRequests } from '@/lib/socialSupabase'
import { PLAYERS_REFRESH_EVENT } from '@/lib/friendUtils'

const NAV_ITEMS = [
  { to: '/home', icon: Home, label: 'Oyunlar' },
  { to: '/friends', icon: Users, label: 'Arkadaşlar' },
  { to: '/stats', icon: BarChart2, label: 'İstatistik' },
  { to: '/profile', icon: User, label: 'Profil' },
  { to: '/settings', icon: Settings, label: 'Ayarlar' },
] as const

export function BottomNavBar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [pendingCount, setPendingCount] = useState(0)

  const refreshPendingCount = () => {
    getSessionUser().then(async ({ data }) => {
      if (data.user) {
        const [requests, approvals] = await Promise.all([
          countPendingRequests(data.user.id),
          countPendingMergeApprovals(data.user.id),
        ])
        setPendingCount(requests + approvals)
      }
    })
  }

  useEffect(() => {
    refreshPendingCount()
  }, [pathname])

  useEffect(() => {
    window.addEventListener(PLAYERS_REFRESH_EVENT, refreshPendingCount)
    return () => window.removeEventListener(PLAYERS_REFRESH_EVENT, refreshPendingCount)
  }, [])

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-surface z-40 pb-[env(safe-area-inset-bottom)]">
      <div className="max-w-lg mx-auto grid grid-cols-5 h-16">
        {NAV_ITEMS.map((item) => {
          const active =
            pathname === item.to || (item.to === '/friends' && pathname.startsWith('/friend/'))
          const Icon = item.icon
          const badge = item.to === '/friends' && pendingCount > 0

          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 min-w-0 ${active ? 'text-tile' : 'text-muted'}`}
            >
              <span className="relative">
                <Icon size={23} strokeWidth={active ? 2.4 : 1.8} />
                {badge && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-4.5 h-4.5 px-1 bg-accent rounded-full flex items-center justify-center text-white text-[11px] font-bold">
                    {pendingCount > 9 ? '9+' : pendingCount}
                  </span>
                )}
              </span>
              <span className="text-xs font-medium truncate max-w-full">{item.label}</span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
