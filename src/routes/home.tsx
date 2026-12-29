import { createFileRoute, useNavigate, redirect, Link } from '@tanstack/react-router'
import { useEffect, useState, type ReactNode } from 'react'
import { fetchGamesPaginated, getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  countPendingMergeApprovals,
  countPendingRequests,
  fetchFriends,
  fetchMyGroupSummaries,
  fetchUserProfile,
  PENDING_INVITE_KEY,
  type GroupSummary,
} from '@/lib/socialSupabase'
import { getGameBadgeLabel } from '@/lib/gameTypes'
import type { Friend, Game, Round } from '@/types'
import { Plus, ChevronRight, Dices, Grid2x2Check, Radio, RotateCcw, UserPlus } from 'lucide-react'
import { fetchMyLiveTables, PENDING_TABLE_KEY } from '@/lib/liveTable'
import { loadRoundsForGames, markNetworkDown, mergeLocalGames, withReadTimeout } from '@/lib/gameSync'
import { GameResultModal } from '@/components/GameResultModal'
import { ActiveGameCard, ActiveGameRow, FinishedGameRow, useGameFaces } from '@/components/home/GameCards'
import { NotificationBell } from '@/components/NotificationBell'
import { AvatarStack } from '@/components/AvatarGroup'
import { GroupRow } from '@/components/groups/GroupRow'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { AVATAR_URLS } from '@/lib/avatars'
import { LogoMark, Wordmark } from '@/components/Logo'

const PAGE_SIZE = 5
const HOME_GROUP_LIMIT = 3
const DISPLAY_NAME_KEY = 'yazboz-display-name'

export const Route = createFileRoute('/home')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) {
      throw redirect({ to: '/auth' })
    }
  },
  component: HomePage,
})

function HomePage() {
  const navigate = useNavigate()
  // Kartlardaki görselleri yeniler
  useSavedPlayers()
  const [activeGames, setActiveGames] = useState<Game[]>([])
  const [finishedGames, setFinishedGames] = useState<Game[]>([])
  const [activeOffset, setActiveOffset] = useState(0)
  const [finishedOffset, setFinishedOffset] = useState(0)
  const [hasMoreActive, setHasMoreActive] = useState(false)
  const [hasMoreFinished, setHasMoreFinished] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadingMoreActive, setLoadingMoreActive] = useState(false)
  const [loadingMoreFinished, setLoadingMoreFinished] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState('')
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [groups, setGroups] = useState<GroupSummary[]>([])
  const [friends, setFriends] = useState<Friend[]>([])
  const [pendingRequests, setPendingRequests] = useState(0)
  const [pendingMerges, setPendingMerges] = useState(0)
  const [offline, setOffline] = useState(!navigator.onLine)
  const [liveTables, setLiveTables] = useState<Game[]>([])
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null)
  const [roundsByGame, setRoundsByGame] = useState<Record<string, Round[]>>({})

  useEffect(() => {
    const inviteCode = sessionStorage.getItem(PENDING_INVITE_KEY)
    if (inviteCode) {
      sessionStorage.removeItem(PENDING_INVITE_KEY)
      navigate({ to: '/join-group', search: { code: inviteCode }, replace: true })
      return
    }
    const tableCode = sessionStorage.getItem(PENDING_TABLE_KEY)
    if (tableCode) {
      sessionStorage.removeItem(PENDING_TABLE_KEY)
      navigate({ to: '/join-table', search: { code: tableCode }, replace: true })
      return
    }
    loadData()

    const reload = () => loadData()
    window.addEventListener('online', reload)
    return () => window.removeEventListener('online', reload)
  }, [])

  const addRounds = async (games: Game[]) => {
    const loaded = await loadRoundsForGames(games)
    setRoundsByGame((prev) => ({ ...prev, ...loaded }))
  }

  const loadData = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return
    setUserId(user.id)

    const showLocal = async () => {
      setOffline(true)
      setDisplayName(localStorage.getItem(DISPLAY_NAME_KEY) ?? user.email?.split('@')[0] ?? '')
      const active = mergeLocalGames(user.id, 'active', [])
      const finished = mergeLocalGames(user.id, 'finished', [])
      await addRounds([...active, ...finished])
      setActiveGames(active)
      setFinishedGames(finished)
      setHasMoreActive(false)
      setHasMoreFinished(false)
      setLoading(false)
    }

    // İnternet yokken yalnızca telefonda duran oyunlar gösterilir
    if (!navigator.onLine) {
      showLocal()
      return
    }

    const gamesResult = await withReadTimeout(
      Promise.all([
        fetchUserProfile(user.id),
        fetchGamesPaginated(user.id, 'active', 0, PAGE_SIZE),
        fetchGamesPaginated(user.id, 'finished', 0, PAGE_SIZE),
      ])
    )

    if (!gamesResult || gamesResult[1].status === 0) {
      markNetworkDown(true)
      showLocal()
      return
    }

    markNetworkDown(false)
    setOffline(false)

    const [profileRes, activeRes, finishedRes] = gamesResult
    const name = profileRes.data?.display_name ?? user.email?.split('@')[0] ?? ''
    setDisplayName(name)
    setAvatarUrl(profileRes.data?.avatar_url ?? null)
    if (profileRes.data?.display_name) localStorage.setItem(DISPLAY_NAME_KEY, name)

    const active = mergeLocalGames(user.id, 'active', activeRes.data ?? [])
    const finished = mergeLocalGames(user.id, 'finished', finishedRes.data ?? [])

    const [groupList, friendsRes, pendingCount, mergeCount, tables] = await Promise.all([
      fetchMyGroupSummaries(user.id),
      fetchFriends(user.id),
      countPendingRequests(user.id),
      countPendingMergeApprovals(user.id),
      fetchMyLiveTables(user.id),
      addRounds([...active, ...finished]),
    ])

    setLiveTables(tables)
    setGroups(groupList)
    setFriends(friendsRes.data ?? [])
    setPendingRequests(pendingCount)
    setPendingMerges(mergeCount)
    setActiveGames(active)
    setFinishedGames(finished)
    setActiveOffset(PAGE_SIZE)
    setFinishedOffset(PAGE_SIZE)
    setHasMoreActive((activeRes.data ?? []).length === PAGE_SIZE)
    setHasMoreFinished((finishedRes.data ?? []).length === PAGE_SIZE)
    setLoading(false)
  }

  const loadMoreActive = async () => {
    if (!userId || loadingMoreActive) return
    setLoadingMoreActive(true)
    const { data } = await fetchGamesPaginated(userId, 'active', activeOffset, PAGE_SIZE)
    const batch = data ?? []
    await addRounds(batch)
    setActiveGames((prev) => [...prev, ...batch])
    setActiveOffset((prev) => prev + PAGE_SIZE)
    setHasMoreActive(batch.length === PAGE_SIZE)
    setLoadingMoreActive(false)
  }

  const loadMoreFinished = async () => {
    if (!userId || loadingMoreFinished) return
    setLoadingMoreFinished(true)
    const { data } = await fetchGamesPaginated(userId, 'finished', finishedOffset, PAGE_SIZE)
    const batch = data ?? []
    await addRounds(batch)
    setFinishedGames((prev) => [...prev, ...batch])
    setFinishedOffset((prev) => prev + PAGE_SIZE)
    setHasMoreFinished(batch.length === PAGE_SIZE)
    setLoadingMoreFinished(false)
  }

  const [currentGame, ...otherGames] = activeGames
  const roundsOf = (game: Game) => roundsByGame[game.id] ?? []

  return (
    <div className="min-h-dvh pb-28">
      <header className="px-4 pt-safe-top">
        <div className="flex items-center justify-between h-16 max-w-lg mx-auto">
          <h1 className="flex items-center gap-2 text-2xl text-white">
            <LogoMark size={32} />
            <Wordmark />
          </h1>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <Link to="/profile" aria-label="Profilim">
              <PlayerAvatar name={displayName || '?'} avatarUrl={avatarUrl} size={42} />
            </Link>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-9 h-9 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <main className="px-4 pt-2 max-w-lg mx-auto space-y-8">
          <section className="space-y-3">
            {currentGame ? (
              <ActiveGameCard game={currentGame} rounds={roundsOf(currentGame)} />
            ) : finishedGames[0] ? (
              <RematchCard game={finishedGames[0]} />
            ) : (
              <WelcomeCard />
            )}

            <Link
              to="/new-game"
              className="h-16 rounded-2xl bg-accent active:bg-accent-hover text-white text-xl font-semibold flex items-center justify-center gap-2"
            >
              <Plus size={24} strokeWidth={2.4} />
              Yeni oyun
            </Link>

            <div className="grid grid-cols-3 gap-2">
              <QuickLink to="/join-table" icon={<Radio size={22} />} label="Masaya katıl" />
              <QuickLink to="/tracker" icon={<Grid2x2Check size={22} />} label="Taş takibi" />
              <QuickLink to="/dice" icon={<Dices size={22} />} label="Zar at" />
            </div>
          </section>

          {pendingRequests + pendingMerges > 0 && (
            <Link
              to="/friends"
              className="min-h-14 rounded-2xl bg-gold/15 px-4 py-3 flex items-center gap-3"
            >
              <UserPlus size={20} className="text-gold shrink-0" />
              <span className="flex-1 min-w-0 text-white font-medium">
                {[
                  pendingRequests > 0 && `${pendingRequests} arkadaşlık isteği`,
                  pendingMerges > 0 && `${pendingMerges} birleştirme onayı`,
                ].filter(Boolean).join(', ')} bekliyor
              </span>
              <ChevronRight size={18} className="text-gold shrink-0" />
            </Link>
          )}

          {!offline && liveTables.length > 0 && (
            <HomeSection title="Katıldığın masalar">
              {liveTables.map((game) => (
                <Link
                  key={game.id}
                  to="/live/$gameId"
                  params={{ gameId: game.id }}
                  className="min-h-16 px-4 py-3 flex items-center gap-3 active:bg-raised"
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-minus animate-pulse shrink-0" />
                  <span className="flex-1 min-w-0 text-white font-medium truncate">{game.players.join(', ')}</span>
                  <span className="h-9 px-4 rounded-full bg-minus/15 text-minus text-sm font-semibold flex items-center shrink-0">
                    İzle
                  </span>
                </Link>
              ))}
            </HomeSection>
          )}

          {otherGames.length > 0 && (
            <HomeSection
              title="Yarım kalanlar"
              more={hasMoreActive ? { loading: loadingMoreActive, onClick: loadMoreActive } : undefined}
            >
              {otherGames.map((game) => (
                <ActiveGameRow key={game.id} game={game} rounds={roundsOf(game)} />
              ))}
            </HomeSection>
          )}

          {!offline && (
            <>
              <FriendsSection friends={friends} />
              <GroupsSection groups={groups} />
            </>
          )}

          {finishedGames.length > 0 && (
            <HomeSection
              title="Biten oyunlar"
              more={hasMoreFinished ? { loading: loadingMoreFinished, onClick: loadMoreFinished } : undefined}
            >
              {finishedGames.map((game) => (
                <FinishedGameRow
                  key={game.id}
                  game={game}
                  rounds={roundsOf(game)}
                  onClick={() => setSelectedGameId(game.id)}
                />
              ))}
            </HomeSection>
          )}

        </main>
      )}

      <GameResultModal
        gameId={selectedGameId ?? ''}
        isOpen={!!selectedGameId}
        onClose={() => setSelectedGameId(null)}
        onViewScoreboard={(gameId) => {
          setSelectedGameId(null)
          navigate({ to: '/game/$gameId', params: { gameId } })
        }}
      />
    </div>
  )
}

// Masada oyun yokken son kadroyla yeniden başlamak tek dokunuş
function RematchCard({ game }: { game: Game }) {
  const facesOf = useGameFaces(game)
  return (
    <Link
      to="/new-game"
      search={{ again: game.id }}
      className="bg-surface active:bg-raised rounded-3xl p-5 flex flex-col items-center gap-3 text-center"
    >
      <AvatarStack faces={facesOf(game.players)} size={72} />
      <span className="max-w-full">
        <span className="block text-white text-lg font-semibold truncate">{game.players.join(', ')}</span>
        <span className="block text-soft text-sm">{getGameBadgeLabel(game)}</span>
      </span>
      <span className="w-full h-12 rounded-2xl bg-raised text-white font-semibold flex items-center justify-center gap-2">
        <RotateCcw size={18} />
        Aynı kadroyla oyna
      </span>
    </Link>
  )
}

function WelcomeCard() {
  return (
    <div className="bg-surface rounded-3xl p-6 flex flex-col items-center gap-4 text-center">
      <AvatarStack faces={AVATAR_URLS.slice(0, 5).map((url) => ({ name: url, avatarUrl: url }))} size={68} />
      <span>
        <span className="block text-white text-xl font-semibold">Masa hazır mı?</span>
        <span className="block text-soft mt-1">Oyunu başlat, elleri gir, hesabı Okeyif tutsun.</span>
      </span>
    </div>
  )
}

function QuickLink({ to, icon, label }: { to: '/join-table' | '/tracker' | '/dice'; icon: ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className="pt-4 pb-3 rounded-2xl bg-surface active:bg-raised flex flex-col items-center gap-3"
    >
      <span className="w-10 h-12 rounded-lg bg-tile text-tile-ink shadow-[0_3px_0_var(--color-tile-edge)] flex items-center justify-center">
        {icon}
      </span>
      <span className="text-white text-sm font-medium">{label}</span>
    </Link>
  )
}

function HomeSection({
  title,
  linkTo,
  more,
  children,
}: {
  title: string
  linkTo?: '/groups' | '/friends'
  more?: { loading: boolean; onClick: () => void }
  children: ReactNode
}) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-white text-lg font-semibold">{title}</h2>
        {linkTo && (
          <Link to={linkTo} className="text-accent-bright text-sm font-medium py-1">
            Tümü
          </Link>
        )}
      </div>
      <div className="bg-surface rounded-2xl overflow-hidden divide-y divide-line/60">{children}</div>
      {more && (
        <button
          type="button"
          onClick={more.onClick}
          disabled={more.loading}
          className="w-full h-12 mt-1 text-soft font-medium disabled:opacity-50"
        >
          {more.loading ? 'Yükleniyor...' : 'Daha eskiler'}
        </button>
      )}
    </section>
  )
}

function GroupsSection({ groups }: { groups: GroupSummary[] }) {
  if (groups.length === 0) {
    return (
      <section className="bg-surface rounded-3xl p-5">
        <p className="text-white text-lg font-semibold">Masanı grup yap</p>
        <p className="text-soft mt-1">Birlikte oynadığın oyunlar ve kazanma sıralaması tek yerde toplansın.</p>
        <div className="grid grid-cols-2 gap-2 mt-4">
          <Link
            to="/groups"
            search={{ create: true }}
            className="h-12 rounded-xl bg-raised text-white font-medium flex items-center justify-center"
          >
            Grup kur
          </Link>
          <Link
            to="/join-group"
            className="h-12 rounded-xl bg-raised text-white font-medium flex items-center justify-center"
          >
            Kodla katıl
          </Link>
        </div>
      </section>
    )
  }

  return (
    <HomeSection title="Gruplarım" linkTo="/groups">
      {groups.slice(0, HOME_GROUP_LIMIT).map((group) => (
        <GroupRow key={group.id} group={group} />
      ))}
    </HomeSection>
  )
}

function FriendsSection({ friends }: { friends: Friend[] }) {
  if (friends.length === 0) {
    return (
      <Link to="/friends" className="bg-surface rounded-3xl p-4 flex items-center gap-4 active:bg-raised">
        <AvatarStack faces={AVATAR_URLS.slice(5, 8).map((url) => ({ name: url, avatarUrl: url }))} size={44} />
        <span className="flex-1 min-w-0">
          <span className="block text-white font-semibold">Arkadaşlarını ekle</span>
          <span className="block text-soft text-sm">Kim daha çok kazanmış, karşılaştırın</span>
        </span>
        <ChevronRight size={18} className="text-muted shrink-0" />
      </Link>
    )
  }

  return (
    <section>
      <div className="flex items-center justify-between mb-3 px-1">
        <h2 className="text-white text-lg font-semibold">Arkadaşlarım</h2>
        <Link to="/friends" className="text-accent-bright text-sm font-medium py-1">
          Tümü
        </Link>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 -mx-4 px-4">
        {friends.map((friend) => {
          const name = friend.friend_profile?.display_name ?? '?'
          return (
            <Link
              key={friend.id}
              to="/friend/$friendId"
              params={{ friendId: friend.friend_id }}
              className="flex flex-col items-center gap-2 w-18 shrink-0"
            >
              <PlayerAvatar name={name} userId={friend.friend_id} avatarUrl={friend.friend_profile?.avatar_url} size={64} />
              <span className="text-white text-sm truncate w-full text-center">{name}</span>
            </Link>
          )
        })}
        <Link to="/friends" className="flex flex-col items-center gap-2 w-18 shrink-0">
          <span className="w-16 h-16 rounded-full border-2 border-dashed border-line-strong text-soft flex items-center justify-center">
            <Plus size={24} />
          </span>
          <span className="text-soft text-sm">Ekle</span>
        </Link>
      </div>
    </section>
  )
}
