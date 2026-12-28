export type ShareOutcome = 'shared' | 'downloaded' | 'cancelled' | 'failed'

const FILE_NAME = 'okeyif-sonuc.png'

// iPhone paylaşımı yalnızca dokunuşun hemen ardından açar: görsel önceden hazır gelmeli
export async function shareImage(image: Blob, text: string): Promise<ShareOutcome> {
  const file = new File([image], FILE_NAME, { type: 'image/png' })

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      console.error('Paylaşım hatası:', error)
      return 'failed'
    }
  }

  const url = URL.createObjectURL(image)
  const link = document.createElement('a')
  link.href = url
  link.download = FILE_NAME
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'downloaded'
}
