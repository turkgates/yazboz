import { AnimatePresence } from 'framer-motion'
import { GameShell } from '@/components/game/GameShell'
import {
  OkeyYuzbirRoundEntryModal,
  type OkeyYuzbirRoundInput,
} from '@/components/game/OkeyYuzbirRoundEntryModal'
import { OpenFloorBar, useOpenFloor } from '@/components/game/OpenFloorBar'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useRoundForm } from '@/hooks/useRoundForm'
import { calculate101Scores, getFinishStyle, isOkeyFinish } from '@/lib/101calculations'
import { scoreCell, totalCell } from '@/lib/boardCells'
import { sumTeamScores } from '@/lib/calculations'
import { getEntities, getTeams, isEsliGame } from '@/lib/gameTypes'
import { build101Details } from '@/lib/roundDetails'
import type { Game } from '@/types'

// Okey atarak, çiftten ya da elden bitilen el
const SPECIAL_FINISH = -202

export function OkeyYuzbirGameView({ recorder, game }: { recorder: GameRecorder; game: Game }) {
  const { rounds } = recorder
  const form = useRoundForm()
  const { editing } = form

  const esli = isEsliGame(game)
  const teams = esli ? getTeams(game) : []
  const entities = getEntities(game)
  const totals = entities.map((entity) => rounds.reduce((sum, r) => sum + (r.scores[entity] ?? 0), 0))

  const roundNumber = rounds.length + 1
  const openFloor = useOpenFloor(game.id, roundNumber)
  const showFloor =
    (game.katlamali ?? false) && game.status === 'active' && rounds.length < game.total_rounds

  const handleSave = async ({ players, finish }: OkeyYuzbirRoundInput) => {
    const playerScores = calculate101Scores(players, finish, teams)
    const fields = {
      color: 'black' as const,
      okey_thrown: finish ? isOkeyFinish(finish) : false,
      double_finish: finish ? getFinishStyle(finish) === 'cift' : false,
      scores: esli ? sumTeamScores(teams, playerScores) : playerScores,
      details: build101Details(players, finish),
    }
    const saved = editing
      ? await recorder.updateRound(editing, fields)
      : await recorder.insertRound(fields, { finishes: (all) => all.length >= game.total_rounds })
    if (saved) form.close()
    return saved
  }

  return (
    <GameShell
      recorder={recorder}
      game={game}
      columns={entities.map((key, i) => ({ key, players: esli ? teams[i] : [key] }))}
      cells={(round) =>
        entities.map((entity) => {
          const score = round.scores[entity] ?? 0
          const cell = scoreCell(score)
          return score <= SPECIAL_FINISH ? { ...cell, tone: 'text-gold' } : cell
        })
      }
      totals={totals.map((total) => totalCell(total))}
      totalValues={totals}
      plannedRounds={game.total_rounds}
      note={showFloor ? `Açılış ${openFloor.points}` : undefined}
      helper={showFloor && <OpenFloorBar gameId={game.id} roundNumber={roundNumber} />}
      onAddRound={form.openNew}
      onEditRound={form.openEdit}
    >
      <AnimatePresence>
        {form.open && (
          <OkeyYuzbirRoundEntryModal
            key={form.key}
            game={game}
            roundNumber={editing ? editing.round_number : roundNumber}
            editingRound={editing}
            onSave={handleSave}
            onClose={form.close}
          />
        )}
      </AnimatePresence>
    </GameShell>
  )
}
