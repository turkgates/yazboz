import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { AvatarPicker } from '@/components/AvatarPicker'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { createPlayer, updatePlayer, uploadAvatar, getSessionUser } from '@/lib/supabase'
import { dispatchPlayersRefresh } from '@/lib/friendUtils'
import type { SavedPlayer } from '@/types'

interface PlayerFormModalProps {
  player?: Pick<SavedPlayer, 'id' | 'name' | 'avatar_url'> | null
  initialName?: string
  onClose: () => void
  onSaved?: (player: SavedPlayer) => void
  onDelete?: () => void
}

export function PlayerFormModal({ player, initialName = '', onClose, onSaved, onDelete }: PlayerFormModalProps) {
  const [name, setName] = useState(player?.name ?? initialName)
  const [avatarUrl, setAvatarUrl] = useState<string | null>(player?.avatar_url ?? null)
  const [photo, setPhoto] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      const { data: { user } } = await getSessionUser()
      if (!user) throw new Error('Oturum bulunamadı')

      const fields = {
        name: name.trim(),
        avatar_url: photo ? await uploadAvatar(photo, user.id) : avatarUrl,
      }
      const { data, error: saveError } = player
        ? await updatePlayer(player.id, fields)
        : await createPlayer({ id: uuidv4(), user_id: user.id, ...fields })
      if (saveError) throw saveError

      dispatchPlayersRefresh()
      onSaved?.(data)
      onClose()
    } catch (err: unknown) {
      console.error('Player save error:', err)
      setError(navigator.onLine ? 'Kaydedilemedi, tekrar dene' : 'Kaydetmek için internet gerekiyor')
      setSaving(false)
    }
  }

  return (
    <Sheet
      title={player ? 'Oyuncuyu düzenle' : 'Yeni oyuncu'}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {error && <p className="text-danger text-sm text-center mb-2">{error}</p>}
          <SaveButton saving={saving} missing={name.trim() ? null : 'İsim yaz'} onClick={() => void handleSave()} />
        </>
      }
    >
      <div className="flex items-center gap-4">
        <PlayerAvatar name={name} avatarUrl={avatarUrl} size={88} />
        <input
          type="text"
          aria-label="Oyuncu adı"
          placeholder="Oyuncu adı"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={20}
          className="flex-1 min-w-0 h-14 bg-page rounded-2xl px-4 text-white text-lg placeholder:text-muted outline-none focus:ring-2 focus:ring-tile"
        />
      </div>
      <AvatarPicker
        name={name}
        value={avatarUrl}
        onPick={(url) => {
          setPhoto(null)
          setAvatarUrl(url)
        }}
        onPhoto={(file) => {
          setPhoto(file)
          setAvatarUrl(URL.createObjectURL(file))
        }}
      />
      {onDelete && (
        <button
          type="button"
          onClick={onDelete}
          disabled={saving}
          className="h-12 text-danger font-medium flex items-center justify-center gap-2"
        >
          <Trash2 size={18} />
          Oyuncuyu sil
        </button>
      )}
    </Sheet>
  )
}
