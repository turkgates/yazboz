import { createFileRoute, useNavigate, redirect } from '@tanstack/react-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import confetti from 'canvas-confetti'
import { Home, RotateCcw, Table2 } from 'lucide-react'
import { v4 as uuidv4 } from 'uuid'
import { ResultShare } from '@/components/ResultShare'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { loadGameWithRounds, syncCreateGame } from '@/lib/gameSync'
import { isBankoluGame } from '@/lib/gameTypes'
import { addGameToGroups } from '@/lib/socialSupabase'
import { getSessionUser, getLocalSession } from '@/lib/supabase'
import { useGameStore } from '@/stores/gameStore'
import { showToast } from '@/stores/toastStore'
import type { Game } from '@/types'

export const Route = createFileRoute('/game-over/$gameId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: GameOverPage,
})

const CONFETTI_COLORS = ['#f6eedd', '#f3b84b', '#ff7188', '#56d38f', '#6fb7e6']

function GameOverPage() {
  const { gameId } = Route.useParams()
  const navigate = useNavigate()
  const { currentGame, rounds, loadGame, startGame, clearGame } = useGameStore()
  const { avatarOf } = useSavedPlayers()
  const [notFound, setNotFound] = useState(false)
  const [starting, setStarting] = useState(false)
  const linkedRef = useRef<string | null>(null)

  const game = currentGame?.id === gameId ? currentGame : null

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    void confetti({ particleCount: 140, spread: 80, origin: { y: 0 }, colors: CONFETTI_COLORS })
  }, [])

  useEffect(() => {
    if (game) return
    let active = true
    loadGameWithRounds(gameId).then((result) => {
      if (!active) return
      if (result.game) loadGame(result.game, result.rounds)
      else setNotFound(true)
    })
    return () => {
      active = false
    }
  }, [game, gameId, loadGame])

  // En az iki üyesi oynayan gruplar bu oyunu kendi listesinde görür
  useEffect(() => {
    if (!game || linkedRef.current === game.id || !navigator.onLine) return
    linkedRef.current = game.id
    getSessionUser().then(async ({ data: { user } }) => {
      if (!user || user.id !== game.user_id) return
      try {
        await addGameToGroups(game.id, game.players, user.id)
      } catch (error) {
        console.error('Oyun gruba eklenemedi:', error)
      }
    })
  }, [game])

  const handleReplay = async () => {
    if (!game || starting) return
    const { data: { user } } = await getSessionUser()
    if (!user) return

    setStarting(true)
    const newGame: Game = {
      id: uuidv4(),
      user_id: user.id,
      recorded_by: user.id,
      game_type: game.game_type,
      game_subtype: game.game_subtype,
      status: 'active',
      total_rounds: game.total_rounds,
      players: game.players,
      teams: game.teams,
      settings: game.settings,
      katlamali: game.katlamali,
      banko_history: isBankoluGame(game) ? {} : undefined,
      created_at: new Date().toISOString(),
      finished_at: null,
    }

    const { created_at: _createdAt, ...fields } = newGame
    const { error } = await syncCreateGame({ ...fields, finished_at: null })
    setStarting(false)
    if (error) {
      console.error('Oyun başlatılamadı:', error)
      showToast(`Oyun başlatılamadı: ${error.message}`, 'error')
      return
    }
    startGame(newGame)
    navigate({ to: '/game/$gameId', params: { gameId: newGame.id }, replace: true })
  }

  const goHome = () => {
    void navigate({ to: '/home' }).then(clearGame)
  }

  if (!game) {
    return (
      <div className="min-h-dvh flex flex-col items-center justify-center gap-4 px-6 text-center">
        {notFound ? (
          <>
            <p className="text-white text-lg font-semibold">Oyun bulunamadı</p>
            <button type="button" onClick={goHome} className="h-12 px-6 rounded-xl bg-raised text-white font-medium">
              Ana sayfaya dön
            </button>
          </>
        ) : (
          <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
        )}
      </div>
    )
  }

  return (
    <div className="min-h-dvh pt-safe-top pb-safe">
      <main className="max-w-md mx-auto px-4 pt-4">
        <ResultShare game={game} rounds={rounds} avatarOf={avatarOf}>
          <div className="grid grid-cols-3 gap-2">
            <ResultAction
              icon={<RotateCcw size={20} />}
              label={starting ? 'Başlıyor...' : 'Tekrar oyna'}
              disabled={starting}
              onClick={() => void handleReplay()}
            />
            <ResultAction
              icon={<Table2 size={20} />}
              label="Yazbozu aç"
              onClick={() => navigate({ to: '/game/$gameId', params: { gameId } })}
            />
            <ResultAction icon={<Home size={20} />} label="Ana sayfa" onClick={goHome} />
          </div>
        </ResultShare>
      </main>
    </div>
  )
}

function ResultAction({
  icon,
  label,
  disabled,
  onClick,
}: {
  icon: ReactNode
  label: string
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="h-18 rounded-2xl bg-surface active:bg-raised disabled:opacity-60 flex flex-col items-center justify-center gap-1.5 text-white text-sm font-medium"
    >
      <span className="text-soft">{icon}</span>
      {label}
    </button>
  )
}
