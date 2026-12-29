import { useEffect, useState } from 'react'
import { useRouter } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { flushQueue } from '@/lib/gameSync'
import {
  fetchLiveParticipants,
  openLiveTable,
  removeLiveParticipant,
  type LiveParticipant,
} from '@/lib/liveTable'
import { Sheet } from '@/components/ui/Sheet'
import { ShareCodeBlock } from '@/components/ShareCodeBlock'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import type { Game } from '@/types'

const PARTICIPANT_POLL_MS = 5000

export function LiveTableSheet({ game, onClose }: { game: Game; onClose: () => void }) {
  const router = useRouter()
  const [code, setCode] = useState<string | null>(null)
  const [participants, setParticipants] = useState<LiveParticipant[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!navigator.onLine) {
      setError('Canlı masa için internet gerekiyor. Eller yine de kaydedilmeye devam eder.')
      return
    }

    let active = true
    const refresh = async () => {
      const people = await fetchLiveParticipants(game.id)
      if (active) setParticipants(people)
    }

    const open = async () => {
      try {
        // Oyun henüz sunucuya gitmediyse önce o gönderilmeli
        await flushQueue()
        const liveCode = await openLiveTable(game.id)
        if (active) setCode(liveCode)
        await refresh()
      } catch (err: unknown) {
        if (!active) return
        const message = err instanceof Error ? err.message : ''
        setError(
          /fetch|network|load failed|abort/i.test(message)
            ? 'Canlı masa için internet gerekiyor. Eller yine de kaydedilmeye devam eder.'
            : message || 'Masa açılamadı'
        )
      }
    }
    open()

    const poll = setInterval(refresh, PARTICIPANT_POLL_MS)
    return () => {
      active = false
      clearInterval(poll)
    }
  }, [game.id])

  const handleRemove = async (participant: LiveParticipant) => {
    try {
      await removeLiveParticipant(participant.id)
      setParticipants((prev) => prev.filter((p) => p.id !== participant.id))
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Çıkarılamadı')
    }
  }

  const link = code
    ? window.location.origin + router.buildLocation({ to: '/join-table', search: { code } }).href
    : ''

  return (
    <Sheet title="Canlı masa" onClose={onClose}>
      {error && <p className="text-gold text-center py-2">{error}</p>}

      {!code && !error && (
        <div className="flex justify-center py-8">
          <div className="w-8 h-8 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {code && (
        <ShareCodeBlock
          code={code}
          link={link}
          note="Masadakiler QR'ı okutup skoru kendi telefonundan anlık izler."
          shareTitle="Canlı masa"
          shareText={`Okeyif'te masaya katıl, skoru canlı izle. Masa kodu: ${code}`}
        />
      )}

      {code && (
        <section>
          <p className="text-white text-lg font-semibold mb-3">Masadakiler</p>
          {participants.length === 0 ? (
            <p className="text-soft">Henüz kimse katılmadı.</p>
          ) : (
            <div className="flex flex-col gap-4">
              {participants.map((participant) => {
                const name = participant.profile?.display_name ?? 'İsimsiz'
                return (
                  <div
                    key={participant.id}
                    className="flex items-center gap-4"
                  >
                    <PlayerAvatar
                      name={name}
                      userId={participant.user_id}
                      avatarUrl={participant.profile?.avatar_url}
                      size={56}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-medium truncate">{name}</p>
                      <p className="text-muted text-sm truncate">
                        {participant.player_name ? `${participant.player_name} yerinde` : 'İzliyor'}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label={`${name} masadan çıkar`}
                      onClick={() => handleRemove(participant)}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-soft shrink-0"
                    >
                      <X size={20} />
                    </button>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}
    </Sheet>
  )
}
