import { useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { Check, Copy, Share2 } from 'lucide-react'

export function ShareCodeBlock({
  code,
  link,
  note,
  shareTitle,
  shareText,
}: {
  code: string
  link: string
  note: string
  shareTitle: string
  shareText: string
}) {
  const [copied, setCopied] = useState<'code' | 'link' | null>(null)

  const copy = async (text: string, kind: 'code' | 'link') => {
    await navigator.clipboard.writeText(text)
    setCopied(kind)
    setTimeout(() => setCopied(null), 2000)
  }

  const share = async () => {
    if (!navigator.share) {
      await copy(link, 'link')
      return
    }
    try {
      await navigator.share({ title: shareTitle, text: shareText, url: link })
    } catch (err: unknown) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        console.error('Paylaşma hatası:', err)
      }
    }
  }

  return (
    <>
      <p className="text-soft">{note}</p>
      <div className="self-center bg-tile rounded-3xl p-4">
        <QRCodeSVG value={link} size={196} bgColor="transparent" />
      </div>
      <button
        type="button"
        onClick={() => copy(code, 'code')}
        aria-label={`Kodu kopyala: ${code}`}
        className="flex flex-col items-center gap-3"
      >
        <span className="flex gap-1.5" aria-hidden>
          {[...code].map((char, i) => (
            <span
              key={i}
              className="w-11 h-14 rounded-lg bg-tile text-tile-ink shadow-[0_3px_0_var(--color-tile-edge)] font-score font-bold text-3xl flex items-center justify-center"
            >
              {char}
            </span>
          ))}
        </span>
        <span className={`h-8 flex items-center gap-1.5 font-medium ${copied === 'code' ? 'text-minus' : 'text-soft'}`}>
          {copied === 'code' ? <Check size={18} /> : <Copy size={18} />}
          {copied === 'code' ? 'Kopyalandı' : 'Kodu kopyala'}
        </span>
      </button>
      <button
        type="button"
        onClick={share}
        className="w-full h-14 bg-accent active:bg-accent-hover text-white text-lg font-semibold rounded-2xl flex items-center justify-center gap-2"
      >
        {copied === 'link' ? <Check size={20} /> : <Share2 size={20} />}
        {copied === 'link' ? 'Bağlantı kopyalandı' : 'Bağlantıyı paylaş'}
      </button>
    </>
  )
}
