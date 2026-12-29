import { supabase } from '@/lib/supabase'
import { useFriendAvatarsStore } from '@/stores/friendAvatarsStore'

export async function refreshFriendAvatars(userId: string) {
  if (!navigator.onLine) return
  const before = useFriendAvatarsStore.getState().avatars
  const { data, error } = await supabase
    .from('friend_avatars')
    .select('friend_id, avatar_url')
    .eq('user_id', userId)
    .returns<{ friend_id: string; avatar_url: string }[]>()
  if (error) throw error
  // Yanıt beklerken yeni bir görsel seçildiyse eski liste onu geri almasın
  if (useFriendAvatarsStore.getState().avatars !== before) return
  useFriendAvatarsStore.getState().setAvatars(Object.fromEntries(data.map((row) => [row.friend_id, row.avatar_url])))
}

// Yalnızca bende görünür, arkadaşın profiline dokunmaz. null: kendi görseline döner.
// Seçim hemen görünür, kaydedilemezse eskisine döner.
export async function saveFriendAvatar(
  userId: string,
  friendId: string,
  shown: string | null,
  getUrl: () => Promise<string | null>
) {
  const { avatars, setAvatar } = useFriendAvatarsStore.getState()
  const previous = avatars[friendId] ?? null
  setAvatar(friendId, shown)
  try {
    const url = await getUrl()
    const { error } = url
      ? await supabase
          .from('friend_avatars')
          .upsert(
            { user_id: userId, friend_id: friendId, avatar_url: url, updated_at: new Date().toISOString() },
            { onConflict: 'user_id,friend_id' }
          )
      : await supabase.from('friend_avatars').delete().eq('user_id', userId).eq('friend_id', friendId)
    if (error) throw error
    setAvatar(friendId, url)
  } catch (error) {
    setAvatar(friendId, previous)
    throw error
  }
}
