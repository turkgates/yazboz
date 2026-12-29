// Ana ekrandan açılan iPhone uygulamasında iki kusuru giderir:
// 1. Klavye kapanınca veya ekran dike dönünce iPhone ekranı saat çubuğu kadar kısa sanır, altta boşluk kalır.
// 2. Klavye açılınca tam ekran pencere yukarı itilir, başlığı saatin altına girer.

const TEXT_FIELD = 'input:not([type="file"]), textarea, [contenteditable="true"]'
// iPhone yüksekliği klavye kapanırken ve ekran dönerken birkaç kez değiştirir, son sözü biz söyleyelim
const RECHECK_MS = [150, 700, 1500]
const KEYBOARD_OPENING_MS = 700

const typingField = () => document.activeElement?.closest<HTMLElement>(TEXT_FIELD) ?? null

function fullHeight(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;visibility:hidden;pointer-events:none;height:100lvh'
  document.body.append(probe)
  const height = probe.offsetHeight
  probe.remove()
  return height
}

// Sayfa bir piksel kaysa yükseklik geri gelir. Kaymaya yer olsun diye sayfa bir anlığına uzatılır.
function restoreHeight() {
  const root = document.getElementById('root')
  if (!root || typingField() || window.innerHeight >= fullHeight()) return
  const y = window.scrollY
  root.style.minHeight = 'calc(100lvh + 80px)'
  window.scrollTo(0, y > 0 ? y - 1 : 1)
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      root.style.minHeight = ''
      window.scrollTo(0, y)
    })
  )
}

function undoKeyboardShift() {
  const field = typingField()
  if (!field?.closest('[role="dialog"]') || window.scrollY === 0) return
  const bottom = field.getBoundingClientRect().bottom + window.scrollY
  // Alan klavyenin altında kalacaksa itme gereklidir
  if (bottom + 16 <= (window.visualViewport?.height ?? 0)) window.scrollTo(0, 0)
}

export function fixIosViewport() {
  if (!(navigator as Navigator & { standalone?: boolean }).standalone) return

  let timers: number[] = []
  const scheduleRestore = () => {
    timers.forEach(clearTimeout)
    timers = RECHECK_MS.map((ms) => window.setTimeout(restoreHeight, ms))
  }
  window.visualViewport?.addEventListener('resize', scheduleRestore)
  window.addEventListener('focusout', scheduleRestore)
  window.addEventListener('pageshow', scheduleRestore)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') scheduleRestore()
  })

  // Yalnızca klavye açılırken: sonrasında aşağıyı görmek için sayfayı elle kaydırmak serbest
  let openingUntil = 0
  window.addEventListener('focusin', () => {
    openingUntil = performance.now() + KEYBOARD_OPENING_MS
  })
  window.addEventListener('touchmove', () => {
    openingUntil = 0
  }, { passive: true })
  window.addEventListener('scroll', () => {
    if (performance.now() < openingUntil) undoKeyboardShift()
  })
}
