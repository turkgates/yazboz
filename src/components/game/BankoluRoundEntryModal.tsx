import { useState } from 'react'
import { useSaveLock } from '@/hooks/useSaveLock'
import { Sheet } from '@/components/ui/Sheet'
import { buildBankoluDetails, type BankoluRoundDetails } from '@/lib/roundDetails'
import { DEFAULT_SETTINGS, type Color, type Game, type Round } from '@/types'
import { getTeams, isBankoluEsli, isCezaliSettings, teamLabel } from '@/lib/gameTypes'
import { playerIsBanko } from '@/lib/bankoluUtils'
import { sumTeamScores } from '@/lib/calculations'
import {
  BANKOLU_FAKE_MULTIPLIER,
  calculateBankoluScores,
  type BankoluRoundInput,
} from '@/lib/bankoluCalculations'
import {
  BankoBadge,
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

export interface BankoluRoundSavePayload {
  color: Color
  fakeOkey: boolean
  okeyThrown: boolean
  doubleFinish: boolean
  scores: Record<string, number>
  details: BankoluRoundDetails
}

interface Props {
  game: Game
  roundNumber: number
  bankos: string[]
  editingRound: Round | null
  onSave: (payload: BankoluRoundSavePayload) => Promise<boolean>
  onClose: () => void
}

interface FormState {
  color: Color | null
  fakeOkey: boolean
  okeyThrown: boolean
  doubleFinish: boolean
  // Teklide oyuncu adı, eşlide takım etiketi
  winner: string | null
  burned: Record<string, boolean>
  points: Record<string, string>
  pairs: Record<string, boolean>
  openers: Record<string, boolean>
}

function readRound(game: Game, round: Round | null, teams: string[][]): FormState {
  const form: FormState = {
    color: round && !round.fake_okey ? round.color : null,
    fakeOkey: round?.fake_okey ?? false,
    okeyThrown: round?.okey_thrown ?? false,
    doubleFinish: round?.double_finish ?? false,
    winner: null,
    burned: {},
    points: {},
    pairs: {},
    openers: {},
  }
  // Ham girişi olmayan eski ellerde yalnızca renk ve bitiş bilgisi doldurulur
  const details = round?.details?.kind === 'bankolu' ? round.details : null
  if (!details) return form

  for (const player of game.players) {
    const entry = details.players[player]
    if (!entry) continue
    if (entry.winner) {
      const team = teams.find((t) => t.includes(player))
      form.winner = team ? teamLabel(team) : player
    }
    form.burned[player] = entry.burned
    form.points[player] = !entry.winner && entry.raw ? String(entry.raw) : ''
    form.pairs[player] = entry.pairs ?? false
    form.openers[player] = entry.fake_opener
  }
  return form
}

export function BankoluRoundEntryModal({ game, roundNumber, bankos, editingRound, onSave, onClose }: Props) {
  const { saving, runSave } = useSaveLock()
  const settings = isCezaliSettings(game.settings) ? game.settings : DEFAULT_SETTINGS
  const esli = isBankoluEsli(game)
  const teams = esli ? getTeams(game) : []

  const [form, setForm] = useState(() => readRound(game, editingRound, teams))
  const update = (changes: Partial<FormState>) => setForm((prev) => ({ ...prev, ...changes }))
  const { color, fakeOkey, okeyThrown, doubleFinish, winner, burned, points, pairs, openers } = form

  const winners = teams.find((team) => teamLabel(team) === winner) ?? (winner ? [winner] : [])
  const missing = !fakeOkey && !color ? 'Okey rengini seç' : null

  const input: BankoluRoundInput = {
    color: fakeOkey ? 'fake' : (color ?? 'black'),
    okeyThrown,
    doubleFinish,
    players: game.players.map((name) => {
      const isWinner = winners.includes(name)
      const isBurned = !isWinner && (burned[name] ?? false)
      return {
        name,
        isBanko: playerIsBanko(name, bankos, game),
        isWinner,
        isFakeOkeyOpener: fakeOkey && (openers[name] ?? false),
        isOkeyBurned: isBurned,
        rawPoints: parsePoints(points[name]),
        goingPairs: !isWinner && !isBurned && (pairs[name] ?? false),
      }
    }),
  }
  const playerScores = !winner || missing ? null : calculateBankoluScores(input, settings.colorMultipliers)
  const scores = playerScores && esli ? sumTeamScores(teams, playerScores) : playerScores

  const handleSave = () => {
    if (missing || !scores) return
    void runSave(() =>
      onSave({
        color: color ?? 'black',
        fakeOkey,
        okeyThrown,
        doubleFinish,
        scores,
        details: buildBankoluDetails(input.players),
      })
    )
  }

  const roundTitle = editingRound ? `${roundNumber}. eli düzelt` : `${roundNumber}. el`
  const badge = (player: string) => playerIsBanko(player, bankos, game) && <BankoBadge />

  if (!winner) {
    return (
      <Sheet full title={roundTitle} onClose={onClose}>
        <WinnerStep
          title={esli ? 'Hangi takım bitti?' : 'Kim bitti?'}
          options={
            esli
              ? teams.map((team) => ({ key: teamLabel(team), players: team }))
              : game.players.map((player) => ({ key: player, players: [player] }))
          }
          players={game.players}
          badge={badge}
          onPick={(option) => update({ winner: option })}
        />
      </Sheet>
    )
  }

  const renderFields = (player: string) => {
    const isWinner = winners.includes(player)
    const isBurned = burned[player] ?? false
    return (
      <>
        {isWinner && <FinishedNote />}
        {!isWinner && isBurned && <span className="h-14" />}
        {!isWinner && !isBurned && (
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
        {!isWinner && (
          <ColumnChip
            label="Okeyi yaktı"
            active={isBurned}
            onClick={() => update({ burned: { ...burned, [player]: !isBurned } })}
          />
        )}
        {fakeOkey && (
          <ColumnChip
            label="Sahteyi açtı +100"
            active={openers[player] ?? false}
            onClick={() => update({ openers: { ...openers, [player]: !openers[player] } })}
          />
        )}
      </>
    )
  }

  return (
    <Sheet
      full
      title={`${winner} bitti`}
      subtitle={roundTitle}
      onBack={() => update({ winner: null })}
      onClose={() => !saving && onClose()}
      footer={<SaveButton saving={saving} missing={missing} onClick={handleSave} />}
    >
      <EntryLayout
        columns={
          <EntryColumns
            players={game.players}
            teams={teams}
            winners={winners}
            scores={playerScores}
            badge={badge}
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
            fakeMultiplier={BANKOLU_FAKE_MULTIPLIER}
          />
        </EntrySection>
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
      </EntryLayout>
    </Sheet>
  )
}
