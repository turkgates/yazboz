import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { Pencil } from 'lucide-react'
import { AvatarPicker } from '@/components/AvatarPicker'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Sheet } from '@/components/ui/Sheet'
import { saveFriendAvatar } from '@/lib/friendAvatars'
import { uploadAvatar } from '@/lib/supabase'
import { useFriendAvatarsStore } from '@/stores/friendAvatarsStore'
import { showToast } from '@/stores/toastStore'

interface FriendPortraitProps {
  userId: string
  friendId: string
  name: string
  // Arkadaşın kendi profilindeki görsel
  avatarUrl: string | null | undefined
  size: number
  className?: string
}

// Arkadaşın yüzü. Dokununca bana özel bir görsel seçilir, onun profili değişmez.
export function FriendPortrait({ userId, friendId, name, avatarUrl, size, className }: FriendPortraitProps) {
  const [open, setOpen] = useState(false)
  const chosen = useFriendAvatarsStore((s) => s.avatars[friendId]) ?? null

  const save = async (shown: string | null, getUrl: () => Promise<string | null>) => {
    setOpen(false)
    try {
      await saveFriendAvatar(userId, friendId, shown, getUrl)
    } catch (error) {
      console.error('Arkadaş görseli kaydedilemedi:', error)
      showToast(
        navigator.onLine ? 'Resim kaydedilemedi, tekrar dene' : 'Resmi değiştirmek için internet gerekiyor',
        'error'
      )
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={`${name} için resim seç`}
        onClick={() => setOpen(true)}
        className="relative rounded-full"
      >
        <PlayerAvatar name={name} userId={friendId} avatarUrl={avatarUrl} size={size} className={className} />
        <span
          className={`absolute bottom-0 right-0 rounded-full bg-tile text-tile-ink flex items-center justify-center ${
            size > 100 ? 'w-11 h-11 ring-4 ring-page' : 'w-8 h-8 -mr-1.5 -mb-1 ring-3 ring-surface'
          }`}
        >
          <Pencil size={size > 100 ? 18 : 14} />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <Sheet title={`${name} için resim seç`} onClose={() => setOpen(false)}>
            <div className="flex items-center gap-4">
              <PlayerAvatar name={name} userId={friendId} avatarUrl={avatarUrl} size={88} />
              <div className="flex-1 min-w-0">
                <p className="text-soft">Yalnızca sende değişir. {name} kendi resmini görmeye devam eder.</p>
                {chosen && (
                  <button
                    type="button"
                    onClick={() => void save(null, async () => null)}
                    className="h-11 mt-1 text-accent-bright font-semibold"
                  >
                    Kendi resmine dön
                  </button>
                )}
              </div>
            </div>
            <AvatarPicker
              name={name}
              value={chosen}
              withNone={false}
              onPick={(url) => void save(url, async () => url)}
              onPhoto={(file) => void save(URL.createObjectURL(file), () => uploadAvatar(file, userId))}
            />
          </Sheet>
        )}
      </AnimatePresence>
    </>
  )
}
