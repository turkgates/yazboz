// Fotoğrafı olmayanlar için hazır görünümler. Çizimler: scripts/avatars.mjs -> public/avatars
const AVATAR_IDS = [
  'e-kisa', 'k-uzun', 'e-sakal', 'k-ortu', 'e-biyik',
  'k-kut', 'e-gozluk', 'k-dalgali', 'e-kasket', 'k-teyze',
  'e-kivircik', 'k-topuz', 'e-kel', 'k-ortu-mavi', 'e-dede',
  'k-sari', 'e-sapka', 'k-kivircik', 'e-bere', 'k-orgu',
  'e-gunes', 'k-atkuyrugu', 'e-topuz', 'k-pembe', 't-okey',
  'h-kedi', 'h-aslan', 'h-tilki', 'h-ayi', 'h-panda',
  'h-baykus', 't-robot',
]

// Fotoğrafla aynı alanda (avatar_url) saklanır, internetsizken de açılır
export const AVATAR_URLS = AVATAR_IDS.map((id) => `/avatars/${id}.svg`)

export const AVATAR_TONES = ['#ee8a6a', '#6fb7e6', '#e9bd55', '#a992ea', '#63c79b', '#e88fb6', '#6cc7cf', '#b9b765']

// Görseli olmayan oyuncunun simgesi, 120x120 karede
export const PERSON_ICON = {
  color: '#1a1a2e',
  opacity: 0.78,
  head: { x: 60, y: 46, r: 20 },
  body: 'M18 122c0-29 17-46 42-46s42 17 42 46z',
}

const PHOTO_SIDE = 512

// Telefon fotoğrafı megabaytlarca yer tutar; ortasından kare kesilip küçültülür
export async function shrinkPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const side = Math.min(bitmap.width, bitmap.height)
    const size = Math.min(side, PHOTO_SIDE)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    canvas
      .getContext('2d')
      ?.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86))
    return blob ? new File([blob], 'avatar.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}
