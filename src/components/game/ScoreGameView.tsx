import { AnimatePresence } from 'framer-motion'
import type { ComponentType } from 'react'
import { BatakEntryModal } from '@/components/game/BatakEntryModal'
import { GameShell } from '@/components/game/GameShell'
import { KingEntryModal } from '@/components/game/KingEntryModal'
import { PistiEntryModal } from '@/components/game/PistiEntryModal'
import type { ScoreEntryProps, ScoreRound } from '@/components/game/ScoreEntryParts'
import { SerbestEntryModal } from '@/components/game/SerbestEntryModal'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useRoundForm } from '@/hooks/useRoundForm'
import { scoreCell, totalCell } from '@/lib/boardCells'
import { getColumns, getPlannedRounds, getTarget, isGameComplete, isHighWins } from '@/lib/gameTypes'
import { getRoundLabel, getScoreMark } from '@/lib/roundDetails'
import { showToast } from '@/stores/toastStore'
import type { Game, ScoreGameType } from '@/types'

const ENTRY_MODALS: Record<ScoreGameType, ComponentType<ScoreEntryProps>> = {
  pisti: PistiEntryModal,
  king: KingEntryModal,
  batak: BatakEntryModal,
  serbest: SerbestEntryModal,
}

// Okey dışındaki oyunların yazbozu: yalnızca el girme penceresi oyuna göre değişir
export function ScoreGameView({ recorder, game }: { recorder: GameRecorder; game: Game }) {
  const { rounds } = recorder
  const form = useRoundForm()
  const { editing } = form
  const columns = getColumns(game)
  const highWins = isHighWins(game)
  const totals = columns.map(({ key }) => rounds.reduce((sum, r) => sum + (r.scores[key] ?? 0), 0))
  const EntryModal = ENTRY_MODALS[game.game_type as ScoreGameType]

  const handleSave = async ({ scores, details }: ScoreRound) => {
    let saved: boolean
    if (editing) {
      // Yanlış yazılan puan oyunu erken bitirdiyse düzeltince oyun sürer
      const next = rounds.map((r) => (r.id === editing.id ? { ...r, scores } : r))
      const reopen = game.status === 'finished' && getTarget(game) !== undefined && !isGameComplete(game, next)
      saved = await recorder.updateRound(editing, { scores, details }, { reopen })
      if (saved && reopen) showToast('Hedefe ulaşan kalmadı, oyun devam ediyor')
    } else {
      saved = await recorder.insertRound(
        { color: 'black', okey_thrown: false, double_finish: false, scores, details },
        { finishes: (all) => isGameComplete(game, all) }
      )
    }
    if (saved) form.close()
    return saved
  }

  return (
    <GameShell
      recorder={recorder}
      game={game}
      columns={columns}
      cells={(round) =>
        columns.map(({ key }) => scoreCell(round.scores[key] ?? 0, getScoreMark(round.details, key), highWins))
      }
      rowLabel={(round) => {
        const label = getRoundLabel(round.details)
        return label ? <span className="text-xs">{label}</span> : round.round_number
      }}
      totals={totals.map((total) => totalCell(total, highWins))}
      totalValues={totals}
      plannedRounds={getPlannedRounds(game)}
      onAddRound={form.openNew}
      onEditRound={form.openEdit}
    >
      <AnimatePresence>
        {form.open && (
          <EntryModal
            key={form.key}
            game={game}
            rounds={rounds}
            roundNumber={editing ? editing.round_number : rounds.length + 1}
            editingRound={editing}
            onSave={handleSave}
            onClose={form.close}
          />
        )}
      </AnimatePresence>
    </GameShell>
  )
}
