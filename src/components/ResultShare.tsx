import { useEffect, useState, type ReactNode } from 'react'
import { Share2 } from 'lucide-react'
import { Segmented } from '@/components/ui/Segmented'
import { getGameRanking } from '@/lib/gameTypes'
import { getGroupGameWinners } from '@/lib/groupStatsUtils'
import { createResultImage } from '@/lib/resultImage'
import { shareImage } from '@/lib/shareUtils'
import { showToast } from '@/stores/toastStore'
import type { Game, Round } from '@/types'

interface ResultShareProps {
  game: Game
  rounds: Round[]
  avatarOf: (name: string) => string | null
  children?: ReactNode
}

// Ekranda görünen kart, arkadaşlara giden görselin ta kendisidir
export function ResultShare({ game, rounds, avatarOf, children }: ResultShareProps) {
  const [withRounds, setWithRounds] = useState(false)
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  const winners = getGroupGameWinners(game, rounds)
  const ranking = getGameRanking(game, rounds)
  const headline =
    winners.length === 0
      ? 'Oyun bitti'
      : winners.length === ranking.length
        ? 'Oyun berabere bitti'
        : `${winners.join(' ve ')} kazandı`
  const description = `${headline}. ${ranking.map((r) => `${r.name} ${r.total}`).join(', ')}`
  const photoKey = game.players.map((p) => avatarOf(p) ?? '').join('|')

  useEffect(() => {
    let active = true
    let url: string | null = null
    setFailed(false)
    createResultImage({ game, rounds, withRounds, avatarOf })
      .catch((error: unknown) => {
        console.error('Sonuç görseli çizilemedi:', error)
        return null
      })
      .then((blob) => {
        if (!active) return
        if (!blob) {
          setFailed(true)
          return
        }
        url = URL.createObjectURL(blob)
        setImage({ blob, url })
      })
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
    // avatarOf her çizimde yenilenir, asıl değişen fotoğraf adresleridir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, rounds, withRounds, photoKey])

  const handleShare = async () => {
    if (!image) return
    const outcome = await shareImage(image.blob, headline)
    if (outcome === 'downloaded') showToast('Görsel indirildi')
    if (outcome === 'failed') showToast('Paylaşılamadı, tekrar dene', 'error')
  }

  return (
    <div className="space-y-4">
      {failed ? (
        <div className="rounded-3xl bg-raised p-6 text-center">
          <p className="text-white text-lg font-semibold">{headline}</p>
          <p className="text-soft text-sm mt-2">Paylaşım görseli hazırlanamadı.</p>
        </div>
      ) : image ? (
        <img src={image.url} alt={description} className="w-full rounded-3xl ring-1 ring-line" />
      ) : (
        <div className="aspect-4/5 rounded-3xl bg-raised animate-pulse" aria-label="Sonuç hazırlanıyor" />
      )}

      {rounds.length > 0 && (
        <Segmented
          options={[
            { value: 'summary', label: 'Özet' },
            { value: 'rounds', label: 'Bütün eller' },
          ]}
          value={withRounds ? 'rounds' : 'summary'}
          onChange={(value) => setWithRounds(value === 'rounds')}
        />
      )}

      <button
        type="button"
        onClick={() => void handleShare()}
        disabled={!image || failed}
        className="w-full h-14 rounded-2xl bg-accent active:bg-accent-hover disabled:opacity-60 text-white text-lg font-semibold flex items-center justify-center gap-2"
      >
        <Share2 size={20} />
        Paylaş
      </button>
      {children}
    </div>
  )
}
