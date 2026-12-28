import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ResultShare } from '@/components/ResultShare'
import { Sheet } from '@/components/ui/Sheet'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { loadGameWithRounds } from '@/lib/gameSync'
import type { Game, Round } from '@/types'

export interface GameResultModalProps {
  gameId: string
  isOpen: boolean
  onClose: () => void
  // Verilmezse yazboz açılamıyordur: başkasının kaydı
  onViewScoreboard?: (gameId: string) => void
}

export function GameResultModal({ gameId, isOpen, onClose, onViewScoreboard }: GameResultModalProps) {
  const { avatarOf } = useSavedPlayers({ refresh: isOpen })
  const [result, setResult] = useState<{ gameId: string; game: Game | null; rounds: Round[] } | null>(null)

  useEffect(() => {
    if (!isOpen) return
    let active = true
    setResult(null)
    loadGameWithRounds(gameId).then(({ game, rounds }) => {
      if (active) setResult({ gameId, game, rounds })
    })
    return () => {
      active = false
    }
  }, [isOpen, gameId])

  return (
    <AnimatePresence>
      {isOpen && (
        <Sheet title="Oyun sonucu" onClose={onClose}>
          {result?.game ? (
            <ResultShare game={result.game} rounds={result.rounds} avatarOf={avatarOf}>
              {onViewScoreboard && (
                <button
                  type="button"
                  onClick={() => onViewScoreboard(gameId)}
                  className="w-full h-13 rounded-2xl bg-raised active:bg-line text-white font-medium"
                >
                  Yazbozu aç
                </button>
              )}
            </ResultShare>
          ) : result ? (
            <p className="text-soft text-center py-10">Oyun açılamadı. İnternet bağlantını kontrol et.</p>
          ) : (
            <div className="flex justify-center py-16">
              <div className="w-9 h-9 border-4 border-accent border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </Sheet>
      )}
    </AnimatePresence>
  )
}
