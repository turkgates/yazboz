export type OkeyTileColor = 'black' | 'red' | 'yellow' | 'blue'
// Çıkan taş sayısı: her taştan iki tane var
export type OkeyTileStatus = 0 | 1 | 2

const INK: Record<OkeyTileColor, string> = {
  black: '#1f1e2b',
  red: '#cf2f3d',
  yellow: '#c98a00',
  blue: '#2457c9',
}

export function OkeyTile({
  number,
  color,
  status,
  onClick,
}: {
  // null: sahte okey
  number: number | null
  color: OkeyTileColor
  status: OkeyTileStatus
  onClick: () => void
}) {
  const name = number === null ? 'Sahte okey' : String(number)
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`${name}, ${2 - status} tane kaldı`}
      style={{ color: INK[color] }}
      className={`h-15 wide:h-12 min-w-0 rounded-lg bg-tile shadow-[0_3px_0_var(--color-tile-edge)] flex flex-col items-center justify-center gap-1.5 wide:gap-1 active:translate-y-0.5 transition-opacity ${
        status === 2 ? 'opacity-20' : ''
      }`}
    >
      <span className="font-score font-bold text-2xl leading-none">{number ?? '★'}</span>
      <span className="flex gap-1" aria-hidden>
        {[0, 1].map((copy) => (
          <span
            key={copy}
            className={`w-2 h-2 rounded-full border border-current ${copy < 2 - status ? 'bg-current' : 'opacity-40'}`}
          />
        ))}
      </span>
    </button>
  )
}
