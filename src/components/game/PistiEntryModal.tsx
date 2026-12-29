import { useState } from 'react'
import { ToggleChip } from '@/components/game/RoundEntryParts'
import { EntityColumns, type ScoreEntryProps } from '@/components/game/ScoreEntryParts'
import { NumberStepper } from '@/components/ui/NumberStepper'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { useSaveLock } from '@/hooks/useSaveLock'
import { getEntities } from '@/lib/gameTypes'
import {
  calculatePistiScore,
  EMPTY_PISTI,
  getRoundTitle,
  PISTI_POINTS,
  PISTI_SUIT_COUNT,
  type PistiEntry,
} from '@/lib/scoreGames'

const SINGLES: { key: 'cards' | 'ten' | 'two'; label: string; missing: string }[] = [
  { key: 'cards', label: 'En çok kart', missing: 'en çok kart' },
  { key: 'ten', label: 'Karo 10', missing: 'karo 10' },
  { key: 'two', label: 'Sinek 2', missing: 'sinek 2' },
]

// max: bir elde en fazla kaç tane olabilir; as ve valede masadakilerin toplamı
const COUNTS: { key: 'aces' | 'jacks' | 'pistis' | 'jackPistis'; label: string; shared: boolean; max: number }[] = [
  { key: 'aces', label: 'As', shared: true, max: PISTI_SUIT_COUNT },
  { key: 'jacks', label: 'Vale', shared: true, max: PISTI_SUIT_COUNT },
  { key: 'pistis', label: 'Pişti', shared: false, max: 12 },
  { key: 'jackPistis', label: 'Vale piştisi', shared: false, max: 2 },
]

export function PistiEntryModal({ game, roundNumber, editingRound, onSave, onClose }: ScoreEntryProps) {
  const { saving, runSave } = useSaveLock()
  const entities = getEntities(game)
  const [active, setActive] = useState(entities[0])
  const [entries, setEntries] = useState<Record<string, PistiEntry>>(() => {
    const saved = editingRound?.details?.kind === 'pisti' ? editingRound.details.players : {}
    return Object.fromEntries(entities.map((key) => [key, { ...EMPTY_PISTI, ...saved[key] }]))
  })

  const entry = entries[active]
  const scores = Object.fromEntries(entities.map((key) => [key, calculatePistiScore(entries[key])]))
  const totalOf = (key: 'aces' | 'jacks') => entities.reduce((sum, entity) => sum + entries[entity][key], 0)

  // En çok kart, karo 10 ve sinek 2 tek kişidedir: birine yazılınca ötekinden düşer
  const toggleSingle = (key: 'cards' | 'ten' | 'two') =>
    setEntries((prev) =>
      Object.fromEntries(
        entities.map((entity) => [entity, { ...prev[entity], [key]: entity === active && !prev[entity][key] }])
      )
    )

  const undealt = [
    ...SINGLES.filter(({ key }) => !entities.some((entity) => entries[entity][key])).map((s) => s.missing),
    ...(['aces', 'jacks'] as const).flatMap((key) => {
      const left = PISTI_SUIT_COUNT - totalOf(key)
      return left > 0 ? [`${left} ${key === 'aces' ? 'as' : 'vale'}`] : []
    }),
  ]
  const isEmpty = Object.values(scores).every((score) => score === 0)

  return (
    <Sheet
      full
      title={getRoundTitle(roundNumber, !!editingRound)}
      onClose={() => !saving && onClose()}
      footer={
        <>
          {/* Kart eşitliğinde kimse yazmaz, bu yüzden eksik kalan kaydı engellemez */}
          {!isEmpty && undealt.length > 0 && (
            <p className="text-gold text-sm text-center mb-2">Kimseye yazılmadı: {undealt.join(', ')}</p>
          )}
          <SaveButton
            saving={saving}
            missing={isEmpty ? 'Puanları gir' : null}
            onClick={() => void runSave(() => onSave({ scores, details: { kind: 'pisti', players: entries } }))}
          />
        </>
      }
    >
      <div className="flex flex-col gap-5 wide:grid wide:grid-cols-2 wide:gap-6">
        <EntityColumns game={game} scores={scores} highlighted={[active]} onSelect={setActive} />
        <div>
          <p className="text-white text-lg font-semibold mb-3 truncate">{active} ne topladı?</p>
          <div className="flex gap-2">
            {SINGLES.map(({ key, label }) => (
              <ToggleChip key={key} label={label} active={entry[key]} onClick={() => toggleSingle(key)} />
            ))}
          </div>
          <div className="mt-2 divide-y divide-line/60">
            {COUNTS.map(({ key, label, shared, max }) => (
              <div key={key} className="flex items-center justify-between min-h-15">
                <span className="text-white font-medium">
                  {label}
                  <span className="text-muted text-sm font-normal ml-2">{PISTI_POINTS[key]} puan</span>
                </span>
                <NumberStepper
                  value={entry[key]}
                  min={0}
                  max={shared ? entry[key] + max - totalOf(key as 'aces' | 'jacks') : max}
                  onChange={(value) =>
                    setEntries((prev) => ({ ...prev, [active]: { ...prev[active], [key]: value } }))
                  }
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  )
}
