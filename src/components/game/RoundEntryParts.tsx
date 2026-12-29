import type { ReactNode } from 'react'
import { Trophy } from 'lucide-react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { useLandscapeBoard } from '@/hooks/useLandscapeBoard'
import { useSavedPlayers } from '@/hooks/useSavedPlayers'
import type { Color } from '@/types'
import { COLOR_HEX, COLOR_LABELS } from '@/types'
import { scoreCell, scoreTone } from '@/lib/boardCells'

const COLORS: Color[] = ['black', 'red', 'yellow', 'green']

export function EntrySection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <p className="text-white font-semibold mb-2">{title}</p>
      {children}
    </section>
  )
}

// Dik ekranda alt alta, yan çevrilince oyuncular solda, elin bilgileri sağda durur
export function EntryLayout({ columns, children }: { columns: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 wide:grid wide:grid-cols-[1.35fr_1fr] wide:gap-6">
      <div>{columns}</div>
      <div className="flex flex-col gap-5">{children}</div>
    </div>
  )
}

export function BankoBadge() {
  return (
    <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 rounded-full bg-gold text-tile-ink text-xs font-bold leading-5">
      Banko
    </span>
  )
}

export interface WinnerOption {
  key: string
  players: string[]
}

// Elin ilk adımı: ekranı dolduran oyuncu kartlarından biten seçilir
export function WinnerStep({
  title = 'Kim bitti?',
  options,
  players,
  paired = false,
  badge,
  onPick,
  onNoWinner,
}: {
  title?: string
  options: WinnerOption[]
  // Yazbozdaki sıra: kişinin rengi her ekranda aynı kalır
  players: string[]
  // Yan yana duran iki kart aynı takımdandır
  paired?: boolean
  badge?: (player: string) => ReactNode
  onPick: (key: string) => void
  onNoWinner?: () => void
}) {
  const { avatarOf } = useSavedPlayers({ refresh: false })
  const wide = useLandscapeBoard()
  const isTeam = options.some((option) => option.players.length > 1)
  const avatarSize = wide ? 84 : 124

  const card = (option: WinnerOption, className = '') => (
    <button
      key={option.key}
      type="button"
      onClick={() => onPick(option.key)}
      className={`min-w-0 min-h-0 px-3 rounded-3xl bg-raised active:bg-tile active:text-tile-ink text-white flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <span className="flex">
        {option.players.map((player, i) => (
          <span key={player} className={`relative ${i > 0 ? '-ml-4' : ''}`}>
            <PlayerAvatar
              name={player}
              avatarUrl={avatarOf(player)}
              tone={players.indexOf(player)}
              size={avatarSize}
              className={isTeam ? 'ring-4 ring-raised' : ''}
            />
            {badge?.(player)}
          </span>
        ))}
      </span>
      <span className="max-w-full truncate text-xl font-semibold">{option.key}</span>
    </button>
  )

  const grid = 'flex-1 min-h-0 grid gap-3 content-center'
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-4 pb-2">
      <p className="text-white text-2xl wide:text-xl font-semibold text-center">{title}</p>
      {paired ? (
        <div className={`${grid} auto-rows-[minmax(0,17rem)] wide:grid-cols-2`}>
          {[0, 2].map((first) => (
            <div key={first} className="grid grid-cols-2 gap-2 p-2 rounded-[2rem] bg-page/60">
              {options.slice(first, first + 2).map((option) => card(option))}
            </div>
          ))}
        </div>
      ) : (
        <div
          className={`${grid} auto-rows-[minmax(0,17rem)] ${
            isTeam ? 'wide:grid-cols-2' : 'grid-cols-2 wide:grid-cols-none wide:grid-flow-col wide:auto-cols-fr'
          }`}
        >
          {options.map((option, i) =>
            card(option, options.length === 3 && i === 2 ? 'col-span-2 wide:col-span-1' : '')
          )}
        </div>
      )}
      {onNoWinner && (
        <button
          type="button"
          onClick={onNoWinner}
          className="h-14 wide:h-11 shrink-0 rounded-2xl border border-dashed border-line-strong text-soft font-medium"
        >
          Kimse bitmedi
        </button>
      )}
    </div>
  )
}

const COLUMN_AVATAR: Record<number, number> = { 2: 104, 3: 84, 4: 66 }
const TEAM_AVATAR = 72

// Elin ikinci adımı: her oyuncu yazbozdaki gibi kendi sütununda durur.
// Eşlide sütunlar takım takım ayrılır ve yazboza geçecek toplam başlıkta görünür
export function EntryColumns({
  players,
  teams,
  winners,
  scores,
  badge,
  facesOf = (key) => [key],
  order = players,
  highWins = false,
  onSelect,
  renderFields,
}: {
  players: string[]
  teams: string[][]
  winners: string[]
  // null: puan henüz belli değil. Hiç verilmezse puan satırı çizilmez
  scores?: Record<string, number> | null
  badge?: (player: string) => ReactNode
  // Takım tek sütun olarak giriliyorsa içindeki oyuncular
  facesOf?: (key: string) => string[]
  // Yazbozdaki sıra: kişinin rengi her ekranda aynı kalır
  order?: string[]
  highWins?: boolean
  // Verilirse sütunun kendisi düğmedir
  onSelect?: (player: string) => void
  renderFields?: (player: string) => ReactNode
}) {
  const { avatarOf } = useSavedPlayers({ refresh: false })
  const wide = useLandscapeBoard()
  const avatarSize = wide ? 56 : (COLUMN_AVATAR[players.length] ?? 66)

  const column = (player: string) => {
    const isWinner = winners.includes(player)
    const score = scores?.[player]
    const scoreText = score === undefined ? '–' : scoreCell(score).text
    const faces = facesOf(player)
    const Column = onSelect ? 'button' : 'div'
    return (
      <Column
        key={player}
        {...(onSelect ? { type: 'button' as const, 'aria-pressed': isWinner, onClick: () => onSelect(player) } : {})}
        data-winner={isWinner || undefined}
        className={`group min-w-0 rounded-2xl px-1.5 pt-3 pb-1.5 flex flex-col items-center gap-1.5 ${
          isWinner ? 'bg-tile text-tile-ink' : 'bg-raised text-white'
        }`}
      >
        <span className="relative flex">
          {faces.map((name, i) => (
            <PlayerAvatar
              key={name}
              name={name}
              avatarUrl={avatarOf(name)}
              tone={order.indexOf(name)}
              size={faces.length > 1 ? Math.min(avatarSize, TEAM_AVATAR) : avatarSize}
              className={i > 0 ? '-ml-4' : ''}
            />
          ))}
          {badge?.(player)}
        </span>
        <span className="max-w-full truncate font-medium leading-tight">{player}</span>
        {scores !== undefined && (
          <span
            className={`font-score font-bold tabular-nums leading-none h-9 flex items-center ${
              scoreText.length > 4 ? 'text-2xl' : 'text-3xl'
            } ${
              score === undefined
                ? 'text-line-strong'
                : isWinner
                  ? score < 0 && !highWins ? 'text-tile-minus' : 'text-tile-ink'
                  : scoreTone(score, highWins)
            }`}
          >
            {scoreText}
          </span>
        )}
        {renderFields?.(player)}
      </Column>
    )
  }

  if (teams.length === 0) {
    return (
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${players.length}, minmax(0, 1fr))` }}>
        {players.map(column)}
      </div>
    )
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {teams.map((team) => (
        <div key={team.join()} className="min-w-0 bg-page/60 rounded-3xl p-1.5">
          <p className="flex items-baseline justify-center gap-2 h-9 text-soft text-sm">
            Yazboza
            <span className="font-score font-bold tabular-nums text-xl text-white">
              {scores ? scoreCell(team.reduce((sum, player) => sum + (scores[player] ?? 0), 0)).text : '–'}
            </span>
          </p>
          <div className="grid grid-cols-2 gap-1.5">{team.map(column)}</div>
        </div>
      ))}
    </div>
  )
}

export function ColumnNote({ children }: { children: ReactNode }) {
  return (
    <span className="flex-1 min-h-11 flex items-center text-center text-sm leading-tight text-soft group-data-winner:text-tile-ink">
      {children}
    </span>
  )
}

export function FinishedNote() {
  return (
    <ColumnNote>
      <span className="flex flex-col items-center gap-1.5 text-base font-semibold">
        <Trophy size={30} strokeWidth={1.8} />
        Bitti
      </span>
    </ColumnNote>
  )
}

export function ColumnChip({
  label,
  active = false,
  onClick,
}: {
  label: ReactNode
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`w-full min-h-11 px-1 py-1 rounded-xl text-[13px] leading-tight font-medium ${
        active
          ? 'bg-tile text-tile-ink group-data-winner:bg-tile-ink group-data-winner:text-tile'
          : 'bg-line text-white active:bg-line-strong group-data-winner:bg-tile-ink/10 group-data-winner:text-tile-ink'
      }`}
    >
      {label}
    </button>
  )
}

// Biten başkası olsa da çifte giden oyuncunun elindeki puan ikiye katlanır
export function GoingPairsChip({ active, onClick }: { active: boolean; onClick: () => void }) {
  return <ColumnChip label="Çifte gidiyordu" active={active} onClick={onClick} />
}

export function PointsInput({
  value,
  onChange,
  placeholder = 'Puan',
  label,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label: string
}) {
  return (
    <input
      type="number"
      inputMode="numeric"
      min={0}
      aria-label={label}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value.replace('-', '').slice(0, 4))}
      className="w-full h-14 bg-page rounded-xl px-1 text-center text-white text-2xl font-score font-semibold placeholder:text-muted placeholder:text-base placeholder:font-sans placeholder:font-normal outline-none focus:ring-2 focus:ring-tile"
    />
  )
}

export function ColorPicker({
  color,
  fakeOkey,
  onColor,
  onFakeOkey,
  multipliers,
  fakeMultiplier,
}: {
  color: Color | null
  fakeOkey: boolean
  onColor: (color: Color) => void
  onFakeOkey: () => void
  multipliers: Record<Color, number>
  fakeMultiplier: number
}) {
  const options = [
    ...COLORS.map((c) => ({
      key: c,
      label: COLOR_LABELS[c],
      multiplier: multipliers[c],
      active: !fakeOkey && color === c,
      onClick: () => onColor(c),
      face: <span className="w-5 h-5 rounded-full" style={{ backgroundColor: COLOR_HEX[c] }} />,
    })),
    {
      key: 'fake',
      label: 'Sahte',
      multiplier: fakeMultiplier,
      active: fakeOkey,
      onClick: onFakeOkey,
      face: <span className="text-accent text-2xl leading-none">★</span>,
    },
  ]

  return (
    <div className="grid grid-cols-5 gap-2">
      {options.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={option.active}
          onClick={option.onClick}
          className={`pt-3 pb-2 rounded-2xl flex flex-col items-center gap-2 ${
            option.active ? 'bg-line ring-2 ring-tile' : 'bg-raised active:bg-line'
          }`}
        >
          <span className="w-9 h-12 rounded-lg bg-tile shadow-[0_3px_0_var(--color-tile-edge)] flex items-center justify-center">
            {option.face}
          </span>
          <span className="text-white text-sm leading-tight text-center">
            {option.label}
            <span className="block text-soft font-score font-semibold text-lg leading-tight">×{option.multiplier}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

export function ToggleChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`flex-1 h-13 px-3 rounded-2xl font-medium ${
        active ? 'bg-tile text-tile-ink' : 'bg-raised text-white active:bg-line'
      }`}
    >
      {label}
    </button>
  )
}

export function parsePoints(value: string | undefined): number {
  return parseInt(value || '0', 10) || 0
}
