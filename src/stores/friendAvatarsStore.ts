import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface FriendAvatarsStore {
  // Arkadaşın kullanıcı kimliği → benim seçtiğim görsel
  avatars: Record<string, string>
  setAvatars: (avatars: Record<string, string>) => void
  setAvatar: (friendId: string, url: string | null) => void
}

// Seçimler telefonda da durur: internetsizken de aynı yüzler görünür
export const useFriendAvatarsStore = create<FriendAvatarsStore>()(
  persist(
    (set) => ({
      avatars: {},
      setAvatars: (avatars) => set({ avatars }),
      setAvatar: (friendId, url) =>
        set(({ avatars }) => {
          const next = { ...avatars }
          if (url) next[friendId] = url
          else delete next[friendId]
          return { avatars: next }
        }),
    }),
    { name: 'yazboz-friend-avatars' }
  )
)
