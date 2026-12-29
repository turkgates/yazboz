import { useState } from 'react'
import { ColumnChip, PointsInput, parsePoints } from '@/components/game/RoundEntryParts'
import { EntityColumns, type ScoreEntryProps } from '@/components/game/ScoreEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { useSaveLock } from '@/hooks/useSaveLock'
import { getEntities } from '@/lib/gameTypes'
import { getRoundTitle } from '@/lib/scoreGames'

export function SerbestEntryModal({ game, roundNumber, editingRound, onSave, onClose }: ScoreEntryProps) {
  const { saving, runSave } = useSaveLock()
  const entities = getEntities(game)
  const savedScore = (key: string) => editingRound?.scores[key] ?? 0
  const [points, setPoints] = useState<Record<string, string>>(() =>
    Object.fromEntries(entities.map((key) => [key, savedScore(key) ? String(Math.abs(savedScore(key))) : '']))
  )
  // iPhone'un sayı klavyesinde eksi tuşu yok, işaret ayrı düğmede
  const [negative, setNegative] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(entities.map((key) => [key, savedScore(key) < 0]))
  )

  const scores = Object.fromEntries(
    entities.map((key) => {
      const value = parsePoints(points[key])
      return [key, negative[key] && value > 0 ? -value : value]
    })
  )
  const isEmpty = entities.every((key) => points[key] === '')

  return (
    <Sheet
      full
      title={getRoundTitle(roundNumber, !!editingRound)}
      onClose={() => !saving && onClose()}
      footer={
        <SaveButton
          saving={saving}
          missing={isEmpty ? 'Puanları gir' : null}
          onClick={() =>
            void runSave(() =>
              onSave({
                scores,
                details: {
                  kind: 'serbest',
                  players: Object.fromEntries(entities.map((key) => [key, { points: scores[key] }])),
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
        renderFields={(key) => (
          <>
            <PointsInput
              label={`${key} puanı`}
              value={points[key]}
              onChange={(value) => setPoints((prev) => ({ ...prev, [key]: value }))}
            />
            <ColumnChip
              label="Eksi"
              active={negative[key]}
              onClick={() => setNegative((prev) => ({ ...prev, [key]: !prev[key] }))}
            />
          </>
        )}
      />
      <p className="text-muted text-sm text-center">Boş bırakılan 0 sayılır.</p>
    </Sheet>
  )
}
