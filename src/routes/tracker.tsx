import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { getLocalSession } from '@/lib/supabase'
import { OkeyTile, type OkeyTileColor } from '@/components/OkeyTile'
import { PageHeader } from '@/components/layout/PageHeader'
import { ConfirmDialog } from '@/components/ui/Sheet'

export const Route = createFileRoute('/tracker')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: TrackerPage,
})

const STORAGE_KEY = 'okey-tracker-state'

type TileState = 0 | 1 | 2

interface TrackerData {
  black: TileState[]
  red: TileState[]
  yellow: TileState[]
  green: TileState[]
  fake: TileState
}

const COLORS: { key: keyof Omit<TrackerData, 'fake'>; tileColor: OkeyTileColor; label: string }[] = [
  { key: 'black', tileColor: 'black', label: 'Siyah' },
  { key: 'red', tileColor: 'red', label: 'Kırmızı' },
  { key: 'yellow', tileColor: 'yellow', label: 'Sarı' },
  { key: 'green', tileColor: 'blue', label: 'Mavi' },
]

const TOTAL_TILES = 106

function createInitialData(): TrackerData {
  const row = () => Array.from({ length: 13 }, () => 0 as TileState)
  return { black: row(), red: row(), yellow: row(), green: row(), fake: 0 }
}

function migrateFakeState(val: unknown): TileState {
  if (typeof val === 'number' && val >= 0 && val <= 2) return val as TileState
  if (Array.isArray(val)) {
    const arr = val as TileState[]
    if (arr.some((s) => s >= 2)) return 2
    if (arr.some((s) => s >= 1)) return 1
  }
  return 0
}

function migrateData(raw: unknown): TrackerData {
  const initial = createInitialData()
  if (!raw || typeof raw !== 'object') return initial

  const data = raw as Record<string, unknown>
  const result = { ...initial }

  for (const key of ['black', 'red', 'yellow', 'green'] as const) {
    const val = data[key]
    if (Array.isArray(val)) {
      if (Array.isArray(val[0])) {
        result[key] = (val[0] as TileState[]).slice(0, 13)
        while (result[key].length < 13) result[key].push(0)
      } else if (val.length === 13) {
        result[key] = val as TileState[]
      }
    }
  }

  result.fake = migrateFakeState(data.fake)
  return result
}

function loadData(): TrackerData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return migrateData(JSON.parse(raw))
  } catch {}
  return createInitialData()
}

function saveData(data: TrackerData) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function nextState(current: TileState): TileState {
  return ((current + 1) % 3) as TileState
}

function TrackerPage() {
  const [data, setData] = useState<TrackerData>(createInitialData)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    setData(loadData())
  }, [])

  const update = (newData: TrackerData) => {
    setData(newData)
    saveData(newData)
  }

  const cycleTile = (colorKey: keyof Omit<TrackerData, 'fake'>, num: number) => {
    const next = { ...data, [colorKey]: [...data[colorKey]] }
    next[colorKey][num] = nextState(next[colorKey][num])
    update(next)
  }

  const cycleFake = () => {
    update({ ...data, fake: nextState(data.fake) })
  }

  const seen = [...COLORS.flatMap(({ key }) => data[key]), data.fake].reduce<number>((sum, n) => sum + n, 0)

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="Taş takibi" wide>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          disabled={seen === 0}
          className="h-11 px-3 text-accent-bright disabled:text-muted font-medium"
        >
          Sıfırla
        </button>
      </PageHeader>

      <div className="flex-1 px-4 pb-10 wide:pb-3 max-w-lg wide:max-w-none mx-auto w-full flex flex-col gap-5 wide:gap-2.5 wide:px-safe">
        <p className="text-soft">
          Çıkan taşa dokun, ikinci dokunuş eşini de düşer. Kalan:{' '}
          <span className="text-white font-semibold">{TOTAL_TILES - seen}</span>
        </p>
        {COLORS.map(({ key, tileColor, label }) => (
          <section key={key} aria-label={label} className="grid grid-cols-7 wide:grid-cols-13 gap-x-1.5 gap-y-2">
            {data[key].map((status, i) => (
              <OkeyTile key={i} number={i + 1} color={tileColor} status={status} onClick={() => cycleTile(key, i)} />
            ))}
          </section>
        ))}
        <section aria-label="Sahte okey" className="grid grid-cols-7 wide:grid-cols-13 items-center gap-x-1.5">
          <OkeyTile number={null} color="red" status={data.fake} onClick={cycleFake} />
          <span className="col-span-5 pl-2 text-soft">Sahte okey</span>
        </section>
      </div>

      <AnimatePresence>
        {confirmReset && (
          <ConfirmDialog
            message="Bütün taşlar geri dönsün mü?"
            confirmLabel="Sıfırla"
            onCancel={() => setConfirmReset(false)}
            onConfirm={() => {
              update(createInitialData())
              setConfirmReset(false)
            }}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
