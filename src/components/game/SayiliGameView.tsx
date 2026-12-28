import { useRef, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { GameShell } from '@/components/game/GameShell'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Sheet } from '@/components/ui/Sheet'
import type { GameRecorder } from '@/hooks/useGameRecorder'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import { scoreCell } from '@/lib/boardCells'
import {
  computeSayiliCurrentScores,
  getEntities,
  getIndicatorUsedThisEl,
  getSayiliFinishValue,
  getTeams,
  isEsliGame,
  type SayiliFinishType,
} from '@/lib/gameTypes'
import { buildSayiliDetails } from '@/lib/roundDetails'
import type { Game, Round, SayiliOkeySettings } from '@/types'

function scoreColor(score: number): string {
  if (score <= 0) return 'text-minus'
  return score <= 5 ? 'text-gold' : 'text-white'
}

type FinishTarget = { round: Round | null; entity: string; key: number }

export function SayiliGameView({ recorder, game }: { recorder: GameRecorder; game: Game }) {
  const { rounds } = recorder
  const [saving, setSaving] = useState(false)
  const [target, setTarget] = useState<FinishTarget | null>(null)
  const openCount = useRef(0)
  // Kapanışı süren pencerenin üstüne açılan yenisi onun seçimini devralmaz
  const openFinish = (round: Round | null, entity: string) =>
    setTarget({ round, entity, key: ++openCount.current })

  const settings = game.settings as SayiliOkeySettings
  const teams = isEsliGame(game) ? getTeams(game) : []
  const entities = getEntities(game)
  const currentScores = computeSayiliCurrentScores(game, rounds)
  const scores = entities.map((entity) => currentScores[entity])
  const indicatorUsed = getIndicatorUsedThisEl(rounds, entities)
  const isActive = game.status === 'active'

  // Gösterge ayrı satırdır ama el sayılmaz
  const elNumber = (round: Round) =>
    rounds.filter((r) => !r.is_indicator_only && r.round_number <= round.round_number).length
  const nextNumber = rounds.filter((r) => !r.is_indicator_only).length + 1

  const someoneFinished = (list: Round[]) =>
    Object.values(computeSayiliCurrentScores(game, list)).some((score) => score <= 0)

  const roundEntity = (round: Round) =>
    entities.find((entity) => (round.scores[entity] ?? 0) !== 0) ?? entities[0]

  const save = async (entity: string, drop: number, finish: SayiliFinishType | null, editing: Round | null) => {
    if (saving) return
    setSaving(true)
    const fields = {
      scores: Object.fromEntries(entities.map((e) => [e, e === entity ? -drop : 0])),
      okey_thrown: finish === 'okey' || finish === 'okey_double',
      double_finish: finish === 'double' || finish === 'okey_double',
      details: buildSayiliDetails(entity, drop, finish),
    }
    if (editing) {
      await recorder.updateRound(editing, fields)
    } else {
      await recorder.insertRound(
        {
          ...fields,
          color: 'black',
          fake_okey: false,
          indicator_players: finish ? [] : [entity],
          is_indicator_only: !finish,
        },
        { finishes: someoneFinished }
      )
    }
    setSaving(false)
  }

  const renderButtons = (entity: string) => {
    if (!isActive) return null
    const indicatorDisabled = saving || indicatorUsed[entity] || currentScores[entity] <= 1
    return (
      <div className="flex flex-col landscape:flex-row gap-1.5 w-full">
        <button
          type="button"
          disabled={saving}
          onClick={() => openFinish(null, entity)}
          className="flex-1 min-h-10 rounded-lg bg-accent active:bg-accent-hover text-white text-sm font-semibold"
        >
          Bitti
        </button>
        {settings.showIndicator && (
          <button
            type="button"
            aria-label={`${entity} gösterge`}
            onClick={() => void save(entity, settings.indicatorValue ?? 1, null, null)}
            disabled={indicatorDisabled}
            className="flex-1 min-h-10 rounded-lg bg-raised text-gold disabled:text-line-strong text-sm font-semibold"
          >
            ★ -{settings.indicatorValue ?? 1}
          </button>
        )}
      </div>
    )
  }

  return (
    <GameShell
      recorder={recorder}
      game={game}
      columns={entities.map((key, i) => ({ key, players: teams[i] ?? [key], extra: renderButtons(key) }))}
      cells={(round) =>
        entities.map((entity) => {
          const cell = scoreCell(round.scores[entity] ?? 0)
          return round.is_indicator_only && cell.text !== '0' ? { ...cell, tone: 'text-gold' } : cell
        })
      }
      rowLabel={(round) => (round.is_indicator_only ? <span className="text-gold">★</span> : elNumber(round))}
      totals={scores.map((score) => ({ text: String(score), tone: scoreColor(score) }))}
      totalValues={scores}
      canHideTotals={false}
      nextNumber={nextNumber}
      canEditRound={(round) => !round.is_indicator_only}
      onEditRound={(round) => openFinish(round, roundEntity(round))}
      onDeleteRound={(round) =>
        recorder.deleteRound(round, {
          reopen: !isActive && !someoneFinished(rounds.filter((r) => r.id !== round.id)),
        })
      }
      deleteReopens={(round) => !isActive && !someoneFinished(rounds.filter((r) => r.id !== round.id))}
      roundTitle={(round) =>
        round.is_indicator_only ? `${roundEntity(round)} göstergesi` : `${elNumber(round)}. el`
      }
    >
      <AnimatePresence>
        {target && (
          <FinishSheet
            key={target.key}
            settings={settings}
            columns={entities.map((key, i) => ({ key, players: teams[i] ?? [key] }))}
            players={game.players}
            remaining={(entity) => currentScores[entity] - (target.round?.scores[entity] ?? 0)}
            target={target}
            onSelect={(type, entity) => {
              setTarget(null)
              void save(entity, getSayiliFinishValue(settings, type), type, target.round)
            }}
            onClose={() => setTarget(null)}
          />
        )}
      </AnimatePresence>
    </GameShell>
  )
}

const FINISH_OPTIONS: { type: SayiliFinishType; label: string }[] = [
  { type: 'normal', label: 'Normal bitti' },
  { type: 'okey', label: 'Okey attı' },
  { type: 'double', label: 'Çiftten bitti' },
  { type: 'okey_double', label: 'Çiftten, okey atarak' },
]

function FinishSheet({
  settings,
  columns,
  players,
  remaining,
  target,
  onSelect,
  onClose,
}: {
  settings: SayiliOkeySettings
  columns: { key: string; players: string[] }[]
  players: string[]
  // Bu el sayılmadan önceki sayı
  remaining: (entity: string) => number
  target: FinishTarget
  onSelect: (type: SayiliFinishType, entity: string) => void
  onClose: () => void
}) {
  const { avatarOf } = useSavedPlayers({ refresh: false })
  const [entity, setEntity] = useState(target.entity)
  const editing = target.round !== null
  const currentType =
    target.round?.details?.kind === 'sayili'
      ? target.round.details.players[target.entity]?.finish
      : undefined
  const before = remaining(entity)

  // Kapanış animasyonu sırasında ikinci basış aynı eli yeniden göndermesin
  const selectedRef = useRef(false)
  const handleSelect = (type: SayiliFinishType) => {
    if (selectedRef.current) return
    selectedRef.current = true
    onSelect(type, entity)
  }

  return (
    <Sheet title={editing ? 'Eli düzelt' : 'Nasıl bitti?'} onClose={onClose}>
      <div className="flex justify-center gap-2">
        {columns
          .filter((column) => editing || column.key === entity)
          .map((column) => {
            const content = (
              <>
                <span className="flex">
                  {column.players.map((player, i) => (
                    <PlayerAvatar
                      key={player}
                      name={player}
                      avatarUrl={avatarOf(player)}
                      tone={players.indexOf(player)}
                      size={editing ? 60 : 104}
                      className={i > 0 ? '-ml-4 ring-4 ring-surface' : ''}
                    />
                  ))}
                </span>
                <span className={`max-w-full truncate font-semibold ${editing ? '' : 'text-xl'}`}>{column.key}</span>
              </>
            )
            return editing ? (
              <button
                key={column.key}
                type="button"
                aria-pressed={entity === column.key}
                onClick={() => setEntity(column.key)}
                className={`flex-1 min-w-0 px-1 pt-3 pb-2 rounded-2xl flex flex-col items-center gap-2 ${
                  entity === column.key ? 'bg-tile text-tile-ink' : 'bg-raised text-white'
                }`}
              >
                {content}
              </button>
            ) : (
              <div key={column.key} className="min-w-0 flex flex-col items-center gap-2 text-white">{content}</div>
            )
          })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {FINISH_OPTIONS.map((option) => {
          const drop = getSayiliFinishValue(settings, option.type)
          return (
            <button
              key={option.type}
              type="button"
              onClick={() => handleSelect(option.type)}
              className={`min-h-28 px-3 py-3 rounded-2xl bg-raised active:bg-line flex flex-col items-center justify-center gap-1 text-white ${
                currentType === option.type ? 'ring-2 ring-tile' : ''
              }`}
            >
              <span className="font-score font-bold text-4xl leading-none text-minus">-{drop}</span>
              <span className="font-medium text-center leading-tight mt-1">{option.label}</span>
              <span className="text-muted text-sm">
                {before} → {before - drop}
              </span>
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
