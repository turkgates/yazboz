import { fetchAllPages, supabase, getSessionUser } from '@/lib/supabase'
import { filterGamesWithPlayer, groupRoundsByGame } from '@/lib/statsUtils'
import type { Friend, FriendRequest, Game, Group, GroupMember, MergeRequest, Profile, Round, SavedPlayer } from '@/types'

export function getSupabaseErrorMessage(err: unknown, fallback = 'Bir hata oluştu'): string {
  if (err instanceof Error) return err.message
  if (typeof err === 'object' && err !== null && 'message' in err) {
    const msg = (err as { message: unknown }).message
    if (typeof msg === 'string' && msg.trim()) return msg
  }
  return fallback
}

// ── Profiles ──────────────────────────────────────────────────────────────

function normalizeUsername(input: string): string {
  return input.trim().replace(/^@/, '').toLowerCase()
}

export async function fetchUserProfile(userId: string) {
  return supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single<Profile>()
}

export async function upsertProfile(
  userId: string,
  data: Partial<Pick<Profile, 'username' | 'display_name' | 'avatar_url' | 'bio'>>
) {
  const payload: Record<string, unknown> = { id: userId, ...data }
  if (typeof payload.username === 'string') {
    payload.username = normalizeUsername(payload.username as string)
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single<Profile>()

  if (error) {
    const { data: updated, error: updateError } = await supabase
      .from('profiles')
      .update(data as Record<string, unknown>)
      .eq('id', userId)
      .select()
      .single<Profile>()

    if (updateError) {
      console.error('Profil kaydetme hatası:', updateError)
      return { data: null, error: updateError }
    }
    return { data: updated, error: null }
  }

  return { data: profile, error: null }
}

export async function checkUsernameAvailable(
  username: string,
  excludeUserId?: string
): Promise<boolean> {
  const normalized = normalizeUsername(username)
  if (!normalized) return false

  const { data, error } = await supabase.rpc('check_username_available', {
    p_username: normalized,
    p_exclude_user_id: excludeUserId ?? null,
  })

  if (!error && typeof data === 'boolean') return data

  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .ilike('username', normalized)
    .maybeSingle()

  if (!existing) return true
  if (excludeUserId && existing.id === excludeUserId) return true
  return false
}

export async function searchProfileByUsername(username: string) {
  const normalized = normalizeUsername(username)
  if (!normalized) return { data: null, error: null }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    'search_profile_by_username',
    { p_username: normalized }
  )

  if (!rpcError) {
    const row = (Array.isArray(rpcData) ? rpcData[0] : rpcData) as
      | Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>
      | undefined
    return { data: row ?? null, error: null }
  }

  console.error('Kullanıcı arama RPC hatası:', rpcError)
  return supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .ilike('username', normalized)
    .maybeSingle<Pick<Profile, 'id' | 'username' | 'display_name' | 'avatar_url'>>()
}

// ── Groups ────────────────────────────────────────────────────────────────

export async function fetchMyGroups(userId: string) {
  const { data: memberships, error: memberError } = await supabase
    .from('group_members')
    .select('group_id, role, joined_at')
    .eq('user_id', userId)
    .order('joined_at', { ascending: false })

  if (memberError) {
    console.error('fetchMyGroups memberships error:', memberError)
    return { data: [] as Group[], error: memberError }
  }

  if (!memberships?.length) {
    return { data: [] as Group[], error: null }
  }

  const groupIds = memberships.map((m) => m.group_id)
  const { data: groups, error: groupsError } = await supabase
    .from('groups')
    .select('id, name, invite_code, owner_id, created_at')
    .in('id', groupIds)

  if (groupsError) {
    console.error('fetchMyGroups groups error:', groupsError)
    return { data: [] as Group[], error: groupsError }
  }

  const roleMap = Object.fromEntries(memberships.map((m) => [m.group_id, m.role]))
  const result: Group[] = (groups ?? []).map((g) => ({
    ...g,
    myRole: roleMap[g.id] as 'admin' | 'member',
  }))

  return { data: result, error: null }
}

export interface GroupSummary extends Group {
  members: { user_id: string; name: string; avatar_url: string | null }[]
  gamesCount: number
}

export async function fetchMyGroupSummaries(userId: string): Promise<GroupSummary[]> {
  const { data: groups } = await fetchMyGroups(userId)
  if (!groups.length) return []

  const groupIds = groups.map((g) => g.id)
  const [membersRes, gamesRes] = await Promise.all([
    supabase.from('group_members').select('group_id, user_id').in('group_id', groupIds),
    supabase.from('group_games').select('group_id').in('group_id', groupIds),
  ])
  if (membersRes.error) console.error('Grup üyeleri yüklenemedi:', membersRes.error)
  if (gamesRes.error) console.error('Grup oyunları yüklenemedi:', gamesRes.error)

  const members = membersRes.data ?? []
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, display_name, avatar_url')
    .in('id', [...new Set(members.map((m) => m.user_id))])
  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  return groups.map((group) => ({
    ...group,
    members: members
      .filter((m) => m.group_id === group.id)
      .map((m) => ({
        user_id: m.user_id,
        name: profileMap[m.user_id]?.display_name ?? 'İsimsiz',
        avatar_url: profileMap[m.user_id]?.avatar_url ?? null,
      })),
    gamesCount: (gamesRes.data ?? []).filter((g) => g.group_id === group.id).length,
  }))
}

export async function fetchGroupById(groupId: string) {
  return supabase.from('groups').select('*').eq('id', groupId).single<Group>()
}

export async function fetchGroupMembers(groupId: string) {
  const { data: members, error } = await supabase
    .from('group_members')
    .select('id, role, joined_at, user_id')
    .eq('group_id', groupId)

  if (error) {
    console.error('Üye hatası:', error)
    return { data: [] as GroupMember[], error }
  }

  const userIds = (members ?? []).map((m) => m.user_id)
  if (!userIds.length) return { data: [] as GroupMember[], error: null }

  const { data: profiles, error: profileError } = await supabase
    .from('profiles')
    .select('id, display_name, username, avatar_url')
    .in('id', userIds)

  if (profileError) console.error('Üye profil hatası:', profileError)

  const profileMap = Object.fromEntries(
    (profiles ?? []).map((p) => [p.id, p])
  )

  const result: GroupMember[] = (members ?? []).map((m) => ({
    id: m.id,
    group_id: groupId,
    user_id: m.user_id,
    role: m.role as 'admin' | 'member',
    joined_at: m.joined_at,
    profiles: profileMap[m.user_id] ?? undefined,
  }))

  return { data: result, error: null }
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let code = ''
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)]
  }
  return code
}

async function findAvailableInviteCode(): Promise<string> {
  // Pre-check may fail under RLS; rely on insert retry for uniqueness
  return generateInviteCode()
}

export async function createGroup(name: string, ownerId: string): Promise<Group> {
  let lastError: Error | null = null

  for (let attempt = 0; attempt < 10; attempt++) {
    const inviteCode = await findAvailableInviteCode()

    const { data: group, error } = await supabase
      .from('groups')
      .insert({ name, owner_id: ownerId, invite_code: inviteCode })
      .select()
      .single<Group>()

    // Sahibin admin üyeliğini on_group_created tetikleyicisi ekler
    if (!error && group) return group

    if (error?.code === '23505') {
      lastError = error
      continue
    }

    console.error('Grup oluşturma hatası:', error)
    throw error ?? new Error('Grup oluşturulamadı')
  }

  throw lastError ?? new Error('Davet kodu oluşturulamadı, tekrar deneyin')
}

// Giriş yapmamış biri davet bağlantısını açarsa kod girişten sonra kullanılır
export const PENDING_INVITE_KEY = 'yazboz-pending-invite'

export async function joinGroupByCode(code: string): Promise<Group> {
  const { data, error } = await supabase.rpc('join_group_by_invite_code', {
    p_code: code,
  })

  if (error) {
    console.error('Katılma hatası detay:', error)
    throw new Error(error.message)
  }

  return { ...(data as Group), myRole: 'member' }
}

export async function leaveGroup(groupId: string, userId: string) {
  return supabase
    .from('group_members')
    .delete()
    .eq('group_id', groupId)
    .eq('user_id', userId)
}

export async function addGameToGroups(gameId: string, players: string[], currentUserId: string) {
  const { data: memberships } = await supabase
    .from('group_members')
    .select('group_id')
    .eq('user_id', currentUserId)
  if (!memberships?.length) return

  for (const { group_id } of memberships) {
    const { data: groupMembers } = await fetchGroupMembers(group_id)
    const groupNames = groupMembers
      .map((m) => m.profiles?.display_name?.toLowerCase())
      .filter(Boolean)

    const playingGroupMembers = players.filter((p) => groupNames.includes(p.toLowerCase()))
    if (playingGroupMembers.length >= 2) {
      const { error } = await supabase
        .from('group_games')
        .upsert(
          { group_id, game_id: gameId },
          { onConflict: 'group_id,game_id', ignoreDuplicates: true }
        )

      if (error) console.error('Grup oyunu ekleme hatası:', error)
    }
  }
}

// ── Friends ───────────────────────────────────────────────────────────────

export async function fetchFriends(userId: string) {
  const { data: rows, error } = await supabase
    .from('friends')
    .select('id, user_id, friend_id, created_at')
    .eq('user_id', userId)

  if (error) return { data: null, error }

  const friendIds = (rows ?? []).map((r) => r.friend_id)
  if (!friendIds.length) return { data: [] as Friend[], error: null }

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', friendIds)

  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  const data: Friend[] = (rows ?? []).map((r) => ({
    ...r,
    friend_profile: profileMap[r.friend_id],
  }))

  return { data, error: null }
}

export async function fetchPendingRequests(userId: string) {
  const { data: rows, error } = await supabase
    .from('friend_requests')
    .select('id, sender_id, receiver_id, status, created_at')
    .eq('receiver_id', userId)
    .eq('status', 'pending')

  if (error) return { data: null, error }

  const senderIds = (rows ?? []).map((r) => r.sender_id)
  if (!senderIds.length) return { data: [] as FriendRequest[], error: null }

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', senderIds)

  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  const data: FriendRequest[] = (rows ?? []).map((r) => ({
    ...r,
    status: r.status as FriendRequest['status'],
    sender_profile: profileMap[r.sender_id],
  }))

  return { data, error: null }
}

export async function fetchSentRequests(userId: string) {
  const { data: rows, error } = await supabase
    .from('friend_requests')
    .select('id, sender_id, receiver_id, status, created_at')
    .eq('sender_id', userId)
    .eq('status', 'pending')

  if (error) return { data: null, error }

  const receiverIds = (rows ?? []).map((r) => r.receiver_id)
  if (!receiverIds.length) return { data: [] as FriendRequest[], error: null }

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', receiverIds)

  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  const data: FriendRequest[] = (rows ?? []).map((r) => ({
    ...r,
    status: r.status as FriendRequest['status'],
    receiver_profile: profileMap[r.receiver_id],
  }))

  return { data, error: null }
}

export async function countPendingRequests(userId: string): Promise<number> {
  const { count } = await supabase
    .from('friend_requests')
    .select('*', { count: 'exact', head: true })
    .eq('receiver_id', userId)
    .eq('status', 'pending')
  return count ?? 0
}

export async function sendFriendRequest(_senderId: string, receiverId: string) {
  const { data: rpcId, error: rpcError } = await supabase.rpc('send_friend_request', {
    p_receiver_id: receiverId,
  })

  if (!rpcError) return { data: rpcId, error: null }

  console.error('send_friend_request RPC hatası:', rpcError)

  const rpcMissing =
    rpcError.code === 'PGRST202' ||
    rpcError.message?.includes('Could not find the function')

  if (rpcMissing) {
    throw new Error(
      'Arkadaşlık isteği sunucu fonksiyonu bulunamadı. Supabase\'de 014_fix_friend_request_insert_rls.sql migration\'ını çalıştırın.'
    )
  }

  throw rpcError
}

export async function respondToFriendRequest(requestId: string, accept: boolean) {
  const { data, error } = await supabase.rpc('respond_friend_request', {
    p_request_id: requestId,
    p_accept: accept,
  })

  if (error) {
    console.error('respond_friend_request RPC hatası:', error)
    throw error
  }

  return data as
    | { accepted: true; sender_id: string; receiver_id: string }
    | { accepted: false }
}

export async function areFriends(userId: string, otherId: string): Promise<boolean> {
  const { data } = await supabase
    .from('friends')
    .select('id')
    .eq('user_id', userId)
    .eq('friend_id', otherId)
    .maybeSingle()
  return !!data
}

export function findMatchingLocalPlayers(
  localPlayers: { id: string; name: string }[],
  friendDisplayName: string | null | undefined
) {
  if (!friendDisplayName?.trim()) return []
  const normalized = friendDisplayName.trim().toLowerCase()
  return localPlayers.filter((p) => {
    const name = p.name.trim().toLowerCase()
    return name === normalized || name.includes(normalized) || normalized.includes(name)
  })
}

export async function createLinkedFriendPlayer(currentUserId: string, friendUserId: string) {
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url')
    .eq('id', friendUserId)
    .maybeSingle<Pick<Profile, 'display_name' | 'avatar_url'>>()
  if (!profile?.display_name) return

  const { data: existing } = await supabase
    .from('players')
    .select('id')
    .eq('user_id', currentUserId)
    .eq('linked_user_id', friendUserId)
    .maybeSingle()

  if (existing) return

  const { error } = await supabase.from('players').insert({
    user_id: currentUserId,
    name: profile.display_name,
    avatar_url: profile.avatar_url ?? null,
    linked_user_id: friendUserId,
  } as Partial<SavedPlayer>)
  if (error) throw error
}

export async function ensureSelfInPlayers() {
  const { data: { user } } = await getSessionUser()
  if (!user) return

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url')
    .eq('id', user.id)
    .maybeSingle<Pick<Profile, 'display_name' | 'avatar_url'>>()

  if (!profile?.display_name) return

  const { data: existing } = await supabase
    .from('players')
    .select('id')
    .eq('user_id', user.id)
    .eq('linked_user_id', user.id)
    .maybeSingle()

  if (existing) return

  await supabase.from('players').insert({
    user_id: user.id,
    name: profile.display_name,
    avatar_url: profile.avatar_url ?? null,
    linked_user_id: user.id,
  } as Partial<SavedPlayer>)
}

export async function searchPlayersForAutocomplete(userId: string, query: string) {
  if (!query.trim()) return []

  const { data: localPlayers } = await supabase
    .from('players')
    .select('id, name, avatar_url, linked_user_id')
    .eq('user_id', userId)
    .ilike('name', `%${query.trim()}%`)
    .order('name')

  const seen = new Set<string>()
  const uniquePlayers = (localPlayers ?? []).filter((p) => {
    if (p.linked_user_id) {
      if (seen.has(p.linked_user_id)) return false
      seen.add(p.linked_user_id)
    }
    return true
  })

  const q = query.trim().toLowerCase()
  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url')
    .eq('id', userId)
    .maybeSingle<Pick<Profile, 'display_name' | 'avatar_url'>>()

  const results: {
    id: string
    name: string
    avatar_url: string | null
    linked_user_id: string | null
    isSelf?: boolean
  }[] = uniquePlayers.map((p) => ({
    id: p.id,
    name: p.name,
    avatar_url: p.avatar_url,
    linked_user_id: p.linked_user_id,
    isSelf: p.linked_user_id === userId,
  }))

  const hasSelf = results.some((p) => p.linked_user_id === userId)
  if (!hasSelf && profile?.display_name?.toLowerCase().includes(q)) {
    const selfRow = localPlayers?.find((p) => p.linked_user_id === userId)
    results.unshift({
      id: selfRow?.id ?? '',
      name: profile.display_name,
      avatar_url: profile.avatar_url ?? null,
      linked_user_id: userId,
      isSelf: true,
    })
  }

  return results.filter((p) => p.id || p.isSelf)
}

export async function removeFriend(friendId: string) {
  const { error } = await supabase.rpc('remove_friend', {
    p_friend_id: friendId,
  })
  if (error) {
    console.error('remove_friend RPC hatası:', error)
    throw error
  }
}

export interface PendingMergeRequest {
  id: string
  sender_id: string
  receiver_id: string
  friendUserId: string
  friendProfile?: Pick<Profile, 'display_name' | 'avatar_url' | 'username'>
}

export async function checkPendingMergeRequest(userId: string): Promise<PendingMergeRequest | null> {
  const { data, error } = await supabase
    .from('friend_requests')
    .select('id, sender_id, receiver_id, merge_prompted')
    .eq('status', 'accepted')
    .eq('merge_prompted', false)
    .or(`sender_id.eq.${userId},receiver_id.eq.${userId}`)
    .limit(1)
    .maybeSingle<{ id: string; sender_id: string; receiver_id: string; merge_prompted: boolean }>()

  if (error || !data) return null

  const friendUserId = data.sender_id === userId ? data.receiver_id : data.sender_id

  const { data: existing } = await supabase
    .from('players')
    .select('id')
    .eq('user_id', userId)
    .eq('linked_user_id', friendUserId)
    .maybeSingle()

  if (existing) {
    await markMergePrompted(data.id)
    return null
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name, avatar_url, username')
    .eq('id', friendUserId)
    .maybeSingle<Pick<Profile, 'display_name' | 'avatar_url' | 'username'>>()

  return {
    id: data.id,
    sender_id: data.sender_id,
    receiver_id: data.receiver_id,
    friendUserId,
    friendProfile: profile ?? undefined,
  }
}

export async function markMergePrompted(requestId: string) {
  await supabase.from('friend_requests').update({ merge_prompted: true }).eq('id', requestId)
}

export async function countGamesForPlayerName(userId: string, playerName: string): Promise<number> {
  const { data: games } = await supabase
    .from('games')
    .select('id, players')
    .eq('user_id', userId)
    .eq('status', 'finished')

  return (games ?? []).filter((g) =>
    (g.players as string[]).some((p) => p.toLowerCase() === playerName.toLowerCase())
  ).length
}

// Üye sonradan katılsa veya oyuncu birleştirilse de ortak oyunlar gruba bağlanır
export async function syncGroupGames(groupId: string) {
  const { error } = await supabase.rpc('sync_group_games', { p_group_id: groupId })
  if (error) console.error('Grup oyunları bağlanamadı:', error)
}

export async function fetchGroupGamesWithRounds(groupId: string) {
  const links = await fetchAllPages<{ game_id: string }>((from, to) =>
    supabase.from('group_games').select('game_id').eq('group_id', groupId).order('game_id').range(from, to)
  )

  const games: Game[] = []
  for (let i = 0; i < links.length; i += ROUNDS_GAME_CHUNK) {
    const gameIds = links.slice(i, i + ROUNDS_GAME_CHUNK).map((l) => l.game_id)
    const { data, error } = await supabase
      .from('games')
      .select('*')
      .in('id', gameIds)
      .eq('status', 'finished')
    if (error) throw error
    games.push(...((data ?? []) as Game[]))
  }

  games.sort(
    (a, b) =>
      new Date(b.finished_at ?? b.created_at).getTime() -
      new Date(a.finished_at ?? a.created_at).getTime()
  )

  return { games, roundsByGame: groupRoundsByGame(await fetchRoundsOfGames(games)) }
}

const ROUNDS_GAME_CHUNK = 100

async function fetchRoundsOfGames(games: Game[]) {
  const rounds: Round[] = []
  for (let i = 0; i < games.length; i += ROUNDS_GAME_CHUNK) {
    const gameIds = games.slice(i, i + ROUNDS_GAME_CHUNK).map((g) => g.id)
    rounds.push(
      ...(await fetchAllPages<Round>((from, to) =>
        supabase
          .from('rounds')
          .select('*')
          .in('game_id', gameIds)
          .order('game_id')
          .order('round_number')
          .range(from, to)
      ))
    )
  }
  return rounds
}

// ownerIds yoksa RLS kendi, arkadaş ve ortak grup oyunlarını döndürür
async function fetchFinishedGames(ownerIds?: string[]) {
  const games = await fetchAllPages<Game>((from, to) => {
    let query = supabase.from('games').select('*').eq('status', 'finished')
    if (ownerIds) query = query.in('user_id', ownerIds)
    return query.order('created_at', { ascending: false }).order('id').range(from, to)
  })

  const rounds = await fetchRoundsOfGames(games)
  return { games, rounds, roundsByGame: groupRoundsByGame(rounds) }
}

async function fetchFinishedGamesByIds(gameIds: string[]) {
  const games: Game[] = []
  for (let i = 0; i < gameIds.length; i += ROUNDS_GAME_CHUNK) {
    const { data, error } = await supabase
      .from('games')
      .select('*')
      .in('id', gameIds.slice(i, i + ROUNDS_GAME_CHUNK))
      .eq('status', 'finished')
    if (error) throw error
    games.push(...((data ?? []) as Game[]))
  }
  return { games, rounds: await fetchRoundsOfGames(games) }
}

export function fetchVisibleFinishedGames() {
  return fetchFinishedGames()
}

export function fetchFinishedGamesOf(ownerId: string) {
  return fetchFinishedGames([ownerId])
}

export interface PlayerLinks {
  // Oyuncu listesinde beni bağlamış kişiler: onların kayıtlarındaki adım benim
  linkedOwnerIds: Set<string>
  // Benim listemde bağladığım arkadaşlar
  myLinkedFriendIds: Set<string>
  // Canlı masada koltuk alanlar: kişi başına oturduğu oyunlar
  seatedGameIds: Map<string, Set<string>>
}

export const NO_PLAYER_LINKS: PlayerLinks = {
  linkedOwnerIds: new Set(),
  myLinkedFriendIds: new Set(),
  seatedGameIds: new Map(),
}

export async function fetchPlayerLinks(userId: string): Promise<PlayerLinks> {
  const [{ data, error }, { data: seats, error: seatsError }] = await Promise.all([
    supabase
      .from('players')
      .select('user_id, linked_user_id')
      .or(`user_id.eq.${userId},linked_user_id.eq.${userId}`)
      .not('linked_user_id', 'is', null),
    supabase
      .from('game_participants')
      .select('user_id, game_id')
      .not('player_name', 'is', null),
  ])

  if (error) console.error('Oyuncu bağlantıları yüklenemedi:', error)
  if (seatsError) console.error('Masa kayıtları yüklenemedi:', seatsError)

  const seatedGameIds = new Map<string, Set<string>>()
  for (const seat of (seats ?? []) as { user_id: string; game_id: string }[]) {
    if (!seatedGameIds.has(seat.user_id)) seatedGameIds.set(seat.user_id, new Set())
    seatedGameIds.get(seat.user_id)!.add(seat.game_id)
  }

  const rows = (data ?? []) as { user_id: string; linked_user_id: string }[]
  return {
    seatedGameIds,
    linkedOwnerIds: new Set(
      rows.filter((r) => r.linked_user_id === userId && r.user_id !== userId).map((r) => r.user_id)
    ),
    myLinkedFriendIds: new Set(
      rows.filter((r) => r.user_id === userId && r.linked_user_id !== userId).map((r) => r.linked_user_id)
    ),
  }
}

// Kişisel istatistik: kendi kayıtları ve kendisini bağlayan arkadaşların kayıtlarında oynadığı oyunlar
export async function fetchMyStatsGames(userId: string, playerName: string) {
  const { linkedOwnerIds, seatedGameIds } = await fetchPlayerLinks(userId)
  const owned = await fetchFinishedGames([userId, ...linkedOwnerIds])

  // Masaya katıldığı oyunlar başkasının kaydında olabilir
  const ownedIds = new Set(owned.games.map((g) => g.id))
  const seatIds = [...(seatedGameIds.get(userId) ?? [])].filter((id) => !ownedIds.has(id))
  const seated = await fetchFinishedGamesByIds(seatIds)

  const games = [...owned.games, ...seated.games]
  const rounds = [...owned.rounds, ...seated.rounds]

  const linkedGameIds = new Set(
    filterGamesWithPlayer(
      games.filter((g) => g.user_id !== userId),
      playerName
    ).map((g) => g.id)
  )
  const myGames = games.filter((g) => g.user_id === userId || linkedGameIds.has(g.id))
  const myGameIds = new Set(myGames.map((g) => g.id))
  const myRounds = rounds.filter((r) => myGameIds.has(r.game_id))

  return { games: myGames, rounds: myRounds, roundsByGame: groupRoundsByGame(myRounds) }
}

// ── Merge requests ────────────────────────────────────────────────────────

export async function fetchPendingMergeApprovals(userId: string): Promise<MergeRequest[]> {
  const { data, error } = await supabase
    .from('merge_requests')
    .select('id, requester_id, target_id, local_player_id, local_player_name, status, created_at')
    .eq('target_id', userId)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  if (error) console.error('Birleştirme onayları yüklenemedi:', error)

  const rows = (data ?? []) as MergeRequest[]
  if (!rows.length) return []

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url')
    .in('id', rows.map((r) => r.requester_id))
  const profileMap = Object.fromEntries((profiles ?? []).map((p) => [p.id, p]))

  return rows.map((r) => ({ ...r, requester_profile: profileMap[r.requester_id] }))
}

export async function countPendingMergeApprovals(userId: string): Promise<number> {
  const { count } = await supabase
    .from('merge_requests')
    .select('*', { count: 'exact', head: true })
    .eq('target_id', userId)
    .eq('status', 'pending')
  return count ?? 0
}

export async function fetchMergeRequest(requestId: string) {
  return supabase
    .from('merge_requests')
    .select('id, requester_id, target_id, local_player_id, local_player_name, status, created_at')
    .eq('id', requestId)
    .maybeSingle<MergeRequest>()
}

export async function fetchMyMergeRequestTo(userId: string, targetId: string) {
  const { data } = await supabase
    .from('merge_requests')
    .select('id, requester_id, target_id, local_player_id, local_player_name, status, created_at')
    .eq('requester_id', userId)
    .eq('target_id', targetId)
    .maybeSingle<MergeRequest>()
  return data
}

export async function countLocalPlayers(userId: string): Promise<number> {
  const { count } = await supabase
    .from('players')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('linked_user_id', null)
  return count ?? 0
}

export async function requestPlayerMerge(localPlayerId: string, targetId: string) {
  const { error } = await supabase.rpc('request_player_merge', {
    p_local_player_id: localPlayerId,
    p_target_id: targetId,
  })
  if (error) throw error
}

export async function respondPlayerMerge(requestId: string, accept: boolean) {
  const { data, error } = await supabase.rpc('respond_player_merge', {
    p_request_id: requestId,
    p_accept: accept,
  })
  if (error) throw error
  return data as { accepted: boolean; merged_games?: number; skipped_games?: number }
}

export async function removeGroupMember(memberId: string) {
  const { error } = await supabase.from('group_members').delete().eq('id', memberId)
  if (error) throw error
}

// ── Group member suggestions for new-game ────────────────────────────────

export interface PlayerSuggestion {
  id?: string
  name: string
  avatarUrl?: string | null
  isGroupMember?: boolean
  groupName?: string
  isFriend?: boolean
  linkedUserId?: string
  isSelf?: boolean
}

export async function fetchPlayerSuggestionsWithSocial(
  userId: string,
  query: string
): Promise<PlayerSuggestion[]> {
  if (!query.trim()) return []

  const players = await searchPlayersForAutocomplete(userId, query)

  const groupsRes = await fetchMyGroups(userId)
  const groupMemberMap: Record<string, string> = {}
  const groupMembers: Record<string, { avatarUrl: string | null; userId: string }> = {}
  for (const group of (groupsRes.data ?? [])) {
    const { data: members } = await fetchGroupMembers(group.id)
    for (const m of members ?? []) {
      const name = m.profiles?.display_name
      if (name) {
        groupMemberMap[name] = group.name
        groupMembers[name] = { avatarUrl: m.profiles?.avatar_url ?? null, userId: m.user_id }
      }
    }
  }

  const suggestions: PlayerSuggestion[] = players.map((p) => ({
    id: p.id,
    name: p.name,
    avatarUrl: p.avatar_url,
    linkedUserId: p.linked_user_id ?? undefined,
    isFriend: !!p.linked_user_id && p.linked_user_id !== userId,
    isSelf: p.isSelf,
    isGroupMember: !!groupMemberMap[p.name],
    groupName: groupMemberMap[p.name],
  }))

  // Oyuncu listesinde olmayan grup üyeleri de seçilebilsin: oyunun gruba
  // bağlanması, oyuncu adlarının üyelerin görünen adıyla eşleşmesine bağlı.
  const q = query.trim().toLowerCase()
  const knownNames = new Set(players.map((p) => p.name.toLowerCase()))
  for (const [name, groupName] of Object.entries(groupMemberMap)) {
    if (name.toLowerCase().includes(q) && !knownNames.has(name.toLowerCase())) {
      suggestions.push({
        name,
        avatarUrl: groupMembers[name].avatarUrl,
        linkedUserId: groupMembers[name].userId,
        isGroupMember: true,
        groupName,
      })
    }
  }

  return suggestions
}
