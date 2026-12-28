// Eksik seçim varsa düğme nedenini kendi üzerinde söyler
export function SaveButton({
  saving,
  missing,
  onClick,
}: {
  saving: boolean
  missing: string | null
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={saving || !!missing}
      className="w-full h-14 wide:h-11 bg-accent active:bg-accent-hover disabled:bg-raised disabled:text-soft text-white text-lg font-semibold rounded-2xl"
    >
      {saving ? 'Kaydediliyor...' : (missing ?? 'Kaydet')}
    </button>
  )
}
