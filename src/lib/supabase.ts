import { createClient, type User } from '@supabase/supabase-js'
import type { Game, Round, Profile, SavedPlayer } from '@/types'
import { shrinkPhoto } from '@/lib/avatars'
import { useFriendAvatarsStore } from '@/stores/friendAvatarsStore'
import { usePlayersStore } from '@/stores/playersStore'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error('VITE_SUPABASE_URL ve VITE_SUPABASE_ANON_KEY .env.local dosyasında tanımlı olmalı')
}

// Supabase istemcisi URL'deki oturum bilgisini işleyip hash'i temizler;
// şifre kurtarma bağlantısını tanıyabilmek için önce saklanır.
export const initialAuthHash = window.location.hash

export const supabase = createClient(supabaseUrl, supabaseKey)

const AUTH_STORAGE_KEY = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`
const SESSION_CHECK_TIMEOUT_MS = 2000

export function readStoredUser(): User | null {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY)
    return raw ? (JSON.parse(raw).user ?? null) : null
  } catch {
    return null
  }
}

// İnternet yokken süresi dolmuş oturum yenilenemez ve getSession yarım dakikaya kadar bekler.
// Oturum telefonda duruyorsa kişi oyununa devam edebilmeli; yetkiyi zaten sunucu denetler.
export async function getSessionUser(): Promise<{ data: { user: User | null } }> {
  const stored = readStoredUser()
  if (!navigator.onLine) return { data: { user: stored } }

  const session = await Promise.race([
    supabase.auth.getSession().then(({ data }) => data.session),
    new Promise<undefined>((resolve) => setTimeout(resolve, SESSION_CHECK_TIMEOUT_MS)),
  ])
  return { data: { user: session?.user ?? stored } }
}

export async function getLocalSession() {
  const { data: { user } } = await getSessionUser()
  return user ? { user } : null
}

export async function getCurrentUser() {
  const { data: { user } } = await getSessionUser()
  return user
}

export async function signIn(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

export async function signUp(email: string, password: string) {
  return supabase.auth.signUp({ email, password })
}

export async function signOut() {
  const result = await supabase.auth.signOut()
  // Önbellekteki yanıtlar başka hesaba açılmasın
  if ('caches' in window) await caches.delete('supabase-cache').catch(() => false)
  usePlayersStore.getState().setPlayers([])
  useFriendAvatarsStore.getState().setAvatars({})
  return result
}

export async function resetPassword(email: string) {
  return supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
}

export async function updatePassword(password: string) {
  return supabase.auth.updateUser({ password })
}

export async function fetchActiveGames(userId: string) {
  return supabase
    .from('games')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .returns<Game[]>()
}

export async function fetchFinishedGames(userId: string) {
  return supabase
    .from('games')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'finished')
    .order('finished_at', { ascending: false })
    .limit(20)
    .returns<Game[]>()
}

export async function fetchGamesPaginated(
  userId: string,
  status: 'active' | 'finished',
  offset: number,
  pageSize: number,
  gameFilter?: 'all' | 'cezali' | 'sayili'
) {
  const orderCol = status === 'finished' ? 'finished_at' : 'created_at'
  let query = supabase
    .from('games')
    .select('*')
    .eq('user_id', userId)
    .eq('status', status)

  if (gameFilter === 'cezali') {
    query = query.in('game_type', ['cezali_okey', 'cezali_esli'])
  } else if (gameFilter === 'sayili') {
    query = query.eq('game_type', 'sayili_okey')
  }

  return query
    .order(orderCol, { ascending: false })
    .range(offset, offset + pageSize - 1)
    .returns<Game[]>()
}

export async function fetchGameWithRounds(gameId: string) {
  const [gameResult, roundsResult] = await Promise.all([
    supabase.from('games').select('*').eq('id', gameId).single<Game>(),
    supabase.from('rounds').select('*').eq('game_id', gameId).order('round_number').returns<Round[]>(),
  ])
  return {
    game: gameResult.data,
    rounds: roundsResult.data ?? [],
    error: gameResult.error || roundsResult.error,
  }
}

// El numarası istemcide hesaplanır: başka cihazdan el girildiyse yerel liste eskimiş olur
export const DUPLICATE_ROUND_MESSAGE =
  'Bu el numarası başka bir kayıtla çakıştı. Tablo yenilendi, kontrol edip devam edebilirsin.'

export function isDuplicateRoundError(error: { code?: string } | null) {
  return error?.code === '23505'
}

export async function fetchProfile(userId: string) {
  return supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .single<Profile>()
}

export async function updateProfile(
  userId: string,
  updates: Partial<Pick<Profile, 'username' | 'display_name' | 'avatar_url' | 'bio' | 'winners_count'>>
) {
  return supabase
    .from('profiles')
    .update(updates as Record<string, unknown>)
    .eq('id', userId)
    .select()
    .single<Profile>()
}

export async function fetchPlayers(userId: string) {
  return supabase
    .from('players')
    .select('*')
    .eq('user_id', userId)
    .order('name')
    .returns<SavedPlayer[]>()
}

export async function searchPlayersByName(userId: string, query: string, limit = 5) {
  if (!query.trim()) return { data: [] as SavedPlayer[], error: null }
  return supabase
    .from('players')
    .select('id, name, avatar_url')
    .eq('user_id', userId)
    .ilike('name', `${query}%`)
    .limit(limit)
    .returns<Pick<SavedPlayer, 'id' | 'name' | 'avatar_url'>[]>()
}

export async function createPlayer(player: Omit<SavedPlayer, 'created_at'>) {
  return supabase
    .from('players')
    .insert(player as Record<string, unknown>)
    .select()
    .single<SavedPlayer>()
}

export async function updatePlayer(playerId: string, updates: Partial<Pick<SavedPlayer, 'name' | 'avatar_url'>>) {
  return supabase
    .from('players')
    .update(updates as Record<string, unknown>)
    .eq('id', playerId)
    .select()
    .single<SavedPlayer>()
}

export async function deletePlayer(playerId: string) {
  return supabase.from('players').delete().eq('id', playerId)
}

export async function uploadAvatar(original: File, userId: string): Promise<string> {
  const file = await shrinkPhoto(original)
  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const filePath = `${userId}/${Date.now()}.${ext}`

  const { data: buckets } = await supabase.storage.listBuckets()
  const avatarBucket = buckets?.find((b) => b.name === 'avatars')

  if (!avatarBucket) {
    await supabase.storage.createBucket('avatars', { public: true })
  }

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true })

  if (uploadError) throw uploadError

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath)
  return data.publicUrl
}

export async function fetchPlayerIdByName(userId: string, playerName: string) {
  return supabase
    .from('players')
    .select('id')
    .eq('user_id', userId)
    .eq('name', playerName)
    .maybeSingle<{ id: string }>()
}

export async function fetchPlayerById(playerId: string) {
  return supabase
    .from('players')
    .select('*')
    .eq('id', playerId)
    .single<SavedPlayer>()
}

const FETCH_PAGE_SIZE = 1000

// Supabase tek sorguda en fazla 1000 satır döndürür ve fazlasını sessizce keser
export async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[]> {
  const rows: T[] = []
  for (let from = 0; ; from += FETCH_PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + FETCH_PAGE_SIZE - 1)
    if (error) throw error
    rows.push(...(data ?? []))
    if ((data ?? []).length < FETCH_PAGE_SIZE) return rows
  }
}
