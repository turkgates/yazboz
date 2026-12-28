import { useEffect, useRef, useState } from 'react'
import { CloudOff, RefreshCw } from 'lucide-react'
import { readStoredUser } from '@/lib/supabase'
import { flushQueue } from '@/lib/gameSync'
import { useOnlineStatus, useOfflineSync } from '@/hooks/useOfflineSync'
import { useOfflineStore } from '@/stores/offlineStore'
import { ConfirmDialog } from '@/components/ui/Sheet'

const SYNCED_NOTICE_MS = 2500

export function SyncBanner() {
  useOfflineSync()

  const online = useOnlineStatus()
  const ops = useOfflineStore((s) => s.ops)
  const failed = useOfflineStore((s) => s.failed)
  const networkDown = useOfflineStore((s) => s.networkDown)
  const retryFailed = useOfflineStore((s) => s.retryFailed)
  const discardFailed = useOfflineStore((s) => s.discardFailed)

  const userId = readStoredUser()?.id ?? ''
  const pending = ops.filter((op) => op.userId === userId).length
  const failedCount = failed.filter((op) => op.userId === userId).length
  const offline = !online || networkDown

  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [justSynced, setJustSynced] = useState(false)
  const hadPending = useRef(false)

  useEffect(() => {
    if (pending > 0) {
      hadPending.current = true
      setJustSynced(false)
      return
    }
    if (!hadPending.current) return
    hadPending.current = false
    setJustSynced(true)
    const timer = setTimeout(() => setJustSynced(false), SYNCED_NOTICE_MS)
    return () => clearTimeout(timer)
  }, [pending])

  if (failedCount > 0) {
    return (
      <div className="sync-banner bg-danger/15 px-4 pt-safe-top">
        <div className="max-w-lg mx-auto h-11 flex items-center gap-2 text-sm">
          <span className="flex-1 min-w-0 text-white">{failedCount} kayıt gönderilemedi</span>
          <button
            type="button"
            onClick={() => setConfirmDiscard(true)}
            className="h-9 px-2 text-soft font-semibold shrink-0"
          >
            Sil
          </button>
          <button
            type="button"
            onClick={() => {
              retryFailed(userId)
              void flushQueue()
            }}
            className="h-9 px-3 rounded-lg bg-white/10 text-white font-semibold shrink-0"
          >
            Tekrar dene
          </button>
        </div>
        {confirmDiscard && (
          <ConfirmDialog
            message={`${failedCount} kayıt silinsin mi?`}
            detail="Sunucuya gönderilemeyen kayıtlar bu telefondan silinir. Geri alınamaz."
            onCancel={() => setConfirmDiscard(false)}
            onConfirm={() => {
              setConfirmDiscard(false)
              discardFailed(userId)
            }}
          />
        )}
      </div>
    )
  }

  if (offline) {
    return (
      <div className="sync-banner bg-gold/15 px-4 pt-safe-top">
        <div className="max-w-lg mx-auto h-11 flex items-center gap-2 text-sm text-white">
          <CloudOff size={14} className="text-gold shrink-0" />
          <span className="flex-1 min-w-0 truncate">
            {pending > 0
              ? `İnternet yok, ${pending} kayıt telefonda bekliyor`
              : 'İnternet yok, eller telefonda saklanır'}
          </span>
        </div>
      </div>
    )
  }

  if (pending > 0) {
    return (
      <div className="sync-banner bg-raised px-4 pt-safe-top">
        <div className="max-w-lg mx-auto h-11 flex items-center gap-2 text-sm text-white">
          <RefreshCw size={14} className="text-soft animate-spin shrink-0" />
          <span>{pending} kayıt gönderiliyor</span>
        </div>
      </div>
    )
  }

  if (justSynced) {
    return (
      <div className="sync-banner bg-minus/15 px-4 pt-safe-top">
        <div className="max-w-lg mx-auto h-11 flex items-center text-sm text-white">Bekleyen kayıtlar gönderildi</div>
      </div>
    )
  }

  return null
}
