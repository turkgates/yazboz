// Hedef 5 de olabilir 1000 de: artı eksi düğmesi yerine yazılır
export function TargetInput({
  value,
  onChange,
}: {
  value: number | undefined
  onChange: (value: number | undefined) => void
}) {
  return (
    <input
      type="text"
      inputMode="numeric"
      aria-label="Hedef puan"
      value={value ?? ''}
      onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 5)) || undefined)}
      className="w-24 h-12 shrink-0 bg-raised rounded-xl text-center text-white text-2xl font-score font-semibold outline-none focus:ring-2 focus:ring-tile"
    />
  )
}
