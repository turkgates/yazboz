import { useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import {
  Bell,
  ChevronRight,
  Link2,
  Radio,
  Trophy,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react'
import { supabase, getSessionUser } from '@/lib/supabase'
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  MERGE_OPEN_EVENT,
} from '@/lib/notificationUtils'
import type { AppNotification } from '@/types'
import { formatDistanceToNow } from '@/lib/dateUtils'
import { PlayerAvatar } from '@/components/PlayerAvatar'

const ICONS: Partial<Record<AppNotification['type'], LucideIcon>> = {
  friend_request: UserPlus,
  friend_accepted: UserCheck,
  friend_removed: UserMinus,
  merge_request: Link2,
  merge_done: Link2,
  merge_notify: Link2,
  merge_approved: Link2,
  merge_rejected: Link2,
  group_joined: Users,
  group_left: Users,
  group_removed: Users,
  group_deleted: Users,
  live_invite: Radio,
  live_finished: Trophy,
}

function getAvatarMeta(notification: AppNotification) {
  const data = notification.data ?? {}
  const name =
    (data.sender_name as string) ??
    (data.friend_name as string) ??
    (data.requester_name as string) ??
    (data.merged_by_name as string) ??
    null
  const avatarUrl = (data.sender_avatar_url as string | null) ?? null
  const userId = [data.sender_id, data.friend_id, data.requester_id, data.merged_by, data.actor_id].find(
    (id): id is string => typeof id === 'string'
  )
  return { name, avatarUrl, userId }
}

export function NotificationBell() {
  const navigate = useNavigate()
  const [userId, setUserId] = useState<string | null>(null)
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [showPanel, setShowPanel] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.is_read).length

  useEffect(() => {
    getSessionUser().then(({ data: { user } }) => {
      if (user) setUserId(user.id)
    })
  }, [])

  useEffect(() => {
    if (!userId) return

    fetchNotifications(userId).then(setNotifications)

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          setNotifications((prev) => [payload.new as AppNotification, ...prev])
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId])

  useEffect(() => {
    if (!showPanel) return

    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setShowPanel(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showPanel])

  const handleMarkAllRead = async () => {
    if (!userId) return
    await markAllNotificationsRead(userId)
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })))
  }

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!notification.is_read) {
      await markNotificationRead(notification.id)
      setNotifications((prev) =>
        prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n))
      )
    }

    switch (notification.type) {
      case 'friend_request':
      case 'friend_removed':
        setShowPanel(false)
        navigate({ to: '/friends' })
        break
      case 'merge_request': {
        const requestId = notification.data?.request_id as string | undefined
        setShowPanel(false)
        if (requestId) navigate({ to: '/merge-request/$requestId', params: { requestId } })
        else navigate({ to: '/friends' })
        break
      }
      case 'merge_done':
        setShowPanel(false)
        navigate({ to: '/profile', search: { tab: 'stats' } })
        break
      case 'friend_accepted':
      case 'merge_approved':
      case 'merge_rejected': {
        const friendId = notification.data?.friend_id as string | undefined
        setShowPanel(false)
        if (friendId) navigate({ to: '/friend/$friendId', params: { friendId } })
        else navigate({ to: '/friends' })
        break
      }
      case 'group_joined':
      case 'group_left': {
        const groupId = notification.data?.group_id as string | undefined
        setShowPanel(false)
        if (groupId) navigate({ to: '/group/$groupId', params: { groupId } })
        else navigate({ to: '/groups' })
        break
      }
      case 'group_removed':
      case 'group_deleted':
        setShowPanel(false)
        navigate({ to: '/groups' })
        break
      case 'live_invite': {
        const code = notification.data?.live_code as string | undefined
        setShowPanel(false)
        navigate({ to: '/join-table', search: { code } })
        break
      }
      case 'live_finished': {
        const gameId = notification.data?.game_id as string | undefined
        setShowPanel(false)
        if (gameId) navigate({ to: '/live/$gameId', params: { gameId } })
        break
      }
      default:
        break
    }
  }

  return (
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setShowPanel((v) => !v)}
        className="relative w-11 h-11 flex items-center justify-center rounded-full text-soft"
        aria-label="Bildirimler"
      >
        <Bell size={22} />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 min-w-5 h-5 px-1 bg-accent rounded-full text-xs font-semibold text-white flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {showPanel && (
        <div className="fixed left-4 right-4 top-[calc(env(safe-area-inset-top)+3.75rem)] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 max-h-[70vh] overflow-hidden bg-surface border border-line rounded-3xl shadow-xl z-50 flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line">
            <h3 className="text-white text-lg font-semibold">Bildirimler</h3>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="h-11 text-accent-bright text-sm font-medium"
                >
                  Hepsini okundu say
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPanel(false)}
                aria-label="Kapat"
                className="w-11 h-11 -mr-3 flex items-center justify-center text-soft"
              >
                <X size={20} />
              </button>
            </div>
          </div>

          <div className="overflow-y-auto flex-1">
            {notifications.length === 0 ? (
              <p className="text-soft text-center py-10">Yeni bir şey yok</p>
            ) : (
              notifications.map((notification) => {
                const { name, avatarUrl, userId: senderId } = getAvatarMeta(notification)
                const Icon = ICONS[notification.type] ?? Bell
                const answer =
                  notification.type === 'friend_request'
                    ? 'Yanıtla'
                    : notification.type === 'merge_request'
                      ? 'İstatistikleri gör ve yanıtla'
                      : null

                return (
                  <button
                    key={notification.id}
                    type="button"
                    onClick={() => handleNotificationClick(notification)}
                    className="w-full px-4 py-3 flex gap-3 text-left border-b border-line/60 last:border-0 active:bg-raised"
                  >
                    {name ? (
                      <PlayerAvatar name={name} userId={senderId} avatarUrl={avatarUrl} size={48} />
                    ) : (
                      <span className="w-12 h-12 rounded-full bg-raised text-soft flex items-center justify-center shrink-0">
                        <Icon size={22} />
                      </span>
                    )}
                    <span className="flex-1 min-w-0">
                      <span className={`block leading-snug ${notification.is_read ? 'text-soft' : 'text-white'}`}>
                        {notification.body}
                      </span>
                      <span className="block text-muted text-sm mt-0.5">
                        {formatDistanceToNow(notification.created_at)}
                      </span>
                      {answer && !notification.is_read && (
                        <span className="mt-1 flex items-center gap-1 text-accent-bright font-medium">
                          {answer}
                          <ChevronRight size={16} />
                        </span>
                      )}
                    </span>
                    {!notification.is_read && <span className="w-2.5 h-2.5 mt-1.5 rounded-full bg-accent shrink-0" />}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export { MERGE_OPEN_EVENT }
