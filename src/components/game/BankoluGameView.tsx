import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import {
  BankoluRoundEntryModal,
  type BankoluRoundSavePayload,
} from '@/components/game/BankoluRoundEntryModal'
import { GameShell } from '@/components/game/GameShell'
import { RoundColorLabel } from '@/components/game/RoundColorLabel'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useRoundForm } from '@/hooks/useRoundForm'
import {
  applyBankoToHistory,
  getBankoEntities,
  getBankoHistory,
  getForcedBankos,
  removeRoundFromBankoHistory,
} from '@/lib/bankoluUtils'
import { scoreCell, totalCell } from '@/lib/boardCells'
import { getTeams, isBankoluEsli } from '@/lib/gameTypes'
import { getRoundEntityScore } from '@/lib/statsUtils'
import type { Game, Round } from '@/types'

export function BankoluGameView({ recorder, game }: { recorder: GameRecorder; game: Game }) {
  const { rounds } = recorder
  const [selectedBankos, setSelectedBankos] = useState<string[]>([])
  const form = useRoundForm()
  const { editing } = form

  const teams = isBankoluEsli(game) ? getTeams(game) : []
  const entities = getBankoEntities(game)
  const roundNumber = rounds.length + 1
  const canBanko = game.status === 'active' && rounds.length < game.total_rounds
  const history = getBankoHistory(game)
  // Hiç banko dememiş olan son elde kendiliğinden bankodur
  const forcedBankos = canBanko ? getForcedBankos(game, roundNumber) : []
  const bankos = [...new Set([...selectedBankos, ...forcedBankos])]
  const totals = entities.map((entity) =>
    rounds.reduce((sum, round) => sum + getRoundEntityScore(game, round, entity), 0)
  )

  const toggleBanko = (entity: string) =>
    setSelectedBankos((prev) =>
      prev.includes(entity) ? prev.filter((e) => e !== entity) : [...prev, entity]
    )

  const handleSave = async (payload: BankoluRoundSavePayload) => {
    const fields = {
      color: payload.color,
      okey_thrown: payload.okeyThrown,
      double_finish: payload.doubleFinish,
      fake_okey: payload.fakeOkey,
      scores: payload.scores,
      details: payload.details,
    }
    // Bankocular elin kendisinde kayıtlıdır: düzeltmede değişmez, banko geçmişi de aynı kalır
    const saved = editing
      ? await recorder.updateRound(editing, fields)
      : await recorder.insertRound(
          { ...fields, banko_players: bankos },
          {
            gameUpdates: { banko_history: applyBankoToHistory(history, bankos, roundNumber) },
            finishes: (all) => all.length >= game.total_rounds,
          }
        )
    if (saved) {
      form.close()
      if (!editing) setSelectedBankos([])
    }
    return saved
  }

  const handleDelete = async (round: Round) => {
    await recorder.deleteRound(round, {
      gameUpdates: { banko_history: removeRoundFromBankoHistory(history, round.round_number) },
    })
    setSelectedBankos([])
  }

  const renderBankoButton = (entity: string) => {
    if (!canBanko) return null
    const active = bankos.includes(entity)
    const used = (history[entity]?.length ?? 0) > 0
    return (
      <button
        type="button"
        aria-pressed={active}
        aria-label={used && !active ? `${entity} banko dedi` : `${entity} banko`}
        onClick={() => toggleBanko(entity)}
        disabled={(used && !active) || forcedBankos.includes(entity)}
        className={`h-9 px-3 rounded-lg text-sm font-semibold max-w-full truncate ${
          active ? 'bg-accent text-white' : used ? 'text-muted' : 'bg-raised text-white'
        }`}
      >
        {used && !active ? 'Banko ✓' : 'Banko'}
      </button>
    )
  }

  return (
    <GameShell
      recorder={recorder}
      game={game}
      columns={entities.map((key, i) => ({
        key,
        players: teams[i] ?? [key],
        extra: renderBankoButton(key),
      }))}
      cells={(round) =>
        entities.map((entity) =>
          scoreCell(
            getRoundEntityScore(game, round, entity),
            round.banko_players?.includes(entity) ? 'Banko' : undefined
          )
        )
      }
      rowLabel={(round) => <RoundColorLabel round={round} />}
      totals={totals.map((total) => totalCell(total))}
      totalValues={totals}
      plannedRounds={game.total_rounds}
      onAddRound={form.openNew}
      onEditRound={form.openEdit}
      onDeleteRound={handleDelete}
    >
      <AnimatePresence>
        {form.open && (
          <BankoluRoundEntryModal
            key={form.key}
            game={game}
            roundNumber={editing ? editing.round_number : roundNumber}
            bankos={editing ? (editing.banko_players ?? []) : bankos}
            editingRound={editing}
            onSave={handleSave}
            onClose={form.close}
          />
        )}
      </AnimatePresence>
    </GameShell>
  )
}
