import { createFileRoute, Link, Navigate, redirect, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { LogOut, Trophy } from 'lucide-react'
import { getLocalSession, readStoredUser } from '@/lib/supabase'
import { fetchUserProfile } from '@/lib/socialSupabase'
import { claimLiveSeat, removeLiveParticipant } from '@/lib/liveTable'
import { useLiveGame } from '@/hooks/useLiveGame'
import { KnownFaces, useSavedPlayers } from '@/hooks/useSavedPlayers'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { getGroupGameWinners } from '@/lib/groupStatsUtils'
import {
  getEntities,
  getGameBadgeLabel,
  getGameRanking,
  getPlannedRounds,
  getProgressLabel,
  getTarget,
  getTeams,
  isEsliGame,
  isHighWins,
  isSayiliGame,
} from '@/lib/gameTypes'
import { getRoundLabel, getScoreMark } from '@/lib/roundDetails'
import { getPlayerEntity, getRoundEntityScore } from '@/lib/statsUtils'
import { GameHeader } from '@/components/game/GameHeader'
import { PortraitBoard } from '@/components/game/PortraitBoard'
import { LandscapeBoard } from '@/components/game/LandscapeBoard'
import { getLeaders, scoreCell, totalCell } from '@/lib/boardCells'
import { useLandscapeBoard } from '@/hooks/useLandscapeBoard'
import { GameResultModal } from '@/components/GameResultModal'
import { ConfirmDialog, Sheet } from '@/components/ui/Sheet'
import type { Profile } from '@/types'

export const Route = createFileRoute('/live/$gameId')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: LiveGamePage,
})

function LiveGamePage() {
  const { gameId } = Route.useParams()
  const navigate = useNavigate()
  const { avatarOf } = useSavedPlayers({ refresh: false })
  const userId = readStoredUser()?.id ?? ''

  const { game, rounds, participants, loading, connected, refresh } = useLiveGame(gameId)
  const [owner, setOwner] = useState<Profile | null>(null)
  // Katılan ilk açılışta hangi oyuncu olduğunu seçer; kapatırsa yalnızca izler
  const [pickingSeat, setPickingSeat] = useState(true)
  const [changingSeat, setChangingSeat] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [showResult, setShowResult] = useState(false)
  const landscape = useLandscapeBoard()

  const ownerId = game?.user_id
  useEffect(() => {
    if (!ownerId) return
    fetchUserProfile(ownerId).then(({ data }) => setOwner(data))
  }, [ownerId])

  if (loading) {
    return (
      <div className="min-h-dvh bg-page flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-accent border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!game) {
    return (
      <div className="min-h-dvh bg-page flex flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-white">Bu masaya erişemiyorsun. Kodla yeniden katılabilirsin.</p>
        <Link to="/join-table" className="h-12 px-6 rounded-xl bg-raised text-white font-medium flex items-center">
          Masaya katıl
        </Link>
      </div>
    )
  }

  if (game.user_id === userId) {
    return <Navigate to="/game/$gameId" params={{ gameId }} replace />
  }

  const me = participants.find((p) => p.user_id === userId)
  const seat = me?.player_name ?? null
  const isFinished = game.status === 'finished'
  const myEntity = seat ? getPlayerEntity(game, seat) : null
  const isSayili = isSayiliGame(game)
  const teams = isEsliGame(game) ? getTeams(game) : []
  const entities = getEntities(game)
  const totalByName = Object.fromEntries(getGameRanking(game, rounds).map((r) => [r.name, r.total]))
  const totals = entities.map((entity) => totalByName[entity] ?? 0)
  const played = rounds.filter((r) => !r.is_indicator_only).length
  const ownerName = owner?.display_name ?? 'Arkadaşın'
  const winners = isFinished ? getGroupGameWinners(game, rounds) : []
  const showSeatPicker = !isFinished && !!me && pickingSeat && (!seat || changingSeat)

  // Masadakilerin görseli kendi profillerinden gelir
  const knownFaces = [
    ...participants
      .filter((p) => p.player_name)
      .map((p) => ({ name: p.player_name!, avatarUrl: p.profile?.avatar_url ?? null, userId: p.user_id })),
    ...(owner?.display_name ? [{ name: owner.display_name, avatarUrl: owner.avatar_url, userId: ownerId }] : []),
  ]

  const takenBy = (name: string) =>
    participants.find((p) => p.player_name?.toLowerCase() === name.toLowerCase())

  const chooseSeat = async (name: string | null) => {
    setBusy(true)
    setError('')
    try {
      await claimLiveSeat(gameId, name)
      setPickingSeat(false)
      setChangingSeat(false)
      await refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Oyuncu seçilemedi')
    } finally {
      setBusy(false)
    }
  }

  const leave = async () => {
    if (!me) return
    setBusy(true)
    try {
      await removeLiveParticipant(me.id)
      navigate({ to: '/home', replace: true })
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Masadan ayrılınamadı')
      setBusy(false)
    }
  }

  const openSeatPicker = () => {
    setPickingSeat(true)
    setChangingSeat(true)
  }

  const progress = isFinished ? 'Oyun bitti' : getProgressLabel(game, played)
  const highWins = isHighWins(game)
  const target = getTarget(game)
  const columns = entities.map((key, i) => ({
    key,
    players: teams[i] ?? [key],
    tone: teams.length > 0 ? i * 2 : i,
    extra: myEntity?.toLowerCase() === key.toLowerCase() && (
      <span className="px-2 rounded-full bg-tile text-tile-ink text-xs font-semibold leading-5">Sen</span>
    ),
  }))
  const board = {
    columns,
    rows: rounds.map((round) => ({
      id: round.id,
      label: round.is_indicator_only
        ? '★'
        : getRoundLabel(round.details) ?? rounds.filter((r) => !r.is_indicator_only && r.round_number <= round.round_number).length,
      cells: entities.map((entity) => 
        scoreCell(getRoundEntityScore(game, round, entity), getScoreMark(round.details, entity), highWins)
      ),
    })),
    totals: totals.map((total) =>
      isSayili ? { text: String(total), tone: total <= 0 ? 'text-minus' : 'text-white' } : totalCell(total, highWins)
    ),
    leaders: rounds.length > 0 ? getLeaders(totals, highWins) : entities.map(() => false),
    canHideTotals: false,
  }

  return (
    <KnownFaces value={knownFaces}>
      {landscape && !showSeatPicker ? (
        <LandscapeBoard {...board} progress={isFinished ? 'Bitti' : progress.replace(' / ', '/')} />
      ) : (
        <div className="sheet-screen max-w-lg mx-auto w-full flex flex-col">
          <GameHeader game={game} title={`${ownerName} masası`} subtitle={[progress, getGameBadgeLabel(game), target && `hedef ${target}`].filter(Boolean).join(', ')}>
            {!isFinished && (
              <span className={`flex items-center gap-1.5 text-sm font-medium px-2 ${connected ? 'text-minus' : 'text-muted'}`}>
                <span className={`w-2 h-2 rounded-full bg-current ${connected ? 'animate-pulse' : ''}`} />
                {connected ? 'Canlı' : 'Bağlanıyor'}
              </span>
            )}
            {!isFinished && me && (
              <button
                type="button"
                onClick={() => setConfirmLeave(true)}
                aria-label="Masadan ayrıl"
                className="w-11 h-11 rounded-full flex items-center justify-center text-soft shrink-0"
              >
                <LogOut size={20} />
              </button>
            )}
          </GameHeader>

          <PortraitBoard {...board} plannedRounds={getPlannedRounds(game)} />

          <div className="shrink-0 px-4 pt-3 pb-safe bg-surface">
            {error && !showSeatPicker && <p className="text-danger text-sm text-center mb-2">{error}</p>}
            {isFinished ? (
              <button
                type="button"
                onClick={() => setShowResult(true)}
                className="w-full h-14 rounded-2xl bg-gold text-tile-ink text-lg font-semibold flex items-center justify-center gap-2"
              >
                <Trophy size={20} />
                {winners.length > 0 ? `${winners.join(', ')} kazandı` : 'Sonucu gör'}
              </button>
            ) : (
              me && (
                <div className="flex items-center justify-between gap-3 h-14">
                  <p className="text-soft min-w-0 truncate">
                    {seat ? <>Bu oyun <span className="text-white font-medium">{seat}</span> olarak istatistiğine yazılacak</> : 'Yalnızca izliyorsun'}
                  </p>
                  <button
                    type="button"
                    onClick={openSeatPicker}
                    className="h-11 px-4 rounded-xl bg-raised text-white font-medium shrink-0"
                  >
                    {seat ? 'Değiştir' : 'Oyuncu seç'}
                  </button>
                </div>
              )
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {showSeatPicker && (
          <Sheet
            key="seat"
            title="Hangi oyuncusun?"
            onClose={() => {
              setPickingSeat(false)
              setChangingSeat(false)
            }}
          >
            <p className="text-soft">
              Oyun bitince seçtiğin oyuncunun puanları senin istatistiklerine yazılır. Oynamıyorsan seçmeden kapat.
            </p>
            <div className="grid grid-cols-2 gap-3">
              {game.players.map((name, i) => {
                const holder = takenBy(name)
                const isMine = holder?.user_id === userId
                const isOwnerSeat = !!owner?.display_name && owner.display_name.toLowerCase() === name.toLowerCase()
                const taken = isOwnerSeat || (!!holder && !isMine)
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={isMine}
                    disabled={busy || taken}
                    onClick={() => chooseSeat(name)}
                    className={`min-w-0 rounded-3xl px-3 py-4 flex flex-col items-center gap-2 disabled:opacity-50 ${
                      isMine ? 'bg-tile text-tile-ink' : 'bg-raised text-white active:bg-line'
                    }`}
                  >
                    <PlayerAvatar
                      name={name}
                      userId={knownFaces.find((face) => face.name === name)?.userId}
                      avatarUrl={knownFaces.find((face) => face.name === name)?.avatarUrl ?? avatarOf(name)}
                      tone={i}
                      size={84}
                    />
                    <span className="text-lg font-medium truncate max-w-full">{name}</span>
                    {taken && (
                      <span className="text-soft text-sm truncate max-w-full -mt-1.5">
                        {isOwnerSeat ? 'Skoru yazıyor' : `${holder?.profile?.display_name ?? 'Biri'} seçti`}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {error && <p className="text-danger text-sm">{error}</p>}
            {seat && (
              <button
                type="button"
                disabled={busy}
                onClick={() => chooseSeat(null)}
                className="w-full h-12 text-soft font-medium"
              >
                Oynamıyorum, sadece izle
              </button>
            )}
          </Sheet>
        )}

        {confirmLeave && (
          <ConfirmDialog
            key="leave"
            message="Masadan ayrılıyor musun?"
            detail="Yeniden katılmak için masanın kodu gerekir."
            confirmLabel="Ayrıl"
            onCancel={() => setConfirmLeave(false)}
            onConfirm={() => {
              setConfirmLeave(false)
              void leave()
            }}
          />
        )}
      </AnimatePresence>

      <GameResultModal
        gameId={gameId}
        isOpen={showResult}
        onClose={() => setShowResult(false)}
      />
    </KnownFaces>
  )
}
