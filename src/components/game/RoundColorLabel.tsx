import { COLOR_HEX, COLOR_LABELS, type Round } from '@/types'

// El numarasının yanında o elin okey rengi
export function RoundColorLabel({ round }: { round: Round }) {
  return (
    <span className="flex items-center justify-center gap-1.5">
      <span>{round.round_number}</span>
      {round.fake_okey ? (
        <span aria-label="Sahte okey" className="text-accent-bright text-[11px] leading-none">★</span>
      ) : (
        <span
          aria-label={COLOR_LABELS[round.color]}
          className="w-2.5 h-2.5 rounded-full ring-1 ring-tile/50"
          style={{ backgroundColor: COLOR_HEX[round.color] }}
        />
      )}
    </span>
  )
}
