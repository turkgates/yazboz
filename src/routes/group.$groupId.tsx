import { createFileRoute, Link, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ChevronRight, LogOut, Play, Trash2, UserMinus, UserPlus } from 'lucide-react'
import { supabase, getSessionUser, getLocalSession } from '@/lib/supabase'
import {
  fetchFriends,
  fetchGroupById,
  fetchGroupGamesWithRounds,
  fetchGroupMembers,
  leaveGroup,
  removeGroupMember,
  syncGroupGames,
} from '@/lib/socialSupabase'
import {
  computeGroupStats,
  type GroupRecord,
} from '@/lib/groupStatsUtils'
import { formatDistanceToNow } from '@/lib/dateUtils'
import { getGameFamily, listGameFamilies, matchesGameFilter, type GameFilterKey } from '@/lib/gameTypes'
import type { Friend, Game, Group, GroupMember, Round } from '@/types'
import { Segmented } from '@/components/ui/Segmented'
import { PageHeader } from '@/components/layout/PageHeader'
import { GameResultModal } from '@/components/GameResultModal'
import { InviteSheet } from '@/components/groups/InviteSheet'
import { FinishedGameRow } from '@/components/home/GameCards'
import { AvatarStack } from '@/components/AvatarGroup'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { RankingCard } from '@/components/RankingCard'
import { ConfirmDialog } from '@/components/ui/Sheet'
import { EmptyState } from '@/components/ui/EmptyState'
import { KnownFaces, useSavedPlayers } from '@/hooks/useSavedPlayers'

export const Route = createFileRoute('/group/$groupId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: GroupDetailPage,
})

type Tab = 'ranking' | 'records' | 'games' | 'members'
// Okeyin türü ya da başka bir oyunun anahtarı
type TypeFilter = string

const TABS: { value: Tab; label: string }[] = [
  { value: 'ranking', label: 'Sıralama' },
  { value: 'records', label: 'Enler' },
  { value: 'games', label: 'Oyunlar' },
  { value: 'members', label: 'Üyeler' },
]

const TYPE_FILTERS: { key: GameFilterKey; label: string }[] = [
  { key: 'cezali', label: 'Cezalı' },
  { key: 'bankolu', label: 'Bankolu' },
  { key: 'sayili', label: 'Sayılı' },
  { key: '101', label: '101' },
]

const GAMES_PAGE_SIZE = 10
const MAX_GROUP_MEMBERS = 10
const HERO_AVATAR_LIMIT = 5

interface ConfirmAction {
  title: string
  body: string
  label: string
  run: () => Promise<void>
}

function GroupDetailPage() {
  useSavedPlayers()
  const { groupId } = Route.useParams()
  const navigate = useNavigate()

  const [userId, setUserId] = useState('')
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const [games, setGames] = useState<Game[]>([])
  const [roundsByGame, setRoundsByGame] = useState<Record<string, Round[]>>({})
  const [friendIds, setFriendIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [tab, setTab] = useState<Tab>('ranking')
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [visibleGames, setVisibleGames] = useState(GAMES_PAGE_SIZE)
  const [selectedGameId, setSelectedGameId] = useState<string | null>(null)
  const [showInvite, setShowInvite] = useState(false)
  const [confirm, setConfirm] = useState<ConfirmAction | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [actionError, setActionError] = useState('')

  const load = async () => {
    const { data: { user } } = await getSessionUser()
    if (!user) return
    setUserId(user.id)
    setLoadError(false)

    try {
      await syncGroupGames(groupId)

      const [groupRes, membersRes, groupGames, friendsRes] = await Promise.all([
        fetchGroupById(groupId),
        fetchGroupMembers(groupId),
        fetchGroupGamesWithRounds(groupId),
        fetchFriends(user.id),
      ])

      setGroup(groupRes.data)
      setMembers(membersRes.data ?? [])
      setGames(groupGames.games)
      setRoundsByGame(groupGames.roundsByGame)
      setFriendIds(new Set(((friendsRes.data ?? []) as Friend[]).map((f) => f.friend_id)))
    } catch (err: unknown) {
      console.error('Grup yüklenemedi:', err)
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [groupId])

  const memberInputs = useMemo(
    () =>
      members.map((m) => ({
        userId: m.user_id,
        name: m.profiles?.display_name ?? 'İsimsiz',
        avatarUrl: m.profiles?.avatar_url ?? null,
      })),
    [members]
  )

  const availableTypes = useMemo(
    () => [
      ...TYPE_FILTERS.filter((t) => games.some((g) => matchesGameFilter(g, [t.key]))),
      ...listGameFamilies(games).filter((family) => family.key !== 'okey'),
    ],
    [games]
  )

  const filteredGames = useMemo(() => {
    if (typeFilter === 'all') return games
    const okeyType = TYPE_FILTERS.find((t) => t.key === typeFilter)
    return games.filter((g) =>
      okeyType ? matchesGameFilter(g, [okeyType.key]) : getGameFamily(g).key === typeFilter
    )
  }, [games, typeFilter])
  const hasOkey = filteredGames.some((g) => getGameFamily(g).key === 'okey')

  const stats = useMemo(
    () => computeGroupStats(memberInputs, filteredGames, roundsByGame),
    [memberInputs, filteredGames, roundsByGame]
  )

  const runConfirm = async () => {
    if (!confirm) return
    setConfirming(true)
    setActionError('')
    try {
      await confirm.run()
      setConfirm(null)
    } catch (err: unknown) {
      console.error('Grup işlemi hatası:', err)
      setActionError(err instanceof Error ? err.message : 'İşlem başarısız')
    } finally {
      setConfirming(false)
    }
  }

  const askLeave = () => {
    setActionError('')
    setConfirm({
      title: `${group?.name} grubundan ayrılıyor musun?`,
      body: 'Diğer üyelere bildirim gider.',
      label: 'Ayrıl',
      run: async () => {
        const { error } = await leaveGroup(groupId, userId)
        if (error) throw new Error(error.message)
        navigate({ to: '/groups' })
      },
    })
  }

  const askRemove = (member: GroupMember) => {
    setActionError('')
    setConfirm({
      title: `${member.profiles?.display_name ?? 'Bu üye'} gruptan çıksın mı?`,
      body: 'Kendisine bildirim gider.',
      label: 'Çıkar',
      run: async () => {
        await removeGroupMember(member.id)
        await load()
      },
    })
  }

  const askDelete = () => {
    setActionError('')
    setConfirm({
      title: `${group?.name} silinsin mi?`,
      body: 'Grup herkes için silinir ve geri alınamaz. Oyunlar durur, grup sıralaması kaybolur.',
      label: 'Sil',
      run: async () => {
        const { error } = await supabase
          .from('groups')
          .delete()
          .eq('id', groupId)
          .eq('owner_id', userId)
        if (error) throw new Error(error.message)
        navigate({ to: '/groups' })
      },
    })
  }

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!group) {
    return (
      <div className="min-h-dvh bg-page flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-white">
          {loadError ? 'Grup yüklenemedi. Bağlantını kontrol edip tekrar dene.' : 'Grup bulunamadı'}
        </p>
        <Link to="/groups" className="text-accent-bright font-semibold">
          Gruplara dön
        </Link>
      </div>
    )
  }

  const isOwner = group.owner_id === userId
  const hasGames = games.length > 0

  return (
    <KnownFaces value={memberInputs}>
      <div className="min-h-dvh bg-page flex flex-col pb-28">
        <PageHeader title={group.name} />

        <div className="flex-1 px-4 pt-2 max-w-lg mx-auto w-full flex flex-col gap-4">
          <section className="flex flex-col items-center text-center">
            <AvatarStack
              faces={memberInputs.slice(0, HERO_AVATAR_LIMIT)}
              size={memberInputs.length > 3 ? 72 : 88}
              ring="ring-page"
            />
            <p className="text-white text-lg font-medium mt-4">
              {members.length} üye, {games.length} oyun
            </p>
            <p className="text-soft text-sm">
              {games.length > 0
                ? `Son oyun ${formatDistanceToNow(games[0].finished_at ?? games[0].created_at)}`
                : 'Henüz oyun yok'}
            </p>
            <div className="w-full grid grid-cols-[1fr_auto] gap-2 mt-4">
              <Link
                to="/new-game"
                search={{ group: group.id }}
                className="h-14 rounded-2xl bg-accent active:bg-accent-hover text-white text-lg font-semibold flex items-center justify-center gap-2"
              >
                <Play size={18} fill="currentColor" />
                Bu grupla oyna
              </Link>
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="h-14 px-5 rounded-2xl bg-surface active:bg-raised text-white font-medium flex items-center justify-center gap-2"
              >
                <UserPlus size={18} />
                Davet et
              </button>
            </div>
          </section>

          <Segmented options={TABS} value={tab} onChange={setTab} />

          {tab !== 'members' && availableTypes.length > 1 && (
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
              {[{ key: 'all', label: 'Tümü' }, ...availableTypes].map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={typeFilter === key}
                  onClick={() => {
                    setTypeFilter(key)
                    setVisibleGames(GAMES_PAGE_SIZE)
                  }}
                  className={`h-11 px-4 rounded-full font-medium shrink-0 ${
                    typeFilter === key ? 'bg-tile text-tile-ink' : 'bg-surface text-soft'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {tab === 'ranking' &&
            (hasGames ? (
              <>
                <RankingCard
                  entries={stats.members.map((member) => {
                    const isMe = member.userId === userId
                    const isFriend = friendIds.has(member.userId)
                    return {
                      key: member.userId,
                      name: member.name,
                      faces: [member],
                      wins: member.wins,
                      detail: member.games > 0 ? `${member.games} oyun, %${member.winRate}` : 'Oyun yok',
                      isMe,
                      onClick: isMe
                        ? () => navigate({ to: '/profile', search: { tab: 'stats' } })
                        : isFriend
                          ? () => navigate({ to: '/friend/$friendId', params: { friendId: member.userId } })
                          : undefined,
                    }
                  })}
                />
                <div className={`grid ${hasOkey ? 'grid-cols-4' : 'grid-cols-2'} bg-surface rounded-3xl py-4`}>
                  <SummaryTile label="Oyun" value={stats.games} />
                  <SummaryTile label="El" value={stats.rounds} />
                  {hasOkey && (
                    <>
                      <SummaryTile label="Okey" value={stats.okeyThrows} />
                      <SummaryTile label="Yakma" value={stats.okeyBurns} />
                    </>
                  )}
                </div>
              </>
            ) : (
              <NoGames />
            ))}

          {tab === 'records' &&
            (hasGames ? (
              <div className="flex flex-col gap-5">
                <RecordSection title="En iyiler" records={stats.bestRecords} onOpenGame={setSelectedGameId} />
                <RecordSection title="En kötüler" records={stats.worstRecords} onOpenGame={setSelectedGameId} />
                <RecordSection title="Grup" records={stats.gameRecords} onOpenGame={setSelectedGameId} />
              </div>
            ) : (
              <NoGames />
            ))}

          {tab === 'games' &&
            (hasGames ? (
              <div>
                <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                  {filteredGames.slice(0, visibleGames).map((game) => (
                    <FinishedGameRow
                      key={game.id}
                      game={game}
                      rounds={roundsByGame[game.id] ?? []}
                      onClick={() => setSelectedGameId(game.id)}
                    />
                  ))}
                </div>
                {visibleGames < filteredGames.length && (
                  <button
                    type="button"
                    onClick={() => setVisibleGames((v) => v + GAMES_PAGE_SIZE)}
                    className="w-full h-12 mt-1 text-soft font-medium"
                  >
                    Daha eskiler
                  </button>
                )}
              </div>
            ) : (
              <NoGames />
            ))}

          {tab === 'members' && (
            <div className="flex flex-col gap-4">
              <button
                type="button"
                onClick={() => setShowInvite(true)}
                className="bg-surface active:bg-raised rounded-3xl p-4 flex items-center justify-between gap-3 text-left"
              >
                <span className="min-w-0">
                  <span className="block text-muted text-sm">Davet kodu</span>
                  <span className="block text-white font-score text-3xl font-bold tracking-widest">{group.invite_code}</span>
                </span>
                <span className="flex items-center gap-1 text-accent-bright font-medium shrink-0">
                  QR ve paylaş
                  <ChevronRight size={16} />
                </span>
              </button>

              <section>
                <h2 className="text-white text-lg font-semibold mb-3">
                  Üyeler ({members.length}/{MAX_GROUP_MEMBERS})
                </h2>
                <div className="bg-surface rounded-3xl overflow-hidden divide-y divide-line/60">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="min-h-20 px-4 py-3 flex items-center gap-4"
                    >
                      <PlayerAvatar
                        name={member.profiles?.display_name ?? '?'}
                        userId={member.user_id}
                        avatarUrl={member.profiles?.avatar_url}
                        size={56}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-white font-medium truncate">
                          {member.profiles?.display_name ?? 'İsimsiz'}
                          {member.user_id === userId && <span className="text-muted font-normal"> (sen)</span>}
                        </p>
                        <p className="text-muted text-sm truncate">
                          {member.user_id === group.owner_id ? 'Grup sahibi' : `@${member.profiles?.username ?? ''}`}
                        </p>
                      </div>
                      {isOwner && member.user_id !== userId && (
                        <button
                          type="button"
                          aria-label={`${member.profiles?.display_name ?? 'Üyeyi'} çıkar`}
                          onClick={() => askRemove(member)}
                          className="w-11 h-11 rounded-full flex items-center justify-center text-soft shrink-0"
                        >
                          <UserMinus size={20} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {isOwner ? (
                <button
                  type="button"
                  onClick={askDelete}
                  className="h-12 text-danger font-medium flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} />
                  Grubu sil
                </button>
              ) : (
                <button
                  type="button"
                  onClick={askLeave}
                  className="h-12 text-danger font-medium flex items-center justify-center gap-2"
                >
                  <LogOut size={16} />
                  Gruptan ayrıl
                </button>
              )}
            </div>
          )}
        </div>

        <GameResultModal
          gameId={selectedGameId ?? ''}
          isOpen={!!selectedGameId}
          onClose={() => setSelectedGameId(null)}
          onViewScoreboard={(gameId) => {
            setSelectedGameId(null)
            navigate({ to: '/game/$gameId', params: { gameId } })
          }}
        />

        <AnimatePresence>
          {showInvite && <InviteSheet group={group} onClose={() => setShowInvite(false)} />}
        </AnimatePresence>

        <AnimatePresence>
          {confirm && (
            <ConfirmDialog
              message={confirm.title}
              detail={confirm.body}
              confirmLabel={confirm.label}
              busy={confirming}
              error={actionError}
              onCancel={() => setConfirm(null)}
              onConfirm={() => void runConfirm()}
            />
          )}
        </AnimatePresence>
      </div>
    </KnownFaces>
  )
}

function NoGames() {
  return (
    <EmptyState
      title="Henüz grup oyunu yok"
      text="Üyelerden en az ikisinin oynadığı oyunlar burada toplanır ve sıralama oluşur."
    />
  )
}

function SummaryTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="text-center">
      <p className="text-white font-score font-bold text-3xl leading-none tabular-nums">{value}</p>
      <p className="text-soft text-sm mt-1.5">{label}</p>
    </div>
  )
}

function RecordSection({
  title,
  records,
  onOpenGame,
}: {
  title: string
  records: GroupRecord[]
  onOpenGame: (gameId: string) => void
}) {
  if (records.length === 0) return null

  return (
    <section>
      <h2 className="text-white text-lg font-semibold mb-3">{title}</h2>
      <div className="grid grid-cols-2 gap-2">
        {records.map((record) => (
          <RecordCard key={record.key} record={record} onOpenGame={onOpenGame} />
        ))}
      </div>
    </section>
  )
}

function RecordCard({
  record,
  onOpenGame,
}: {
  record: GroupRecord
  onOpenGame: (gameId: string) => void
}) {
  const [first, ...others] = record.holders
  const content = (
    <>
      <span className="block text-soft text-sm">{record.title}</span>
      {first && (
        <>
          <span className="block mt-3">
            <AvatarStack faces={record.holders.slice(0, 3)} size={60} />
          </span>
          <span className="block text-white font-medium truncate mt-2">
            {first.name}
            {others.length === 1 && ` & ${others[0].name}`}
            {others.length > 1 && ` +${others.length}`}
          </span>
        </>
      )}
      <span className="block text-gold font-semibold text-lg truncate">{record.value}</span>
      {record.detail && <span className="block text-muted text-sm truncate">{record.detail}</span>}
    </>
  )

  const className = 'block bg-surface rounded-3xl p-4 text-left min-w-0'

  return record.gameId ? (
    <button type="button" onClick={() => onOpenGame(record.gameId!)} className={`${className} active:bg-raised`}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  )
}
