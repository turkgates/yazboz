import { useState } from 'react'
import { useSaveLock } from '@/hooks/useSaveLock'
import { Sheet } from '@/components/ui/Sheet'
import type { Color, Game, Round, RoundInput, CezaliGameSettings } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'
import { getTeams, isCezaliSettings, isEsliGame } from '@/lib/gameTypes'
import type { PlayerRoundInput } from '@/lib/calculations'
import {
  calculateAllScores,
  deriveOkeyBurnType,
  getFakeOkeyLoserMultiplier,
  inferRoundInputFromScores,
} from '@/lib/calculations'
import {
  ColorPicker,
  ColumnChip,
  EntryColumns,
  EntryLayout,
  EntrySection,
  FinishedNote,
  GoingPairsChip,
  PointsInput,
  ToggleChip,
  WinnerStep,
  parsePoints,
} from '@/components/game/RoundEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'

interface RoundEntryModalProps {
  game: Game
  roundNumber: number
  editingRound: Round | null
  onSave: (input: RoundInput) => Promise<boolean>
  onClose: () => void
}

interface FormState {
  color: Color | null
  fakeOkey: boolean
  okeyThrown: boolean
  doubleFinish: boolean
  noWinner: boolean
  winner: string | null
  burned: Record<string, boolean>
  points: Record<string, string>
  pairs: Record<string, boolean>
  // Eski eşli eller yalnızca takım toplamı tutar, oyunculara bölünemez
  teamTotalOnly: boolean
}

function readRound(game: Game, round: Round | null, settings: CezaliGameSettings): FormState {
  const form: FormState = {
    color: round && !round.fake_okey ? round.color : null,
    fakeOkey: round?.fake_okey ?? false,
    okeyThrown: round?.okey_thrown ?? false,
    doubleFinish: round?.double_finish ?? false,
    noWinner: false,
    winner: null,
    burned: {},
    points: {},
    pairs: {},
    teamTotalOnly: false,
  }
  if (!round) return form

  const details = round.details?.kind === 'cezali' ? round.details : null
  const byPlayer = details && game.players.some((p) => p in details.players)

  if (details && byPlayer) {
    form.noWinner = details.no_winner
    for (const player of game.players) {
      const entry = details.players[player]
      if (!entry) continue
      if (entry.status === 'winner') form.winner = player
      form.burned[player] = entry.status === 'okey_burned'
      form.points[player] = entry.raw ? String(entry.raw) : ''
      form.pairs[player] = entry.pairs ?? false
    }
    return form
  }

  if (isEsliGame(game)) {
    form.noWinner = details?.no_winner ?? false
    form.teamTotalOnly = true
    return form
  }

  const inferred = inferRoundInputFromScores(round, game.players, settings)
  form.color = inferred.fakeOkey ? null : round.color
  form.fakeOkey = inferred.fakeOkey
  form.noWinner = inferred.noWinner
  form.winner = inferred.winner
  form.points = inferred.rawPoints
  for (const player of game.players) {
    form.burned[player] = inferred.playerStatuses[player] === 'okey_burned'
  }
  return form
}

export function RoundEntryModal({ game, roundNumber, editingRound, onSave, onClose }: RoundEntryModalProps) {
  const { saving, runSave } = useSaveLock()
  const settings: CezaliGameSettings = isCezaliSettings(game.settings) ? game.settings : DEFAULT_SETTINGS
  const teams = isEsliGame(game) ? getTeams(game) : []

  const [form, setForm] = useState(() => readRound(game, editingRound, settings))
  const update = (changes: Partial<FormState>) => setForm((prev) => ({ ...prev, ...changes }))
  const { color, fakeOkey, okeyThrown, doubleFinish, noWinner, winner, burned, points, pairs } = form

  const playerResults = game.players.map((player): PlayerRoundInput => {
    const hand = { rawPoints: parsePoints(points[player]), goingPairs: pairs[player] ?? false }
    if (noWinner) return { playerName: player, status: 'no_winner', ...hand }
    if (player === winner) return { playerName: player, status: 'winner' }
    if (burned[player]) {
      return {
        playerName: player,
        status: 'okey_burned',
        okeyBurnType: deriveOkeyBurnType(okeyThrown, doubleFinish),
      }
    }
    return { playerName: player, status: 'loser', ...hand }
  })

  const effectiveColor = color ?? 'black'
  const picked = noWinner || !!winner
  const missing = !fakeOkey && !color ? 'Okey rengini seç' : null
  const scores =
    picked && !missing
      ? calculateAllScores(playerResults, effectiveColor, okeyThrown, doubleFinish, settings, fakeOkey)
      : null

  const handleSave = () => {
    if (missing) return
    void runSave(() =>
      onSave({ color: effectiveColor, okeyThrown, doubleFinish, fakeOkey, noWinner, playerResults })
    )
  }

  const roundTitle = editingRound ? `${roundNumber}. eli düzelt` : `${roundNumber}. el`

  if (!picked) {
    return (
      <Sheet full title={roundTitle} onClose={onClose}>
        {form.teamTotalOnly && (
          <p className="text-gold text-sm">
            Bu el takım toplamı olarak girilmiş. Düzeltmek için biteni ve herkesin puanını tek tek gir.
          </p>
        )}
        <WinnerStep
          options={game.players.map((player) => ({ key: player, players: [player] }))}
          players={game.players}
          paired={teams.length > 0}
          onPick={(player) => update({ winner: player })}
          onNoWinner={() => update({ noWinner: true, okeyThrown: false, doubleFinish: false })}
        />
      </Sheet>
    )
  }

  const renderFields = (player: string) => {
    if (player === winner) return <FinishedNote />
    const isBurned = !noWinner && (burned[player] ?? false)
    return (
      <>
        {isBurned ? (
          <span className="h-14" />
        ) : (
          <>
            <PointsInput
              label={`${player} elinde kalan puan`}
              value={points[player] ?? ''}
              onChange={(value) => update({ points: { ...points, [player]: value } })}
            />
            <GoingPairsChip
              active={pairs[player] ?? false}
              onClick={() => update({ pairs: { ...pairs, [player]: !pairs[player] } })}
            />
          </>
        )}
        {!noWinner && (
          <ColumnChip
            label="Okeyi yaktı"
            active={isBurned}
            onClick={() => update({ burned: { ...burned, [player]: !isBurned } })}
          />
        )}
      </>
    )
  }

  return (
    <Sheet
      full
      title={noWinner ? 'Kimse bitmedi' : `${winner} bitti`}
      subtitle={roundTitle}
      onBack={() => update({ winner: null, noWinner: false })}
      onClose={() => !saving && onClose()}
      footer={<SaveButton saving={saving} missing={missing} onClick={handleSave} />}
    >
      <EntryLayout
        columns={
          <EntryColumns
            players={game.players}
            teams={teams}
            winners={winner ? [winner] : []}
            scores={scores}
            renderFields={renderFields}
          />
        }
      >
        <EntrySection title="Okey rengi">
          <ColorPicker
            color={color}
            fakeOkey={fakeOkey}
            onColor={(next) => update({ color: next, fakeOkey: false })}
            onFakeOkey={() => update({ color: null, fakeOkey: true })}
            multipliers={settings.colorMultipliers}
            fakeMultiplier={getFakeOkeyLoserMultiplier(false, false)}
          />
        </EntrySection>
        {winner && (
          <EntrySection title="Nasıl bitti?">
            <div className="flex gap-2">
              <ToggleChip label="Okey attı" active={okeyThrown} onClick={() => update({ okeyThrown: !okeyThrown })} />
              <ToggleChip
                label="Çiftten bitti"
                active={doubleFinish}
                onClick={() => update({ doubleFinish: !doubleFinish })}
              />
            </div>
          </EntrySection>
        )}
      </EntryLayout>
    </Sheet>
  )
}
