import { createFileRoute, redirect } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { getLocalSession } from '@/lib/supabase'
import { Segmented } from '@/components/ui/Segmented'
import { PageHeader } from '@/components/layout/PageHeader'
import { DiceFace } from '@/components/DiceFace'

export const Route = createFileRoute('/dice')({
  beforeLoad: async () => {
    const session = await getLocalSession()
    if (!session) throw redirect({ to: '/auth' })
  },
  component: DicePage,
})

const STORAGE_KEY = 'dice-history'
const MAX_HISTORY = 10

interface DiceHistoryEntry {
  values: number[]
  timestamp: number
}

function loadHistory(): DiceHistoryEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as DiceHistoryEntry[]
    return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : []
  } catch {
    return []
  }
}

function saveHistory(entries: DiceHistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)))
}

const toFace = (value: number) => Math.max(1, Math.min(6, value)) as 1 | 2 | 3 | 4 | 5 | 6

function DicePage() {
  const [zarSayisi, setZarSayisi] = useState<1 | 2>(1)
  const [displayValues, setDisplayValues] = useState<number[]>([1])
  const [isRolling, setIsRolling] = useState(false)
  const [history, setHistory] = useState<DiceHistoryEntry[]>([])

  useEffect(() => {
    setHistory(loadHistory())
  }, [])

  useEffect(() => {
    setDisplayValues(Array.from({ length: zarSayisi }, () => 1))
  }, [zarSayisi])

  const addToHistory = (values: number[]) => {
    const entry: DiceHistoryEntry = { values, timestamp: Date.now() }
    const next = [entry, ...history].slice(0, MAX_HISTORY)
    setHistory(next)
    saveHistory(next)
  }

  const rollDice = () => {
    if (isRolling) return
    setIsRolling(true)

    let count = 0
    const interval = setInterval(() => {
      setDisplayValues(
        Array.from({ length: zarSayisi }, () => Math.floor(Math.random() * 6) + 1)
      )
      count++
      if (count > 10) {
        clearInterval(interval)
        const finals = Array.from(
          { length: zarSayisi },
          () => Math.floor(Math.random() * 6) + 1
        )
        setDisplayValues(finals)
        setIsRolling(false)
        addToHistory(finals)
      }
    }, 50)
  }

  const clearHistory = () => {
    setHistory([])
    localStorage.removeItem(STORAGE_KEY)
  }

  return (
    <div className="min-h-dvh bg-page flex flex-col">
      <PageHeader title="Zar at" />

      <div className="flex-1 px-4 pt-2 pb-28 max-w-lg mx-auto w-full flex flex-col">
        <Segmented
          options={[
            { value: 1, label: '1 zar' },
            { value: 2, label: '2 zar' },
          ]}
          value={zarSayisi}
          onChange={(count) => !isRolling && setZarSayisi(count === 1 ? 1 : 2)}
        />

        <button
          type="button"
          aria-label="Zar at"
          onClick={rollDice}
          disabled={isRolling}
          className="flex-1 min-h-64 flex flex-col items-center justify-center gap-6"
        >
          <span className="flex items-center justify-center gap-5">
            {displayValues.map((val, i) => (
              <DiceFace key={i} value={toFace(val)} size={zarSayisi === 1 ? 200 : 150} isRolling={isRolling} />
            ))}
          </span>
          {zarSayisi === 2 && (
            <span className="text-soft text-lg h-7">
              {!isRolling && history.length > 0 && `Toplam ${displayValues[0] + displayValues[1]}`}
            </span>
          )}
        </button>

        {history.length > 0 && (
          <div className="mb-4">
            <div className="flex items-center justify-between px-1">
              <p className="text-soft font-medium">Son atışlar</p>
              <button type="button" onClick={clearHistory} className="h-11 text-muted">
                Temizle
              </button>
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4">
              {history.map((entry) => (
                <span key={entry.timestamp} className="bg-surface rounded-2xl p-3 flex gap-1.5 shrink-0">
                  {entry.values.map((val, i) => (
                    <DiceFace key={i} value={toFace(val)} size={36} />
                  ))}
                </span>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={rollDice}
          disabled={isRolling}
          className="w-full h-16 shrink-0 bg-accent active:bg-accent-hover disabled:opacity-60 text-white font-semibold rounded-2xl text-xl"
        >
          Zar at
        </button>
      </div>
    </div>
  )
}
