import { useState } from 'react'
import { ColumnNote, EntrySection, WinnerStep } from '@/components/game/RoundEntryParts'
import {
  CountField,
  EntityColumns,
  RemainingChip,
  type ScoreEntryProps,
} from '@/components/game/ScoreEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'
import { Sheet } from '@/components/ui/Sheet'
import { useSaveLock } from '@/hooks/useSaveLock'
import { getColumns, getScoreSettings } from '@/lib/gameTypes'
import {
  BATAK_MIN_BID,
  calculateBatakScores,
  getBatakTricks,
  getRoundTitle,
  sumCounts,
  type BatakEntry,
} from '@/lib/scoreGames'

type Step = 'bidder' | 'bids' | 'tricks'

export function BatakEntryModal({ game, roundNumber, editingRound, onSave, onClose }: ScoreEntryProps) {
  const { saving, runSave } = useSaveLock()
  const columns = getColumns(game)
  const entities = columns.map((column) => column.key)
  const everyoneBids = getScoreSettings(game)?.batakVariant === 'koz_maca'
  const trickCount = getBatakTricks(game.players.length)

  const saved = editingRound?.details?.kind === 'batak' ? editingRound.details.players : null
  const readSaved = (read: (entry: BatakEntry) => number | undefined) =>
    Object.fromEntries(entities.map((key) => [key, (saved?.[key] && read(saved[key])) ?? 0]))

  const [step, setStep] = useState<Step>(everyoneBids ? 'bids' : saved ? 'tricks' : 'bidder')
  // İhalelide yalnızca ihaleyi alanın sözü sıfırdan büyüktür
  const [bids, setBids] = useState(() => readSaved((entry) => entry.bid))
  const [bidder, setBidder] = useState<string | null>(
    () => (!everyoneBids && entities.find((key) => saved?.[key]?.bid !== undefined)) || null
  )
  const [tricks, setTricks] = useState(() => readSaved((entry) => entry.tricks))

  const roundTitle = getRoundTitle(roundNumber, !!editingRound)
  const remaining = trickCount - sumCounts(tricks)
  const setTrick = (key: string, value: number) => setTricks((prev) => ({ ...prev, [key]: value }))

  if (step === 'bidder') {
    return (
      <Sheet full title={roundTitle} onClose={onClose}>
        <WinnerStep
          title="İhaleyi kim aldı?"
          options={columns}
          players={game.players}
          onPick={(key) => {
            // Söz, ihaleyi alanla birlikte taşınır
            setBids(Object.fromEntries(entities.map((e) => [e, e === key ? sumCounts(bids) : 0])))
            setBidder(key)
            setStep('tricks')
          }}
        />
      </Sheet>
    )
  }

  if (step === 'bids') {
    const allBid = entities.every((key) => bids[key] > 0)
    return (
      <Sheet
        full
        title="Kaç el dediler?"
        subtitle={roundTitle}
        onClose={onClose}
        footer={
          <button
            type="button"
            disabled={!allBid}
            onClick={() => setStep('tricks')}
            className="w-full h-14 wide:h-11 bg-accent active:bg-accent-hover disabled:bg-raised disabled:text-soft text-white text-lg font-semibold rounded-2xl"
          >
            {allBid ? 'Devam' : 'Herkesin sözünü gir'}
          </button>
        }
      >
        <EntityColumns
          game={game}
          renderFields={(key) => (
            <CountField
              label={`${key} sözü`}
              unit="el"
              value={bids[key]}
              remaining={trickCount - bids[key]}
              onChange={(value) => setBids((prev) => ({ ...prev, [key]: value }))}
            />
          )}
        />
      </Sheet>
    )
  }

  const hasBid = !bidder || bids[bidder] > 0
  const entries: Record<string, BatakEntry> = Object.fromEntries(
    entities.map((key) => [key, { ...(everyoneBids || key === bidder ? { bid: bids[key] } : {}), tricks: tricks[key] }])
  )
  // Eller tamamlanmadan puan yazılmaz: herkes batmış görünürdü
  const scores = hasBid && remaining === 0 ? calculateBatakScores(entries) : null
  const missing = !hasBid ? 'Kaç dediğini seç' : remaining > 0 ? `${remaining} el daha yaz` : null

  return (
    <Sheet
      full
      title={bidder ? `${bidder} aldı` : 'Kaç el aldılar?'}
      subtitle={roundTitle}
      onBack={() => setStep(everyoneBids ? 'bids' : 'bidder')}
      onClose={() => !saving && onClose()}
      footer={
        <SaveButton
          saving={saving}
          missing={missing}
          onClick={() => {
            if (!scores) return
            void runSave(() => onSave({ scores, details: { kind: 'batak', players: entries } }))
          }}
        />
      }
    >
      {bidder && (
        <EntrySection title="Kaç dedi?">
          <div className="grid grid-cols-5 wide:grid-cols-10 gap-2">
            {Array.from({ length: trickCount - BATAK_MIN_BID + 1 }, (_, i) => i + BATAK_MIN_BID).map((bid) => (
              <button
                key={bid}
                type="button"
                aria-pressed={bids[bidder] === bid}
                onClick={() => setBids((prev) => ({ ...prev, [bidder]: bid }))}
                className={`h-12 wide:h-11 rounded-xl font-score font-semibold text-xl ${
                  bids[bidder] === bid ? 'bg-tile text-tile-ink' : 'bg-raised text-white active:bg-line'
                }`}
              >
                {bid}
              </button>
            ))}
          </div>
        </EntrySection>
      )}
      <section>
        {bidder && <p className="text-white font-semibold mb-2">Kaç el aldılar?</p>}
        <EntityColumns
          game={game}
          scores={scores}
          highlighted={bidder ? [bidder] : []}
          renderFields={(key) => (
            <>
              {everyoneBids && <ColumnNote>{bids[key]} dedi</ColumnNote>}
              <CountField
                label={key}
                unit="el"
                value={tricks[key]}
                remaining={remaining}
                onChange={(value) => setTrick(key, value)}
              />
              <RemainingChip remaining={remaining} onClick={() => setTrick(key, tricks[key] + remaining)} />
            </>
          )}
        />
      </section>
    </Sheet>
  )
}
