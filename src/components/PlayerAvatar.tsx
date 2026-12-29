import { useState } from 'react'
import { AVATAR_TONES, PERSON_ICON } from '@/lib/avatars'
import { useFriendAvatarsStore } from '@/stores/friendAvatarsStore'

interface PlayerAvatarProps {
  name: string
  avatarUrl?: string | null
  // Verilirse, bu kişi için kendi seçtiğim görsel profil görselinin önüne geçer
  userId?: string
  size?: number
  // Aynı oyundaki oyuncular birbirinden ayrılsın diye sıra numarası verilir
  tone?: number
  onClick?: () => void
  className?: string
}

function toneFromName(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) % 997
  return hash
}

export function PlayerAvatar({ name, avatarUrl, userId, size = 40, tone, onClick, className = '' }: PlayerAvatarProps) {
  // Silinmiş ya da internetsizken açılmayan fotoğrafın yerine kişi simgesi durur
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)
  const chosen = useFriendAvatarsStore((s) => (userId ? s.avatars[userId] : undefined))
  const url = chosen ?? avatarUrl
  const image = url && url !== brokenUrl ? url : null

  const picture = image ? (
    <img
      src={image}
      alt=""
      draggable={false}
      className="w-full h-full object-cover"
      onError={() => setBrokenUrl(image)}
    />
  ) : (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden>
      <g fill={PERSON_ICON.color} opacity={PERSON_ICON.opacity}>
        <circle cx={PERSON_ICON.head.x} cy={PERSON_ICON.head.y} r={PERSON_ICON.head.r} />
        <path d={PERSON_ICON.body} />
      </g>
    </svg>
  )

  const style = {
    width: size,
    height: size,
    backgroundColor: image ? undefined : AVATAR_TONES[(tone ?? toneFromName(name)) % AVATAR_TONES.length],
  }
  const shape = `block rounded-full overflow-hidden shrink-0 ${className}`

  return onClick ? (
    <button type="button" aria-label={name} onClick={onClick} style={style} className={shape}>
      {picture}
    </button>
  ) : (
    <span style={style} className={shape}>
      {picture}
    </span>
  )
}
