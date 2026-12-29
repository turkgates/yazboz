import { useState } from 'react'
import {
  CountField,
  EntityColumns,
  RemainingChip,
  type ScoreEntryProps,
} from '@/components/game/ScoreEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { useSaveLock } from '@/hooks/useSaveLock'
import {
  calculateKingScores,
  describeKingPoints,
  getKingContract,
  getRoundTitle,
  KING_CONTRACTS,
  sumCounts,
  type KingContract,
} from '@/lib/scoreGames'

export function KingEntryModal({ game, rounds, roundNumber, editingRound, onSave, onClose }: ScoreEntryProps) {
  const { saving, runSave } = useSaveLock()
  const saved = editingRound?.details?.kind === 'king' ? editingRound.details : null
  const [contract, setContract] = useState<KingContract | null>(saved?.contract ?? null)
  const [counts, setCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(game.players.map((player) => [player, saved?.players[player]?.count ?? 0]))
  )
  const roundTitle = getRoundTitle(roundNumber, !!editingRound)

  if (!contract) {
    const playedCount = (key: KingContract) =>
      rounds.filter((r) => r.id !== editingRound?.id && r.details?.kind === 'king' && r.details.contract === key).length
    return (
      <Sheet full title={roundTitle} onClose={onClose}>
        <div className="flex-1 min-h-0 flex flex-col gap-4 pb-2">
          <p className="text-white text-2xl wide:text-xl font-semibold text-center">Ne oynandı?</p>
          <div className="flex-1 min-h-0 grid grid-cols-2 wide:grid-cols-4 gap-2.5 auto-rows-[minmax(4.5rem,7.5rem)] content-center">
            {KING_CONTRACTS.map((info) => {
              const { key, label } = info
              const left = info.limit - playedCount(key)
              return (
                <button
                  key={key}
                  type="button"
                  disabled={left <= 0}
                  onClick={() => {
                    setContract(key)
                    setCounts(Object.fromEntries(game.players.map((player) => [player, 0])))
                  }}
                  className={`rounded-3xl bg-raised active:bg-tile active:text-tile-ink disabled:opacity-40 text-white flex flex-col items-center justify-center gap-0.5 ${
                    key === 'koz' ? 'col-span-2' : ''
                  }`}
                >
                  <span className="text-xl font-semibold">{label}</span>
                  <span className="text-soft text-sm">{describeKingPoints(info)}</span>
                  <span className="text-muted text-sm">{left > 0 ? `${left} kez kaldı` : 'Bitti'}</span>
                </button>
              )
            })}
          </div>
        </div>
      </Sheet>
    )
  }

  const info = getKingContract(contract)
  const { label, unit, count } = info
  const remaining = count - sumCounts(counts)
  const scores = calculateKingScores(contract, counts)
  const setCount = (player: string, value: number) => setCounts((prev) => ({ ...prev, [player]: value }))

  return (
    <Sheet
      full
      title={label}
      subtitle={`${roundTitle}, ${describeKingPoints(info)}`}
      onBack={() => setContract(null)}
      onClose={() => !saving && onClose()}
      footer={
        <SaveButton
          saving={saving}
          missing={remaining > 0 ? `${remaining} ${unit} daha yaz` : null}
          onClick={() =>
            void runSave(() =>
              onSave({
                scores,
                details: {
                  kind: 'king',
                  contract,
                  players: Object.fromEntries(game.players.map((player) => [player, { count: counts[player] }])),
                },
              })
            )
          }
        />
      }
    >
      <EntityColumns
        game={game}
        scores={scores}
        renderFields={(player) => (
          <>
            <CountField
              label={player}
              unit={unit}
              value={counts[player]}
              remaining={remaining}
              onChange={(value) => setCount(player, value)}
            />
            <RemainingChip remaining={remaining} onClick={() => setCount(player, counts[player] + remaining)} />
          </>
        )}
      />
    </Sheet>
  )
}
