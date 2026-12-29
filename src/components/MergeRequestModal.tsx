import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { supabase, getSessionUser } from '@/lib/supabase'
import {
  checkPendingMergeRequest,
  getSupabaseErrorMessage,
  markMergePrompted,
  requestPlayerMerge,
  type PendingMergeRequest,
} from '@/lib/socialSupabase'
import { dispatchPlayersRefresh, skipMerge } from '@/lib/friendUtils'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Sheet } from '@/components/ui/Sheet'

export interface MergeRequestModalProps {
  friendUserId: string
  friendName: string
  friendAvatarUrl: string | null
  friendRequestId?: string
  onComplete: () => void
  onSkip: () => void
  onCancel?: () => void
}

interface LocalPlayerOption {
  id: string
  name: string
  avatar_url: string | null
  isSuggested: boolean
}

export function MergeRequestModal({
  friendUserId,
  friendName,
  friendAvatarUrl,
  friendRequestId,
  onComplete,
  onSkip,
  onCancel,
}: MergeRequestModalProps) {
  const [localPlayers, setLocalPlayers] = useState<LocalPlayerOption[]>([])
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | 'none' | null>(null)
  const [loading, setLoading] = useState(true)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const autoSkipStarted = useRef(false)

  useEffect(() => {
    loadLocalPlayers()
  }, [friendUserId, friendName])

  const loadLocalPlayers = async () => {
    setLoading(true)
    const { data: { user } } = await getSessionUser()
    if (!user) {
      setLoading(false)
      return
    }

    const { data: locals } = await supabase
      .from('players')
      .select('id, name, avatar_url')
      .eq('user_id', user.id)
      .is('linked_user_id', null)
      .order('name')

    const players = (locals ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      avatar_url: p.avatar_url,
      isSuggested: p.name.trim().toLowerCase() === friendName.trim().toLowerCase(),
    }))

    // Birleştirilecek yerel oyuncu yoksa sorulacak bir şey de yok
    if (players.length === 0) {
      if (autoSkipStarted.current) return
      autoSkipStarted.current = true
      try {
        await skipMerge(friendUserId)
        await finishModal()
        onSkip()
        return
      } catch (err) {
        console.error('Arkadaş oyuncu listesine eklenemedi:', err)
      }
    }

    const suggested = players.find((p) => p.isSuggested)
    setLocalPlayers(players)
    setSelectedPlayerId(suggested?.id ?? (players.length > 0 ? players[0].id : 'none'))
    setLoading(false)
  }

  const finishModal = async () => {
    if (friendRequestId) await markMergePrompted(friendRequestId)
  }

  const handleConfirm = async () => {
    if (!selectedPlayerId) return

    setProcessing(true)
    setError('')
    try {
      if (selectedPlayerId === 'none') {
        await skipMerge(friendUserId)
        await finishModal()
        onSkip()
        return
      }

      const local = localPlayers.find((p) => p.id === selectedPlayerId)
      if (!local) return

      await requestPlayerMerge(selectedPlayerId, friendUserId)
      await finishModal()
      dispatchPlayersRefresh()
      onComplete()
    } catch (err: unknown) {
      console.error('Birleştirme isteği hatası:', err)
      setError(getSupabaseErrorMessage(err, 'İstek gönderilemedi'))
    } finally {
      setProcessing(false)
    }
  }

  if (loading) return null

  const suggested = localPlayers.find((p) => p.isSuggested)

  return (
    <Sheet
      title={`${friendName} hangi oyuncu?`}
      onClose={onCancel ?? onSkip}
      footer={
        <>
          {error && <p className="text-danger text-sm mb-3">{error}</p>}
          <button
            type="button"
            onClick={handleConfirm}
            disabled={processing || !selectedPlayerId}
            className="w-full h-14 rounded-2xl bg-accent disabled:opacity-50 text-white text-lg font-semibold"
          >
            {processing ? 'Gönderiliyor...' : selectedPlayerId === 'none' ? 'Birleştirmeden geç' : 'Onaya gönder'}
          </button>
        </>
      }
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar name={friendName} userId={friendUserId} avatarUrl={friendAvatarUrl} size={48} />
        <p className="text-soft text-sm">
          {friendName} onaylarsa seçtiğin oyuncunun oyunları onun istatistiklerine eklenir. Onay gelene kadar bir şey
          değişmez.
        </p>
      </div>

      <div role="radiogroup" aria-label="Kayıtlı oyuncu" className="space-y-2">
        {localPlayers.map((player) => (
          <MergeOption
            key={player.id}
            label={player.name}
            detail={player.id === suggested?.id ? 'Aynı isim' : undefined}
            icon={<PlayerAvatar name={player.name} avatarUrl={player.avatar_url} size={40} />}
            selected={selectedPlayerId === player.id}
            onClick={() => setSelectedPlayerId(player.id)}
          />
        ))}
        <MergeOption
          label="Hiçbiri, birleştirme"
          icon={
            <span className="w-10 h-10 rounded-full bg-line flex items-center justify-center text-soft">
              <X size={20} />
            </span>
          }
          selected={selectedPlayerId === 'none'}
          onClick={() => setSelectedPlayerId('none')}
        />
      </div>
    </Sheet>
  )
}

function MergeOption({
  label,
  detail,
  icon,
  selected,
  onClick,
}: {
  label: string
  detail?: string
  icon: ReactNode
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      className={`w-full min-h-16 px-3 py-2 rounded-2xl flex items-center gap-3 text-left ${
        selected ? 'bg-tile text-tile-ink' : 'bg-raised text-white'
      }`}
    >
      {icon}
      <span className="flex-1 min-w-0">
        <span className="block font-medium truncate">{label}</span>
        {detail && <span className={`block text-sm ${selected ? '' : 'text-muted'}`}>{detail}</span>}
      </span>
    </button>
  )
}

interface PendingMergeModalProps {
  userId: string
  onDone: () => void
}

export function PendingMergeModal({ userId, onDone }: PendingMergeModalProps) {
  const [request, setRequest] = useState<PendingMergeRequest | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    checkPendingMergeRequest(userId).then((pending) => {
      setRequest(pending)
      setLoading(false)
      if (!pending) onDone()
    })
  }, [userId, onDone])

  if (loading || !request) return null

  const friendName = request.friendProfile?.display_name ?? 'Arkadaş'
  const friendAvatarUrl = request.friendProfile?.avatar_url ?? null

  return (
    <MergeRequestModal
      friendUserId={request.friendUserId}
      friendName={friendName}
      friendAvatarUrl={friendAvatarUrl}
      friendRequestId={request.id}
      onComplete={onDone}
      onSkip={onDone}
    />
  )
}
