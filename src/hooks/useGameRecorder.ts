import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { v4 as uuidv4 } from 'uuid'
import { DUPLICATE_ROUND_MESSAGE, isDuplicateRoundError } from '@/lib/supabase'
import {
  deleteRoundAndRenumber,
  loadGameWithRounds,
  syncDeleteGame,
  syncInsertRound,
  syncUpdateGame,
  syncUpdateRound,
} from '@/lib/gameSync'
import type { GameUpdates, NewRound, RoundUpdates } from '@/lib/offlineOps'
import { useGameStore } from '@/stores/gameStore'
import { showToast } from '@/stores/toastStore'
import type { Round } from '@/types'

type RoundFields = Omit<NewRound, 'id' | 'game_id' | 'round_number'>

const finishedNow = () => ({ status: 'finished' as const, finished_at: new Date().toISOString() })

export type GameRecorder = ReturnType<typeof useGameRecorder>

// Bütün oyunların ortak kaydı: el ekleme, düzeltme, silme, oyunu bitirme
export function useGameRecorder(gameId: string) {
  const navigate = useNavigate()
  const { currentGame, rounds: storedRounds, loadGame, clearGame } = useGameStore()
  const [loading, setLoading] = useState(true)

  const game = currentGame?.id === gameId ? currentGame : null
  const rounds = game ? storedRounds : []

  const reload = useCallback(async () => {
    const result = await loadGameWithRounds(gameId)
    if (result.game) loadGame(result.game, result.rounds)
  }, [gameId, loadGame])

  useEffect(() => {
    let active = true
    setLoading(true)
    reload().finally(() => {
      if (active) setLoading(false)
    })
    return () => {
      active = false
    }
  }, [reload])

  const openResult = () => navigate({ to: '/game-over/$gameId', params: { gameId } })

  // true: form kapanabilir
  const insertRound = async (
    fields: RoundFields,
    options: { gameUpdates?: GameUpdates; finishes?: (rounds: Round[]) => boolean } = {}
  ): Promise<boolean> => {
    if (!game) return false
    const round: NewRound = {
      id: uuidv4(),
      game_id: gameId,
      round_number: rounds.length + 1,
      ...fields,
    }
    const { data, error } = await syncInsertRound(round)

    if (error) {
      console.error('El kaydedilemedi:', error)
      if (isDuplicateRoundError(error)) {
        await reload()
        showToast(DUPLICATE_ROUND_MESSAGE, 'error')
        return true
      }
      showToast(`El kaydedilemedi: ${error.message}`, 'error')
      return false
    }

    const nextRounds = [...rounds, data ?? { ...round, created_at: new Date().toISOString() }]
    const finished = options.finishes?.(nextRounds) ?? false
    const updates: GameUpdates = { ...options.gameUpdates, ...(finished ? finishedNow() : {}) }
    loadGame({ ...game, ...updates }, nextRounds)

    if (Object.keys(updates).length > 0) {
      const { error: updateError } = await syncUpdateGame(gameId, updates)
      if (updateError) {
        console.error('Oyun güncellenemedi:', updateError)
        showToast(`Oyun güncellenemedi: ${updateError.message}`, 'error')
      }
    }
    if (finished) openResult()
    return true
  }

  const updateRound = async (
    round: Round,
    updates: RoundUpdates,
    options: { reopen?: boolean } = {}
  ): Promise<boolean> => {
    if (!game) return false
    const { error } = await syncUpdateRound(gameId, round.id, updates)
    if (error) {
      console.error('El kaydedilemedi:', error)
      showToast(`El kaydedilemedi: ${error.message}`, 'error')
      return false
    }
    const gameUpdates: GameUpdates = options.reopen ? { status: 'active', finished_at: null } : {}
    loadGame({ ...game, ...gameUpdates }, rounds.map((r) => (r.id === round.id ? { ...r, ...updates } : r)))
    if (options.reopen) {
      const { error: updateError } = await syncUpdateGame(gameId, gameUpdates)
      if (updateError) console.error('Oyun güncellenemedi:', updateError)
    }
    return true
  }

  // Biten oyunda el silinirse oyun açılır: el yeniden girilince tekrar biter
  const deleteRound = async (
    round: Round,
    options: { gameUpdates?: GameUpdates; reopen?: boolean } = {}
  ) => {
    if (!game) return
    const { rounds: remaining, error } = await deleteRoundAndRenumber(gameId, rounds, round.id)
    if (error) {
      console.error('El silinemedi:', error)
      showToast(`El silinemedi: ${error.message}`, 'error')
      return
    }

    const reopen = options.reopen ?? game.status === 'finished'
    const updates: GameUpdates = {
      ...options.gameUpdates,
      ...(reopen ? { status: 'active' as const, finished_at: null } : {}),
    }
    loadGame({ ...game, ...updates }, remaining)
    if (Object.keys(updates).length === 0) return
    const { error: updateError } = await syncUpdateGame(gameId, updates)
    if (updateError) console.error('Oyun güncellenemedi:', updateError)
  }

  const finishGame = async () => {
    if (!game) return
    const updates = finishedNow()
    const { error } = await syncUpdateGame(gameId, updates)
    if (error) {
      console.error('Oyun bitirilemedi:', error)
      showToast(`Oyun bitirilemedi: ${error.message}`, 'error')
      return
    }
    loadGame({ ...game, ...updates }, rounds)
    openResult()
  }

  const deleteGame = async () => {
    const { error } = await syncDeleteGame(gameId)
    if (error) {
      console.error('Oyun silinemedi:', error)
      showToast(`Oyun silinemedi: ${error.message}`, 'error')
      return
    }
    await navigate({ to: '/home', replace: true })
    clearGame()
    showToast('Oyun silindi')
  }

  return {
    game,
    rounds,
    loading,
    reload,
    openResult,
    insertRound,
    updateRound,
    deleteRound,
    finishGame,
    deleteGame,
  }
}
