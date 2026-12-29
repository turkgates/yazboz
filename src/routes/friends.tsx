import { createFileRoute, Link, redirect } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ChevronRight, UserPlus } from 'lucide-react'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  fetchFriends,
  fetchPendingMergeApprovals,
  fetchPendingRequests,
  fetchPlayerLinks,
  fetchSentRequests,
  fetchUserProfile,
  fetchVisibleFinishedGames,
  getSupabaseErrorMessage,
  respondToFriendRequest,
  NO_PLAYER_LINKS,
  type PlayerLinks,
} from '@/lib/socialSupabase'
import {
  acceptFriendRequest,
  dispatchPlayersRefresh,
  type MergePromptTarget,
} from '@/lib/friendUtils'
import { markFriendRequestNotificationsRead } from '@/lib/notificationUtils'
import {
  computeComparisonStats,
  computeHeadToHead,
  intersectGames,
  selectFriendGames,
  selectMyGames,
} from '@/lib/statsUtils'
import { AddFriendSheet } from '@/components/friends/AddFriendSheet'
import { MergeRequestModal } from '@/components/MergeRequestModal'
import { AvatarStack } from '@/components/AvatarGroup'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { EmptyState } from '@/components/ui/EmptyState'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { HeaderAction, PageHeader } from '@/components/layout/PageHeader'
import type { Friend, FriendRequest, Game, MergeRequest, Profile, Round } from '@/types'

export const Route = createFileRoute('/friends')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: FriendsPage,
})

function FriendsPage() {
  const { players } = useSavedPlayers()
  const [userId, setUserId] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [friends, setFriends] = useState<Friend[]>([])
  const [pending, setPending] = useState<FriendRequest[]>([])
  const [sent, setSent] = useState<FriendRequest[]>([])
  const [mergeApprovals, setMergeApprovals] = useState<MergeRequest[]>([])
  const [links, setLinks] = useState<PlayerLinks>(NO_PLAYER_LINKS)
  const [games, setGames] = useState<Game[] | null>(null)
  const [roundsByGame, setRoundsByGame] = useState<Record<string, Round[]>>({})
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)
  const [respondingId, setRespondingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [mergeTarget, setMergeTarget] = useState<(MergePromptTarget & { requestId: string }) | null>(null)

  const loadFriends = async (uid: string) => {
    const [friendsRes, pendingRes, sentRes, approvals] = await Promise.all([
      fetchFriends(uid),
      fetchPendingRequests(uid),
      fetchSentRequests(uid),
      fetchPendingMergeApprovals(uid),
    ])
    setFriends(friendsRes.data ?? [])
    setPending(pendingRes.data ?? [])
    setSent(sentRes.data ?? [])
    setMergeApprovals(approvals)
    dispatchPlayersRefresh()
  }

  // Yeni arkadaşın oyunları ancak arkadaşlıktan sonra okunabilir
  const loadGames = async (uid: string) => {
    try {
      const [visible, playerLinks] = await Promise.all([fetchVisibleFinishedGames(), fetchPlayerLinks(uid)])
      setLinks(playerLinks)
      setGames(visible.games)
      setRoundsByGame(visible.roundsByGame)
    } catch (err: unknown) {
      console.error('Arkadaş istatistikleri yüklenemedi:', err)
      setGames([])
    }
  }

  useEffect(() => {
    const load = async () => {
      const { data: { user } } = await getSessionUser()
      if (!user) return
      setUserId(user.id)
      const [profileRes] = await Promise.all([fetchUserProfile(user.id), loadFriends(user.id)])
      setProfile(profileRes.data)
      setLoading(false)
      // Liste istatistikleri beklemesin
      loadGames(user.id)
    }
    load()
  }, [])

  const myName = profile?.display_name ?? ''

  const summaries = useMemo(() => {
    const map: Record<string, { played: number; winRate: number; myWins: number; friendWins: number; together: number }> = {}
    if (!games) return map
    const myGames = selectMyGames(games, userId, myName, links.linkedOwnerIds, links.seatedGameIds.get(userId))
    for (const friend of friends) {
      const name = friend.friend_profile?.display_name
      if (!name) continue
      const friendGames = selectFriendGames(games, friend.friend_id, name, userId, links.myLinkedFriendIds, links.seatedGameIds.get(friend.friend_id))
      const stats = computeComparisonStats(name, friendGames, roundsByGame)
      const h2h = computeHeadToHead(myName, name, intersectGames(myGames, friendGames), roundsByGame)
      map[friend.friend_id] = {
        played: stats.games,
        winRate: stats.winRate,
        myWins: h2h.myWins,
        friendWins: h2h.friendWins,
        together: h2h.games.length,
      }
    }
    return map
  }, [friends, games, roundsByGame, myName, userId, links])

  const sortedFriends = useMemo(() => {
    return [...friends].sort((a, b) => {
      const diff = (summaries[b.friend_id]?.together ?? 0) - (summaries[a.friend_id]?.together ?? 0)
      if (diff !== 0) return diff
      return (a.friend_profile?.display_name ?? '').localeCompare(b.friend_profile?.display_name ?? '', 'tr')
    })
  }, [friends, summaries])

  const handleRespond = async (req: FriendRequest, accept: boolean) => {
    setRespondingId(req.id)
    setError('')
    try {
      if (accept) {
        const target = await acceptFriendRequest(
          req.id,
          req.sender_id,
          req.sender_profile?.display_name ?? 'Arkadaş',
          req.sender_profile?.avatar_url ?? null
        )
        if (target) setMergeTarget({ ...target, requestId: req.id })
      } else {
        await respondToFriendRequest(req.id, false)
      }
      await markFriendRequestNotificationsRead(userId, req.sender_id)
      await loadFriends(userId)
      if (accept) await loadGames(userId)
    } catch (err: unknown) {
      console.error('İstek yanıtlama hatası:', err)
      setError(getSupabaseErrorMessage(err, 'İşlem başarısız'))
    } finally {
      setRespondingId(null)
    }
  }

  const handleAddChanged = async () => {
    await loadFriends(userId)
    await loadGames(userId)
  }

  const closeMerge = () => setMergeTarget(null)

  const friendIds = useMemo(() => new Set(friends.map((f) => f.friend_id)), [friends])
  const sentIds = useMemo(() => new Set(sent.map((r) => r.receiver_id)), [sent])
  const incomingIds = useMemo(() => new Set(pending.map((r) => r.sender_id)), [pending])

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title="Arkadaşlarım" back={false}>
        <HeaderAction
          label="Arkadaş ekle"
          tone="accent"
          icon={<UserPlus size={20} />}
          onClick={() => setShowAdd(true)}
        />
      </PageHeader>

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-4">
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <>
            {error && <p className="text-danger text-center">{error}</p>}

            {pending.map((req) => (
              <section key={req.id} className="bg-surface rounded-3xl p-4">
                <div className="flex items-center gap-4">
                  <PlayerAvatar
                    name={req.sender_profile?.display_name ?? '?'}
                    userId={req.sender_id}
                    avatarUrl={req.sender_profile?.avatar_url}
                    size={64}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-gold text-sm font-medium">Arkadaşlık isteği</p>
                    <p className="text-white text-lg font-semibold truncate">{req.sender_profile?.display_name}</p>
                    <p className="text-muted text-sm truncate">@{req.sender_profile?.username}</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => handleRespond(req, false)}
                    disabled={!!respondingId}
                    className="h-12 rounded-xl bg-raised disabled:opacity-50 text-white font-medium"
                  >
                    Reddet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRespond(req, true)}
                    disabled={!!respondingId}
                    className="h-12 rounded-xl bg-accent disabled:opacity-50 text-white font-semibold"
                  >
                    Kabul et
                  </button>
                </div>
              </section>
            ))}

            {mergeApprovals.map((req) => (
              <Link
                key={req.id}
                to="/merge-request/$requestId"
                params={{ requestId: req.id }}
                className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4"
              >
                <PlayerAvatar
                  name={req.requester_profile?.display_name ?? '?'}
                  userId={req.requester_id}
                  avatarUrl={req.requester_profile?.avatar_url}
                  size={64}
                />
                <span className="flex-1 min-w-0">
                  <span className="block text-gold text-sm font-medium">Onayını bekliyor</span>
                  <span className="block text-white font-medium leading-snug">
                    {req.requester_profile?.display_name}, "{req.local_player_name}" oyuncusunun sen olduğunu söylüyor
                  </span>
                </span>
                <ChevronRight size={18} className="text-gold shrink-0" />
              </Link>
            ))}

            {friends.length === 0 ? (
              <EmptyState title="Henüz arkadaşın yok" text="Arkadaşlarını ekle, kim daha çok kazanmış karşılaştırın.">
                <button
                  type="button"
                  onClick={() => setShowAdd(true)}
                  className="h-14 rounded-2xl bg-accent active:bg-accent-hover text-white text-lg font-semibold"
                >
                  Arkadaş ekle
                </button>
              </EmptyState>
            ) : (
              <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                {sortedFriends.map((friend) => {
                  const summary = summaries[friend.friend_id]
                  return (
                    <Link
                      key={friend.id}
                      to="/friend/$friendId"
                      params={{ friendId: friend.friend_id }}
                      className="min-h-22 px-4 py-3 flex items-center gap-4 active:bg-raised"
                    >
                      <PlayerAvatar
                        name={friend.friend_profile?.display_name ?? '?'}
                        userId={friend.friend_id}
                        avatarUrl={friend.friend_profile?.avatar_url}
                        size={60}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="block text-white text-lg font-medium truncate">
                          {friend.friend_profile?.display_name ?? 'İsimsiz'}
                        </span>
                        <span className="block text-muted text-sm truncate">
                          {!games
                            ? `@${friend.friend_profile?.username ?? ''}`
                            : summary?.played
                              ? `${summary.played} oyun, kazanma %${summary.winRate}`
                              : 'Henüz oyun yok'}
                        </span>
                      </span>
                      {!!summary?.together && (
                        <HeadToHead myWins={summary.myWins} friendWins={summary.friendWins} />
                      )}
                      <ChevronRight size={18} className="text-muted shrink-0" />
                    </Link>
                  )
                })}
              </div>
            )}

            {sent.length > 0 && (
              <section>
                <h2 className="text-white text-lg font-semibold mb-3 px-1">Yanıt bekleyenler</h2>
                <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                  {sent.map((req) => (
                    <div key={req.id} className="min-h-18 px-4 py-3 flex items-center gap-4">
                      <PlayerAvatar
                        name={req.receiver_profile?.display_name ?? '?'}
                        avatarUrl={req.receiver_profile?.avatar_url}
                        size={48}
                        className="opacity-60"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-soft font-medium truncate">{req.receiver_profile?.display_name}</p>
                        <p className="text-muted text-sm">İstek gönderildi</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <Link to="/players" className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4">
              <span className="flex-1 min-w-0">
                <span className="block text-white font-medium">Kayıtlı oyuncular</span>
                <span className="block text-muted text-sm">Görünümlerini sen seçersin</span>
              </span>
              <AvatarStack
                faces={players
                  .filter((p) => !p.linked_user_id)
                  .slice(0, 3)
                  .map((p) => ({ name: p.name, avatarUrl: p.avatar_url }))}
                size={44}
              />
              <ChevronRight size={18} className="text-muted shrink-0" />
            </Link>
          </>
        )}
      </div>

      <AnimatePresence>
        {showAdd && (
          <AddFriendSheet
            userId={userId}
            username={profile?.username ?? null}
            friendIds={friendIds}
            sentIds={sentIds}
            incomingIds={incomingIds}
            onClose={() => setShowAdd(false)}
            onChanged={handleAddChanged}
          />
        )}
      </AnimatePresence>

      {mergeTarget && (
        <MergeRequestModal
          friendUserId={mergeTarget.userId}
          friendName={mergeTarget.name}
          friendAvatarUrl={mergeTarget.avatarUrl}
          friendRequestId={mergeTarget.requestId}
          onComplete={closeMerge}
          onSkip={closeMerge}
        />
      )}
    </div>
  )
}

// Birlikte oynanan oyunlarda ben - o
function HeadToHead({ myWins, friendWins }: { myWins: number; friendWins: number }) {
  return (
    <span className="text-center shrink-0">
      <span className="block text-white font-score font-bold text-2xl leading-none tabular-nums">
        {myWins}–{friendWins}
      </span>
      <span className="block text-muted text-xs mt-1">
        {myWins > friendWins ? 'öndesin' : myWins < friendWins ? 'geridesin' : 'eşit'}
      </span>
    </span>
  )
}
