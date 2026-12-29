import { createRootRoute, Outlet, useRouterState } from '@tanstack/react-router'
import { useEffect, useState, useCallback } from 'react'
import { getSessionUser, supabase } from '@/lib/supabase'
import { ensureSelfInPlayers, checkPendingMergeRequest } from '@/lib/socialSupabase'
import type { User } from '@supabase/supabase-js'
import { BottomNavBar } from '@/components/layout/BottomNavBar'
import { SyncBanner } from '@/components/layout/SyncBanner'
import { Toaster } from '@/components/layout/Toaster'
import { PendingMergeModal, MergeRequestModal } from '@/components/MergeRequestModal'
import { refreshFriendAvatars } from '@/lib/friendAvatars'
import { PLAYERS_REFRESH_EVENT } from '@/lib/friendUtils'
import { MERGE_OPEN_EVENT } from '@/lib/notificationUtils'

export const Route = createRootRoute({
  component: RootLayout,
})

function RootLayout() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [mergeUserId, setMergeUserId] = useState<string | null>(null)
  const [mergeCheckKey, setMergeCheckKey] = useState(0)
  const [manualMerge, setManualMerge] = useState<{
    friendUserId: string
    friendName: string
    friendAvatarUrl: string | null
  } | null>(null)
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const isResetPassword = pathname === '/reset-password'
  const hideBottomNav =
    pathname.startsWith('/game/') ||
    pathname.startsWith('/game-over/') ||
    pathname.startsWith('/live/') ||
    pathname === '/auth' ||
    pathname === '/' ||
    pathname === '/onboarding' ||
    pathname === '/new-game' ||
    pathname === '/tracker' ||
    pathname.startsWith('/merge-request/') ||
    isResetPassword

  useEffect(() => {
    getSessionUser().then(({ data }) => {
      setUser(data.user)
      setLoading(false)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Çevrimdışıyken yenilenemeyen oturum çıkış sayılmaz
      if (session || event === 'SIGNED_OUT') setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) {
      setMergeUserId(null)
      return
    }
    ensureSelfInPlayers().then(async () => {
      const pending = await checkPendingMergeRequest(user.id)
      setMergeUserId(pending ? user.id : null)
    })
  }, [user, mergeCheckKey])

  const userId = user?.id
  useEffect(() => {
    if (!userId) return
    const load = () => {
      refreshFriendAvatars(userId).catch((error) => console.error('Arkadaş görselleri yüklenemedi:', error))
    }
    load()
    window.addEventListener(PLAYERS_REFRESH_EVENT, load)
    window.addEventListener('online', load)
    return () => {
      window.removeEventListener(PLAYERS_REFRESH_EVENT, load)
      window.removeEventListener('online', load)
    }
  }, [userId])

  const openMergeForFriend = useCallback(async (friendUserId: string) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, avatar_url')
      .eq('id', friendUserId)
      .maybeSingle<{ display_name: string | null; avatar_url: string | null }>()

    setManualMerge({
      friendUserId,
      friendName: profile?.display_name ?? 'Arkadaş',
      friendAvatarUrl: profile?.avatar_url ?? null,
    })
  }, [])

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ friendUserId: string }>).detail
      if (detail?.friendUserId) openMergeForFriend(detail.friendUserId)
    }
    window.addEventListener(MERGE_OPEN_EVENT, handler)
    return () => window.removeEventListener(MERGE_OPEN_EVENT, handler)
  }, [openMergeForFriend])

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-full border-4 border-accent border-t-transparent animate-spin" />
          <p className="text-soft text-sm">Yükleniyor...</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <SyncBanner />
      <Toaster />
      <Outlet />
      {!hideBottomNav && <BottomNavBar />}
      {mergeUserId && !isResetPassword && (
        <PendingMergeModal
          userId={mergeUserId}
          onDone={() => {
            setMergeUserId(null)
            setMergeCheckKey((k) => k + 1)
          }}
        />
      )}
      {manualMerge && (
        <MergeRequestModal
          friendUserId={manualMerge.friendUserId}
          friendName={manualMerge.friendName}
          friendAvatarUrl={manualMerge.friendAvatarUrl}
          onComplete={() => setManualMerge(null)}
          onSkip={() => setManualMerge(null)}
        />
      )}
    </>
  )
}
