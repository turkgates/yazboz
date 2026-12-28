import { useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { PointsInput } from '@/components/game/RoundEntryParts'
import { SaveButton } from '@/components/ui/SaveButton'
import { Segmented } from '@/components/ui/Segmented'
import { Sheet } from '@/components/ui/Sheet'
import { OKEY_YUZBIR_MIN_OPEN_PAIRS, OKEY_YUZBIR_MIN_OPEN_POINTS } from '@/lib/101calculations'
import { useViewStore } from '@/stores/viewStore'

type OpenKind = 'per' | 'cift'

export function useOpenFloor(gameId: string, roundNumber: number) {
  const { openFloor, setOpenFloor } = useViewStore()
  const current =
    openFloor?.gameId === gameId && openFloor.roundNumber === roundNumber ? openFloor : null

  return {
    points: current?.points ?? OKEY_YUZBIR_MIN_OPEN_POINTS,
    pairs: current?.pairs ?? OKEY_YUZBIR_MIN_OPEN_PAIRS,
    raised: !!current,
    setFloor: (floor: { points: number; pairs: number } | null) =>
      setOpenFloor(floor && { gameId, roundNumber, ...floor }),
  }
}

export function OpenFloorBar({ gameId, roundNumber }: { gameId: string; roundNumber: number }) {
  const floor = useOpenFloor(gameId, roundNumber)
  const [open, setOpen] = useState(false)
  const [kind, setKind] = useState<OpenKind>('per')
  const [value, setValue] = useState('')

  const min = kind === 'per' ? floor.points : floor.pairs
  const opened = parseInt(value, 10) || 0
  const missing = opened < min ? `En az ${min} ${kind === 'per' ? 'puan' : 'çift'} olmalı` : null

  const handleSave = () => {
    if (missing) return
    floor.setFloor({
      points: kind === 'per' ? opened + 1 : floor.points,
      pairs: kind === 'cift' ? opened + 1 : floor.pairs,
    })
    setOpen(false)
    setValue('')
  }

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <p className="text-soft text-sm">
          Açılış en az{' '}
          <span className="text-white font-semibold">
            {floor.points} puan, {floor.pairs} çift
          </span>
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="h-10 px-4 rounded-xl bg-raised text-white text-sm font-medium shrink-0"
        >
          Biri açtı
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <Sheet
            title="Kaçla açtı?"
            onClose={() => setOpen(false)}
            footer={<SaveButton saving={false} missing={missing} onClick={handleSave} />}
          >
            <Segmented
              options={[
                { value: 'per' as OpenKind, label: 'Perle' },
                { value: 'cift' as OpenKind, label: 'Çiftle' },
              ]}
              value={kind}
              onChange={(next) => {
                setKind(next)
                setValue('')
              }}
            />
            <div className="grid grid-cols-[1fr_7rem] items-center gap-4">
              <p className="text-soft text-sm">
                Bu elde sonra açan bundan en az 1 fazlasıyla açar. Yeni elde baraj başa döner.
              </p>
              <PointsInput
                label={kind === 'per' ? 'Açılış puanı' : 'Çift sayısı'}
                placeholder={String(min)}
                value={value}
                onChange={setValue}
              />
            </div>
            {floor.raised && (
              <button
                type="button"
                onClick={() => {
                  floor.setFloor(null)
                  setOpen(false)
                }}
                className="w-full h-12 rounded-xl text-soft font-medium"
              >
                Barajı başa al
              </button>
            )}
          </Sheet>
        )}
      </AnimatePresence>
    </>
  )
}
