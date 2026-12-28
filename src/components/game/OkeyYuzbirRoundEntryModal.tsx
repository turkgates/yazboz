import { useState } from 'react'
import { useSaveLock } from '@/hooks/useSaveLock'
import { Sheet } from '@/components/ui/Sheet'
import type { Game, Round } from '@/types'
import { getTeams, isEsliGame } from '@/lib/gameTypes'
import { read101Player } from '@/lib/roundDetails'
import {
  OKEY_YUZBIR_FINISH_MULTIPLIERS,
  calculate101Scores,
  getFinishStyle,
  getFinishType,
  isOkeyFinish,
  type OkeyYuzbirFinishStyle,
  type OkeyYuzbirFinishType,
  type OkeyYuzbirOpening,
  type OkeyYuzbirPlayerInput,
} from '@/lib/101calculations'
import {
  ColumnChip,
  ColumnNote,
  EntryColumns,
  EntryLayout,
  EntrySection,
  FinishedNote,
  PointsInput,
  ToggleChip,
  WinnerStep,
  parsePoints,
} from '@/components/game/RoundEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'
import { Segmented } from '@/components/ui/Segmented'

const MAX_PENALTIES = 9
const MAX_OKEYS = 2

const OPENINGS: { value: OkeyYuzbirOpening; label: string }[] = [
  { value: 'none', label: 'Açmadı' },
  { value: 'per', label: 'Açtı' },
  { value: 'cift', label: 'Çift açtı' },
]

export interface OkeyYuzbirRoundInput {
  players: OkeyYuzbirPlayerInput[]
  // null: kimse bitmedi
  finish: OkeyYuzbirFinishType | null
}

interface Props {
  game: Game
  roundNumber: number
  editingRound: Round | null
  onSave: (input: OkeyYuzbirRoundInput) => Promise<boolean>
  onClose: () => void
}

interface PlayerForm {
  opening: OkeyYuzbirOpening
  tileSum: string
  okeys: number
  penalties: number
}

interface FormState {
  winner: string | null
  noWinner: boolean
  style: OkeyYuzbirFinishStyle
  okeyThrown: boolean
  players: Record<string, PlayerForm>
  // Eski eşli eller yalnızca takım toplamı tutar, oyunculara bölünemez
  teamTotalOnly: boolean
}

const EMPTY_PLAYER: PlayerForm = { opening: 'none', tileSum: '', okeys: 0, penalties: 0 }

function readRound(game: Game, round: Round | null): FormState {
  const form: FormState = {
    winner: null,
    noWinner: false,
    style: 'per',
    okeyThrown: false,
    players: Object.fromEntries(game.players.map((p) => [p, EMPTY_PLAYER])),
    teamTotalOnly: false,
  }
  if (!round) return form

  const details = round.details?.kind === '101' ? round.details : null
  if (!details) {
    form.teamTotalOnly = isEsliGame(game)
    return form
  }

  form.noWinner = details.no_winner ?? false
  const finish = Object.values(details.players).find((p) => p.winner)?.finish ?? 'normal'
  form.style = getFinishStyle(finish)
  form.okeyThrown = isOkeyFinish(finish)
  form.teamTotalOnly = !game.players.some((p) => p in details.players)

  for (const name of game.players) {
    const entry = details.players[name]
    if (!entry) continue
    const player = read101Player(name, entry)
    if (player.isWinner) form.winner = name
    form.players[name] = {
      opening: player.isWinner ? 'none' : player.opening,
      tileSum: player.tileSum ? String(player.tileSum) : '',
      okeys: player.okeysInHand,
      penalties: player.penalties,
    }
  }
  return form
}

export function OkeyYuzbirRoundEntryModal({ game, roundNumber, editingRound, onSave, onClose }: Props) {
  const { saving, runSave } = useSaveLock()
  const teams = isEsliGame(game) ? getTeams(game) : []

  const [form, setForm] = useState(() => readRound(game, editingRound))
  const update = (changes: Partial<FormState>) => setForm((prev) => ({ ...prev, ...changes }))
  const updatePlayer = (name: string, changes: Partial<PlayerForm>) =>
    setForm((prev) => ({
      ...prev,
      players: { ...prev.players, [name]: { ...prev.players[name], ...changes } },
    }))

  const { winner, noWinner, style, okeyThrown } = form
  const finish = winner ? getFinishType(style, okeyThrown) : null
  const multiplier = finish ? OKEY_YUZBIR_FINISH_MULTIPLIERS[finish] : 1
  const winnersPartner = winner
    ? teams.find((team) => team.includes(winner))?.find((p) => p !== winner)
    : undefined

  const inputs = game.players.map((name): OkeyYuzbirPlayerInput => {
    const player = form.players[name]
    const opened = player.opening !== 'none' && name !== winner
    return {
      playerName: name,
      isWinner: name === winner,
      opening: name === winner ? 'none' : player.opening,
      tileSum: opened ? parsePoints(player.tileSum) : 0,
      okeysInHand: opened ? player.okeys : 0,
      penalties: player.penalties,
    }
  })

  const picked = noWinner || !!winner
  const scores = picked ? calculate101Scores(inputs, finish, teams) : null

  const handleSave = () => void runSave(() => onSave({ players: inputs, finish }))

  const roundTitle = editingRound ? `${roundNumber}. eli düzelt` : `${roundNumber}. el`

  if (!picked) {
    return (
      <Sheet full title={roundTitle} onClose={onClose}>
        {form.teamTotalOnly && (
          <p className="text-gold text-sm">
            Bu el takım toplamı olarak girilmiş. Düzeltmek için biteni ve herkesin durumunu tek tek gir.
          </p>
        )}
        <WinnerStep
          options={game.players.map((player) => ({ key: player, players: [player] }))}
          players={game.players}
          paired={teams.length > 0}
          onPick={(player) => update({ winner: player })}
          onNoWinner={() => update({ noWinner: true })}
        />
      </Sheet>
    )
  }

  const renderFields = (name: string) => {
    const player = form.players[name]
    const opened = player.opening !== 'none'
    const handCounts = name !== winner && name !== winnersPartner
    return (
      <>
        {name === winner && <FinishedNote />}
        {name === winnersPartner && <ColumnNote>Eşi bitti, eli silinir</ColumnNote>}
        {handCounts && (
          <div className="w-full grid gap-1 p-1 bg-page rounded-xl">
            {OPENINGS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={player.opening === option.value}
                onClick={() => updatePlayer(name, { opening: option.value })}
                className={`h-10 rounded-lg text-[13px] font-medium ${
                  player.opening === option.value ? 'bg-tile text-tile-ink' : 'text-soft'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
        {handCounts && opened && (
          <>
            <PointsInput
              label={`${name} elinde kalan`}
              placeholder="Kalan"
              value={player.tileSum}
              onChange={(tileSum) => updatePlayer(name, { tileSum })}
            />
            {/* Her dokunuş bir okey ekler, sınırdan sonra başa döner */}
            <ColumnChip
              label={player.okeys ? `${player.okeys} okey kaldı` : 'Okey kaldı'}
              active={player.okeys > 0}
              onClick={() => updatePlayer(name, { okeys: (player.okeys + 1) % (MAX_OKEYS + 1) })}
            />
          </>
        )}
        <ColumnChip
          label={player.penalties > 1 ? `${player.penalties} × 101 ceza` : '101 ceza'}
          active={player.penalties > 0}
          onClick={() => updatePlayer(name, { penalties: Math.min(MAX_PENALTIES, player.penalties + 1) })}
        />
        {player.penalties > 0 && (
          <ColumnChip
            label={player.penalties > 1 ? 'Bir ceza sil' : 'Cezayı sil'}
            onClick={() => updatePlayer(name, { penalties: player.penalties - 1 })}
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
      footer={<SaveButton saving={saving} missing={null} onClick={handleSave} />}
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
        {winner && (
          <EntrySection title="Nasıl bitti?">
            <div className="space-y-2">
              <Segmented
                options={[
                  { value: 'per' as OkeyYuzbirFinishStyle, label: 'Normal' },
                  { value: 'cift' as OkeyYuzbirFinishStyle, label: 'Çiftten' },
                  { value: 'elden' as OkeyYuzbirFinishStyle, label: 'Elden' },
                ]}
                value={style}
                onChange={(next) => update({ style: next })}
              />
              <div className="flex">
                <ToggleChip label="Okey attı" active={okeyThrown} onClick={() => update({ okeyThrown: !okeyThrown })} />
              </div>
              {multiplier > 1 && (
                <p className="text-soft text-sm">
                  Elde kalanlar ve açmama cezası ×{multiplier} yazılır, 101 cezaları katlanmaz.
                </p>
              )}
            </div>
          </EntrySection>
        )}
        <p className="text-muted text-sm">
          101 ceza: yanlış açma, işlek taş atma, bitirmeden okey atma, yandan alıp açamama.
        </p>
      </EntryLayout>
    </Sheet>
  )
}
