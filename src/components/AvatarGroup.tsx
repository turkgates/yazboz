import { PlayerAvatar } from '@/components/PlayerAvatar'

export interface Face {
  name: string
  avatarUrl?: string | null
  userId?: string
  tone?: number
}

// Yan yana, birbirine binen yüzler. ring, arkadaki zeminin rengidir
export function AvatarStack({ faces, size, ring = 'ring-surface' }: { faces: Face[]; size: number; ring?: string }) {
  return (
    <span className="flex shrink-0">
      {faces.map((face, i) => (
        <span key={face.name} style={{ marginLeft: i > 0 ? -Math.round(size * 0.28) : 0 }}>
          <PlayerAvatar {...face} size={size} className={faces.length > 1 ? `ring-3 ${ring}` : ''} />
        </span>
      ))}
    </span>
  )
}

// Liste satırlarında masadakilerin tamamı tek karede
export function AvatarCluster({ faces, size = 48 }: { faces: Face[]; size?: number }) {
  const small = faces.length === 1 ? size : faces.length === 2 ? Math.round(size * 0.64) : (size - 2) / 2
  return (
    <span
      style={{ width: size, height: size }}
      className={`shrink-0 flex flex-wrap gap-0.5 ${
        faces.length === 2 ? 'justify-between content-between' : 'justify-center content-center'
      }`}
    >
      {faces.slice(0, 4).map((face, i) => (
        <PlayerAvatar
          key={face.name}
          {...face}
          size={small}
          className={faces.length === 2 && i === 1 ? 'ml-auto ring-2 ring-surface' : ''}
        />
      ))}
    </span>
  )
}
