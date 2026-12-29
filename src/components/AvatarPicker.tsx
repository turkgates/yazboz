import { useRef } from 'react'
import { Camera, Check } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Sheet } from '@/components/ui/Sheet'
import { AVATAR_URLS } from '@/lib/avatars'

interface AvatarPickerProps {
  name: string
  value: string | null
  // Görselsiz seçeneği gösterilsin mi
  withNone?: boolean
  // null: görsel yok, kişi simgesi
  onPick: (url: string | null) => void
  onPhoto: (file: File) => void
}

export function AvatarPicker({ name, value, withNone = true, onPick, onPhoto }: AvatarPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onPhoto(file)
          e.target.value = ''
        }}
      />
      <div className="grid grid-cols-5 gap-x-2 gap-y-3 justify-items-center">
        <button
          type="button"
          aria-label="Fotoğraf seç"
          onClick={() => fileRef.current?.click()}
          className="w-14 h-14 rounded-full bg-accent text-white flex items-center justify-center"
        >
          <Camera size={24} />
        </button>
        {(withNone ? [null, ...AVATAR_URLS] : AVATAR_URLS).map((url) => {
          const selected = value === url
          return (
            <button
              key={url ?? 'none'}
              type="button"
              aria-label={url ? `Görünüm ${AVATAR_URLS.indexOf(url) + 1}` : 'Görselsiz'}
              aria-pressed={selected}
              onClick={() => onPick(url)}
              className="relative rounded-full"
            >
              <PlayerAvatar
                name={name}
                avatarUrl={url}
                size={56}
                className={selected ? 'ring-3 ring-tile ring-offset-2 ring-offset-surface' : ''}
              />
              {selected && (
                <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-tile text-tile-ink flex items-center justify-center">
                  <Check size={15} strokeWidth={3} />
                </span>
              )}
            </button>
          )
        })}
      </div>
    </>
  )
}

export function AvatarSheet({ onClose, ...picker }: AvatarPickerProps & { onClose: () => void }) {
  return (
    <Sheet title="Görünümünü seç" onClose={onClose}>
      <AvatarPicker {...picker} />
    </Sheet>
  )
}
