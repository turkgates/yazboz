// Puanın altında küçük not. Akıştan çıkarılır ki sayıların hizası bozulmasın.
export function CellMark({ text }: { text: string }) {
  return (
    <span className="absolute left-0 right-0 top-full -mt-0.5 text-center font-sans font-medium text-gold text-[10px] leading-none">
      {text}
    </span>
  )
}
