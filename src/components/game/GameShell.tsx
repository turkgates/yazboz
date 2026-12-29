import { useState, type ReactNode } from 'react'
import { AnimatePresence } from 'framer-motion'
import { BookOpen, Ellipsis, Flag, Pencil, Radio, Settings, Trash2, Trophy } from 'lucide-react'
import { GameHeader } from '@/components/game/GameHeader'
import { GameSettingsModal } from '@/components/game/GameSettingsModal'
import { LandscapeBoard } from '@/components/game/LandscapeBoard'
import { LiveTableSheet } from '@/components/game/LiveTableSheet'
import { PortraitBoard } from '@/components/game/PortraitBoard'
import { GameRulesModal } from '@/components/GameRulesModal'
import { ConfirmDialog, Sheet, SheetAction } from '@/components/ui/Sheet'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useLandscapeBoard } from '@/hooks/useLandscapeBoard'
import { getLeaders, type BoardCell } from '@/lib/boardCells'
import { toRulesKey } from '@/lib/gameRules'
import { getScoreSettings, getTarget, isGameComplete, isHighWins } from '@/lib/gameTypes'
import { readStoredUser } from '@/lib/supabase'
import type { Game, Round } from '@/types'

const DELETE_REOPENS_HINT = 'Oyun yeniden açılır, eli tekrar girebilirsin.'

export interface ShellColumn {
  key: string
  players: string[]
  extra?: ReactNode
}

interface GameShellProps {
  recorder: GameRecorder
  game: Game
  columns: ShellColumn[]
  cells: (round: Round) => BoardCell[]
  rowLabel?: (round: Round) => ReactNode
  totals: BoardCell[]
  totalValues: number[]
  canHideTotals?: boolean
  plannedRounds?: number
  nextNumber?: number
  // El sayısı dolmuşsa el girilmez, oyun bitirilir
  onAddRound?: () => void
  onEditRound: (round: Round) => void
  canEditRound?: (round: Round) => boolean
  onDeleteRound?: (round: Round) => void
  deleteReopens?: (round: Round) => boolean
  roundTitle?: (round: Round) => string
  note?: string
  helper?: ReactNode
  children?: ReactNode
}

export function GameShell({
  recorder,
  game,
  columns,
  cells,
  rowLabel,
  totals,
  totalValues,
  canHideTotals = true,
  plannedRounds,
  nextNumber = recorder.rounds.length + 1,
  onAddRound,
  onEditRound,
  canEditRound = () => true,
  onDeleteRound = recorder.deleteRound,
  deleteReopens,
  roundTitle = (round) => `${round.round_number}. el`,
  note,
  helper,
  children,
}: GameShellProps) {
  const { rounds } = recorder
  const landscape = useLandscapeBoard()
  const [actionRound, setActionRound] = useState<Round | null>(null)
  const [deletingRound, setDeletingRound] = useState<Round | null>(null)
  const [panel, setPanel] = useState<'menu' | 'rules' | 'live' | 'settings' | 'finish' | 'delete' | null>(null)

  const isOwner = readStoredUser()?.id === game.user_id
  const isFinished = game.status === 'finished'
  const allPlayed = isGameComplete(game, rounds)
  const canAdd = isOwner && !isFinished && !allPlayed && !!onAddRound
  const rulesKey = toRulesKey(game.game_type)
  const reopens = (round: Round) => (deleteReopens ? deleteReopens(round) : isFinished)

  const rows = rounds.map((round) => ({
    id: round.id,
    label: rowLabel ? rowLabel(round) : round.round_number,
    cells: cells(round),
    onTap: isOwner ? () => setActionRound(round) : undefined,
  }))
  const leaders = rounds.length > 0 ? getLeaders(totalValues, isHighWins(game)) : columns.map(() => false)

  const primary = isFinished
    ? { label: 'Sonucu gör', short: 'Sonuç', tone: 'gold' as const, onClick: recorder.openResult }
    : !isOwner
      ? null
      : allPlayed
        ? { label: 'Oyunu bitir', short: 'Bitir', tone: 'gold' as const, onClick: () => setPanel('finish') }
        : canAdd
          ? { label: `${nextNumber}. eli gir`, short: '+ El gir', tone: 'accent' as const, onClick: onAddRound! }
          : null

  // Bitişi belli olmayan oyunda bitirme düğmesi hep elin altında durur
  const canFinishAnytime = canAdd && rounds.length > 0 && getScoreSettings(game)?.ending === 'manual'

  const progress = isFinished
    ? 'Oyun bitti'
    : plannedRounds !== undefined
      ? `El ${Math.min(nextNumber, plannedRounds)} / ${plannedRounds}`
      : `El ${nextNumber}`

  const closePanel = () => setPanel(null)

  return (
    <>
      {landscape ? (
        <LandscapeBoard
          columns={columns}
          rows={rows}
          totals={totals}
          leaders={leaders}
          canHideTotals={canHideTotals}
          progress={isFinished ? 'Bitti' : progress.replace(' / ', '/')}
          note={note}
          action={primary ? { ...primary, label: primary.short } : undefined}
        />
      ) : (
        <div className="sheet-screen max-w-lg mx-auto w-full flex flex-col">
          <GameHeader game={game} title={progress}>
            {isOwner && !isFinished && (
              <button
                type="button"
                onClick={() => setPanel('live')}
                aria-label="Canlı masa"
                className="w-11 h-11 rounded-full flex items-center justify-center text-minus shrink-0"
              >
                <Radio size={21} />
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanel('menu')}
              aria-label="Oyun menüsü"
              className="w-11 h-11 rounded-full flex items-center justify-center text-soft shrink-0"
            >
              <Ellipsis size={24} />
            </button>
          </GameHeader>

          <PortraitBoard
            columns={columns.map((column, i) => ({
              ...column,
              tone: columns.slice(0, i).reduce((sum, c) => sum + c.players.length, 0),
            }))}
            rows={rows}
            totals={totals}
            leaders={leaders}
            canHideTotals={canHideTotals}
            plannedRounds={plannedRounds}
            onNextRound={canAdd ? onAddRound : undefined}
          />

          {helper || primary ? (
            <div className="shrink-0 px-4 pt-3 pb-safe space-y-3 bg-surface">
              {helper}
              {primary && (
                <div className="flex gap-2">
                  {canFinishAnytime && (
                    <button
                      type="button"
                      onClick={() => setPanel('finish')}
                      className="h-14 px-5 rounded-2xl bg-raised active:bg-line text-white font-semibold flex items-center gap-2"
                    >
                      <Flag size={18} />
                      Bitir
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={primary.onClick}
                    className={`flex-1 h-14 rounded-2xl text-lg font-semibold flex items-center justify-center gap-2 ${
                      primary.tone === 'gold' ? 'bg-gold text-tile-ink' : 'bg-accent active:bg-accent-hover text-white'
                    }`}
                  >
                    {primary.tone === 'gold' && <Trophy size={20} />}
                    {primary.label}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="shrink-0 h-[env(safe-area-inset-bottom)] bg-surface" />
          )}
        </div>
      )}

      {children}

      <AnimatePresence>
        {actionRound && (
          <Sheet key="round" title={roundTitle(actionRound)} onClose={() => setActionRound(null)}>
            <div className="flex flex-col gap-2">
              {canEditRound(actionRound) && (
                <SheetAction
                  icon={<Pencil size={20} />}
                  label="Düzelt"
                  onClick={() => {
                    onEditRound(actionRound)
                    setActionRound(null)
                  }}
                />
              )}
              <SheetAction
                icon={<Trash2 size={20} />}
                label="Sil"
                tone="danger"
                onClick={() => {
                  setDeletingRound(actionRound)
                  setActionRound(null)
                }}
              />
            </div>
          </Sheet>
        )}

        {panel === 'menu' && (
          <Sheet key="menu" title="Oyun" onClose={closePanel}>
            <div className="flex flex-col gap-2">
              {rulesKey && (
                <SheetAction icon={<BookOpen size={20} />} label="Kurallar" onClick={() => setPanel('rules')} />
              )}
              {isOwner && !isFinished && (
                <>
                  <SheetAction
                    icon={<Settings size={20} />}
                    label="Oyun ayarları"
                    detail={`Ad, ${getTarget(game) ? 'hedef puan' : 'el sayısı'}, oyuncu isimleri`}
                    onClick={() => setPanel('settings')}
                  />
                  {rounds.length > 0 && (
                    <SheetAction
                      icon={<Flag size={20} />}
                      label="Oyunu şimdi bitir"
                      detail={plannedRounds !== undefined ? 'Kalan eller oynanmaz' : undefined}
                      onClick={() => setPanel('finish')}
                    />
                  )}
                </>
              )}
              {isOwner && (
                <SheetAction
                  icon={<Trash2 size={20} />}
                  label="Oyunu sil"
                  tone="danger"
                  onClick={() => setPanel('delete')}
                />
              )}
            </div>
          </Sheet>
        )}

        {panel === 'live' && <LiveTableSheet key="live" game={game} onClose={closePanel} />}

        {panel === 'settings' && (
          <GameSettingsModal
            key="settings"
            game={game}
            roundsPlayed={rounds.length}
            onClose={closePanel}
            onSaved={recorder.reload}
          />
        )}

        {panel === 'finish' && (
          <ConfirmDialog
            key="finish"
            message="Oyun bitsin mi?"
            detail="Şu anki toplamlara göre kazanan belli olur."
            confirmLabel="Bitir"
            tone="gold"
            onCancel={closePanel}
            onConfirm={() => {
              closePanel()
              void recorder.finishGame()
            }}
          />
        )}

        {panel === 'delete' && (
          <ConfirmDialog
            key="delete"
            message="Bu oyun silinsin mi?"
            detail={`${rounds.length > 0 ? 'Girilen eller de silinir ve oyun istatistiklerden çıkar. ' : ''}Geri alınamaz.`}
            confirmLabel="Oyunu sil"
            onCancel={closePanel}
            onConfirm={() => {
              closePanel()
              void recorder.deleteGame()
            }}
          />
        )}

        {deletingRound && (
          <ConfirmDialog
            key="delete-round"
            message={`${roundTitle(deletingRound)} silinsin mi?`}
            detail={reopens(deletingRound) ? DELETE_REOPENS_HINT : undefined}
            onCancel={() => setDeletingRound(null)}
            onConfirm={() => {
              setDeletingRound(null)
              void onDeleteRound(deletingRound)
            }}
          />
        )}
      </AnimatePresence>

      {rulesKey && <GameRulesModal gameType={rulesKey} isOpen={panel === 'rules'} onClose={closePanel} />}
    </>
  )
}
