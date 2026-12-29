import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ChevronRight, Link2, UserMinus } from 'lucide-react'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  areFriends,
  countLocalPlayers,
  fetchMyMergeRequestTo,
  fetchPlayerLinks,
  fetchUserProfile,
  fetchVisibleFinishedGames,
  getSupabaseErrorMessage,
  removeFriend,
  NO_PLAYER_LINKS,
  type PlayerLinks,
} from '@/lib/socialSupabase'
import { dispatchPlayersRefresh } from '@/lib/friendUtils'
import {
  computeComparisonStats,
  computeHeadToHead,
  intersectGames,
  selectFriendGames,
  selectMyGames,
  type ComparisonStats,
  type HeadToHeadOutcome,
} from '@/lib/statsUtils'
import { getGameBadgeLabel } from '@/lib/gameTypes'
import { formatDistanceToNow } from '@/lib/dateUtils'
import { KnownFaces } from '@/hooks/useSavedPlayers'
import { Segmented } from '@/components/ui/Segmented'
import { ConfirmDialog } from '@/components/ui/Sheet'
import { HeaderAction, PageHeader } from '@/components/layout/PageHeader'
import { FriendPortrait } from '@/components/friends/FriendPortrait'
import { GameResultModal } from '@/components/GameResultModal'
import { MergeRequestModal } from '@/components/MergeRequestModal'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { PlayerStats } from '@/components/PlayerStats'
import type { Game, MergeRequest, Profile, Round } from '@/types'

export const Route = createFileRoute('/friend/$friendId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: FriendDetailPage,
})

type Tab = 'compare' | 'stats'
type Scope = 'shared' | 'overall'

const RECENT_GAMES = 5
const DUEL_SIZE = 88
// Önde olanın çevresinde taş rengi halka durur
const LEADER_RING = 'ring-4 ring-tile ring-offset-3 ring-offset-surface'

function FriendDetailPage() {
  const { friendId } = Route.useParams()
  const navigate = useNavigate()

  const [myId, setMyId] = useState('')
  const [me, setMe] = useState<Profile | null>(null)
  const [friend, setFriend] = useState<Profile | null>(null)
  const [isFriend, setIsFriend] = useState(false)
  const [games, setGames] = useState<Game[]>([])
  const [roundsByGame, setRoundsByGame] = useState<Record<string, Round[]>>({})
  const [links, setLinks] = useState<PlayerLinks>(NO_PLAYER_LINKS)
  const [localPlayerCount, setLocalPlayerCount] = useState(0)
  const [mergeRequest, setMergeRequest] = useState<MergeRequest | null>(null)
  const [showMerge, setShowMerge] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [tab, setTab] = useState<Tab>('compare')
  const [scope, setScope] = useState<Scope | null>(null)
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState('')

  const loadMergeState = async (uid: string) => {
    const [count, request] = await Promise.all([
      countLocalPlayers(uid),
      fetchMyMergeRequestTo(uid, friendId),
    ])
    setLocalPlayerCount(count)
    setMergeRequest(request)
  }

  useEffect(() => {
    const load = async () => {
      setLoading(true)
      setLoadError(false)
      const { data: { user } } = await getSessionUser()
      if (!user) return
      setMyId(user.id)

      try {
        const [meRes, friendRes, friendship, visible, playerLinks] = await Promise.all([
          fetchUserProfile(user.id),
          fetchUserProfile(friendId),
          areFriends(user.id, friendId),
          fetchVisibleFinishedGames(),
          fetchPlayerLinks(user.id),
        ])
        await loadMergeState(user.id)
        setLinks(playerLinks)
        setMe(meRes.data)
        setFriend(friendRes.data)
        setIsFriend(friendship)
        setGames(visible.games)
        setRoundsByGame(visible.roundsByGame)
      } catch (err: unknown) {
        console.error('Arkadaş sayfası yüklenemedi:', err)
        setLoadError(true)
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [friendId])

  const myName = me?.display_name ?? ''
  const friendName = friend?.display_name ?? friend?.username ?? 'Arkadaş'

  const friendGames = useMemo(
    () => selectFriendGames(games, friendId, friendName, myId, links.myLinkedFriendIds, links.seatedGameIds.get(friendId)),
    [games, friendId, friendName, myId, links]
  )
  const myGames = useMemo(
    () => selectMyGames(games, myId, myName, links.linkedOwnerIds, links.seatedGameIds.get(myId)),
    [games, myId, myName, links]
  )
  const headToHead = useMemo(
    () => computeHeadToHead(myName, friendName, intersectGames(myGames, friendGames), roundsByGame),
    [myName, friendName, myGames, friendGames, roundsByGame]
  )
  const sharedGames = useMemo(() => headToHead.games.map((g) => g.game), [headToHead])

  const activeScope: Scope = scope ?? (sharedGames.length > 0 ? 'shared' : 'overall')

  const comparison = useMemo(() => {
    return {
      mine: computeComparisonStats(myName, activeScope === 'shared' ? sharedGames : myGames, roundsByGame),
      theirs: computeComparisonStats(friendName, activeScope === 'shared' ? sharedGames : friendGames, roundsByGame),
    }
  }, [activeScope, myName, friendName, sharedGames, myGames, friendGames, roundsByGame])

  const handleRemove = async () => {
    setRemoving(true)
    setRemoveError('')
    try {
      await removeFriend(friendId)
      dispatchPlayersRefresh()
      navigate({ to: '/friends', replace: true })
    } catch (err: unknown) {
      setRemoveError(getSupabaseErrorMessage(err, 'Arkadaş çıkarılamadı'))
      setRemoving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (loadError || !friend || !isFriend) {
    return (
      <div className="min-h-dvh bg-page flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-white">
          {loadError ? 'Bilgiler yüklenemedi. Bağlantını kontrol edip tekrar dene.' : 'Bu kişi arkadaş listende değil'}
        </p>
        <Link to="/friends" className="text-accent-bright font-semibold">
          Arkadaşlarıma dön
        </Link>
      </div>
    )
  }

  const { myWins, friendWins, ties, sameTeam } = headToHead
  const together = headToHead.games.length
  const verdict =
    together === 0
      ? 'Henüz birlikte oyununuz yok'
      : myWins > friendWins
        ? 'Sen öndesin'
        : myWins < friendWins
          ? `${friendName} önde`
          : 'Eşitsiniz'
  const details = [
    `Birlikte ${together} oyun`,
    ties > 0 && `${ties} beraberlik`,
    sameTeam > 0 && `${sameTeam} aynı takım`,
  ].filter(Boolean).join(', ')

  return (
    <div className="min-h-dvh bg-page flex flex-col pb-28">
      <PageHeader title={friendName}>
        <HeaderAction
          label="Arkadaşlıktan çıkar"
          icon={<UserMinus size={20} />}
          onClick={() => setConfirmRemove(true)}
        />
      </PageHeader>

      <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-4">
        <section className="bg-surface rounded-3xl px-4 pt-5 pb-4">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <Duelist label="Sen">
              <PlayerAvatar
                name={myName || '?'}
                avatarUrl={me?.avatar_url}
                size={DUEL_SIZE}
                className={myWins > friendWins ? LEADER_RING : ''}
              />
            </Duelist>
            <p className="text-white font-score font-bold text-6xl tabular-nums whitespace-nowrap leading-none">
              {myWins}
              <span className="text-muted mx-1.5">–</span>
              {friendWins}
            </p>
            <Duelist label={friendName}>
              <FriendPortrait
                userId={myId}
                friendId={friendId}
                name={friendName}
                avatarUrl={friend.avatar_url}
                size={DUEL_SIZE}
                className={friendWins > myWins ? LEADER_RING : ''}
              />
            </Duelist>
          </div>
          <p className="text-white text-lg font-semibold text-center mt-4">{verdict}</p>
          {together > 0 && <p className="text-soft text-sm text-center mt-0.5">{details}</p>}
        </section>

        <Segmented
          options={[
            { value: 'compare' as Tab, label: 'Karşılaştırma' },
            { value: 'stats' as Tab, label: 'İstatistikler' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'compare' ? (
          <>
            {mergeRequest?.status === 'pending' && (
              <p className="bg-surface rounded-2xl px-4 py-3 text-gold">
                "{mergeRequest.local_player_name}" oyuncun için {friendName} onayı bekleniyor.
              </p>
            )}
            {mergeRequest?.status === 'rejected' && (
              <p className="bg-surface rounded-2xl px-4 py-3 text-soft">
                {friendName}, "{mergeRequest.local_player_name}" oyuncunla birleştirmeyi reddetti.
              </p>
            )}

            <section className="bg-surface rounded-3xl p-4">
              <div className="mb-3">
                <Segmented
                  size="sm"
                  options={[
                    { value: 'shared' as Scope, label: `Birlikte (${together})` },
                    { value: 'overall' as Scope, label: 'Genel' },
                  ]}
                  value={activeScope}
                  onChange={setScope}
                />
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] gap-x-2 text-muted text-sm font-medium pb-1.5 border-b border-line">
                <span className="text-left">Sen</span>
                <span />
                <span className="text-right truncate">{friendName}</span>
              </div>
              <ComparisonRows mine={comparison.mine} theirs={comparison.theirs} />

              <p className="text-muted text-sm mt-3">
                {activeScope === 'shared'
                  ? 'Yalnızca birlikte oynadığınız oyunlar.'
                  : 'Kendi kayıtların ve arkadaşlarının seni oyuncu olarak bağladığı kayıtlar.'}
              </p>
            </section>

            {together > 0 && (
              <section>
                <h2 className="text-white text-lg font-semibold mb-3">Birlikte son oyunlar</h2>
                <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                  {headToHead.games.slice(0, RECENT_GAMES).map(({ game, myRank, friendRank, outcome }) => (
                    <button
                      key={game.id}
                      type="button"
                      onClick={() => setSelectedGameId(game.id)}
                      className="w-full min-h-18 px-4 py-3 flex items-center gap-3 text-left active:bg-raised"
                    >
                      <span className="flex-1 min-w-0">
                        <span className="block text-white font-medium truncate">
                          Sen {myRank}., {friendName} {friendRank}.
                        </span>
                        <span className="block text-muted text-sm truncate">
                          {getGameBadgeLabel(game)}, {formatDistanceToNow(game.finished_at ?? game.created_at)}
                        </span>
                      </span>
                      <OutcomeLabel outcome={outcome} />
                      <ChevronRight size={18} className="text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {localPlayerCount > 0 && (
              <button
                type="button"
                onClick={() => setShowMerge(true)}
                className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center gap-4 text-left"
              >
                <span className="w-12 h-12 rounded-full bg-raised flex items-center justify-center shrink-0">
                  <Link2 size={20} className="text-soft" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-white font-medium">Kayıtlı oyuncumla birleştir</span>
                  <span className="block text-muted text-sm">{friendName} onaylarsa eski oyunlar ona geçer</span>
                </span>
                <ChevronRight size={16} className="text-muted shrink-0" />
              </button>
            )}
          </>
        ) : (
          <>
            <p className="text-muted text-sm">Arkadaşının kendi kayıtları ve senin ona bağladığın kayıtlar sayılır.</p>
            <PlayerStats
              playerName={friendName}
              games={friendGames}
              roundsByGame={roundsByGame}
              showHistory
            />
          </>
        )}
      </div>

      <KnownFaces value={[
        { name: myName, avatarUrl: me?.avatar_url ?? null },
        { name: friendName, avatarUrl: friend.avatar_url, userId: friendId },
      ]}>
        <GameResultModal
          gameId={selectedGameId ?? ''}
          isOpen={!!selectedGameId}
          onClose={() => setSelectedGameId(null)}
        />
      </KnownFaces>

      {showMerge && (
        <MergeRequestModal
          friendUserId={friendId}
          friendName={friendName}
          friendAvatarUrl={friend.avatar_url}
          onComplete={async () => {
            setShowMerge(false)
            await loadMergeState(myId)
          }}
          onSkip={async () => {
            setShowMerge(false)
            await loadMergeState(myId)
          }}
          onCancel={() => setShowMerge(false)}
        />
      )}

      <AnimatePresence>
        {confirmRemove && (
          <ConfirmDialog
            message={`${friendName} arkadaşlıktan çıksın mı?`}
            detail="İki taraftan da listeden çıkar ve kendisine bildirim gider. Kayıtlı oyunlar silinmez."
            confirmLabel="Çıkar"
            busy={removing}
            error={removeError}
            onCancel={() => setConfirmRemove(false)}
            onConfirm={() => void handleRemove()}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

function ComparisonRows({ mine, theirs }: { mine: ComparisonStats; theirs: ComparisonStats }) {
  const rows: {
    label: string
    mine: number | null
    theirs: number | null
    format?: (value: number) => string
    better?: 'high' | 'low'
  }[] = [
    { label: 'Oyun', mine: mine.games, theirs: theirs.games },
    { label: 'Kazanma', mine: mine.wins, theirs: theirs.wins, better: 'high' },
    { label: 'Kazanma oranı', mine: mine.winRate, theirs: theirs.winRate, format: (v) => `%${v}`, better: 'high' },
    { label: 'Ort. sıra (tekli)', mine: mine.avgRank, theirs: theirs.avgRank, format: (v) => v.toLocaleString('tr-TR'), better: 'low' },
    { label: 'El kazanma', mine: mine.roundWinRate, theirs: theirs.roundWinRate, format: (v) => `%${v}`, better: 'high' },
    { label: 'Okey atma', mine: mine.okeyThrows, theirs: theirs.okeyThrows, better: 'high' },
    { label: 'Okey yakma', mine: mine.okeyBurns, theirs: theirs.okeyBurns, better: 'low' },
  ]

  return (
    <div className="divide-y divide-line/60">
      {rows.map((row) => {
        const comparable = row.better && row.mine !== null && row.theirs !== null && row.mine !== row.theirs
        const mineBetter =
          comparable && (row.better === 'high' ? row.mine! > row.theirs! : row.mine! < row.theirs!)
        const theirsBetter = comparable && !mineBetter
        const show = (value: number | null) =>
          value === null ? '—' : row.format ? row.format(value) : String(value)

        return (
          <div key={row.label} className="grid grid-cols-[1fr_auto_1fr] items-center gap-x-2 h-12">
            <span className={`text-left font-score font-semibold text-xl tabular-nums ${mineBetter ? 'text-minus' : 'text-white'}`}>
              {show(row.mine)}
            </span>
            <span className="text-soft text-sm text-center">{row.label}</span>
            <span className={`text-right font-score font-semibold text-xl tabular-nums ${theirsBetter ? 'text-minus' : 'text-white'}`}>
              {show(row.theirs)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

const OUTCOMES: Record<HeadToHeadOutcome, { label: string; tone: string }> = {
  me: { label: 'Öndesin', tone: 'text-minus' },
  friend: { label: 'Geridesin', tone: 'text-danger' },
  tie: { label: 'Berabere', tone: 'text-soft' },
  same_team: { label: 'Aynı takım', tone: 'text-soft' },
}

function OutcomeLabel({ outcome }: { outcome: HeadToHeadOutcome }) {
  const { label, tone } = OUTCOMES[outcome]
  return <span className={`shrink-0 text-sm font-semibold ${tone}`}>{label}</span>
}

function Duelist({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 flex flex-col items-center gap-3">
      {children}
      <span className="text-white text-lg font-medium truncate max-w-full">{label}</span>
    </div>
  )
}
