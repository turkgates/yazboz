import { useState } from 'react'

const CODE_LENGTH = 6
const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)

// Kod altı okey taşına yazılır; gerçek alan taşların üstünde saydam durur
export function CodeForm({
  label,
  note,
  initialCode = '',
  submitLabel,
  onSubmit,
}: {
  label: string
  note: string
  initialCode?: string
  submitLabel: string
  // Hata mesajı fırlatırsa altta gösterilir
  onSubmit: (code: string) => Promise<void>
}) {
  const [code, setCode] = useState(() => cleanCode(initialCode))
  const [focused, setFocused] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = code.length === CODE_LENGTH

  const submit = async () => {
    if (!ready || busy) return
    setBusy(true)
    setError('')
    try {
      await onSubmit(code)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Katılınamadı, tekrar dene')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit()
      }}
      className="flex-1 w-full max-w-lg mx-auto px-4 pt-6 pb-28 flex flex-col"
    >
      <h2 className="text-white text-2xl font-semibold">{label}</h2>
      <p className="text-soft mt-1">{note}</p>

      <div className="relative mt-8">
        <div className="grid grid-cols-6 gap-2" aria-hidden>
          {Array.from({ length: CODE_LENGTH }, (_, i) => {
            const isNext = focused && i === Math.min(code.length, CODE_LENGTH - 1)
            return (
              <span
                key={i}
                className={`h-18 rounded-xl font-score font-bold text-4xl flex items-center justify-center ${
                  code[i] ? 'bg-tile text-tile-ink shadow-[0_4px_0_var(--color-tile-edge)]' : 'bg-surface'
                } ${isNext && !ready ? 'ring-2 ring-tile' : ''}`}
              >
                {code[i]}
              </span>
            )
          })}
        </div>
        <input
          type="text"
          aria-label={label}
          value={code}
          onChange={(e) => {
            setCode(cleanCode(e.target.value))
            setError('')
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          autoFocus
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          className="absolute inset-0 w-full h-full bg-transparent text-transparent caret-transparent selection:bg-transparent text-lg outline-none"
        />
      </div>

      {error && <p className="text-danger mt-5">{error}</p>}

      <button
        type="submit"
        disabled={!ready || busy}
        className="w-full h-14 mt-8 rounded-2xl bg-accent active:bg-accent-hover disabled:bg-raised disabled:text-muted text-white text-lg font-semibold"
      >
        {busy ? 'Katılınıyor...' : submitLabel}
      </button>
    </form>
  )
}
