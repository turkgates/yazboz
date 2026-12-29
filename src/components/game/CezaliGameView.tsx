import { AnimatePresence } from 'framer-motion'
import { GameShell } from '@/components/game/GameShell'
import { RoundEntryModal } from '@/components/game/RoundEntryModal'
import { RoundColorLabel } from '@/components/game/RoundColorLabel'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useRoundForm } from '@/hooks/useRoundForm'
import { scoreCell, totalCell } from '@/lib/boardCells'
import { calculateAllScores, sumTeamScores } from '@/lib/calculations'
import { getEntities, getTeams, isCezaliSettings, isEsliGame } from '@/lib/gameTypes'
import { buildCezaliDetails } from '@/lib/roundDetails'
import { getRoundEntityScore } from '@/lib/statsUtils'
import { DEFAULT_SETTINGS, type Game, type RoundInput } from '@/types'

export function CezaliGameView({ recorder, game }: { recorder: GameRecorder; game: Game }) {
  const { rounds } = recorder
  const form = useRoundForm()
  const { editing } = form

  const esli = isEsliGame(game)
  const teams = esli ? getTeams(game) : []
  const entities = getEntities(game)
  const totals = entities.map((entity) =>
    rounds.reduce((sum, round) => sum + getRoundEntityScore(game, round, entity), 0)
  )

  const handleSave = async (input: RoundInput) => {
    const playerScores = calculateAllScores(
      input.playerResults,
      input.color,
      input.okeyThrown,
      input.doubleFinish,
      isCezaliSettings(game.settings) ? game.settings : DEFAULT_SETTINGS,
      input.fakeOkey ?? false
    )
    const fields = {
      color: input.color,
      okey_thrown: input.okeyThrown,
      double_finish: input.doubleFinish,
      fake_okey: input.fakeOkey ?? false,
      scores: esli ? sumTeamScores(teams, playerScores) : playerScores,
      details: buildCezaliDetails(input.noWinner ?? false, input.playerResults),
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
          const score = getRoundEntityScore(game, round, entity)
          const cell = scoreCell(score)
          return round.okey_thrown && score < 0 ? { ...cell, tone: 'text-gold' } : cell
        })
      }
      rowLabel={(round) => <RoundColorLabel round={round} />}
      totals={totals.map((total) => totalCell(total))}
      totalValues={totals}
      plannedRounds={game.total_rounds}
      onAddRound={form.openNew}
      onEditRound={form.openEdit}
    >
      <AnimatePresence>
        {form.open && (
          <RoundEntryModal
            key={form.key}
            game={game}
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
