import { useEffect } from 'react'

// Çentikli telefonda yazboz ancak bu ayarla ekranın kenarına kadar uzanır. Ekran açılırken
// yapılır: iPhone'da döndürme sırasında değişirse sayfa yana kayık kalıyor.
// Kullanan ekran kenar boşluklarını pt-safe-top ve pb-safe ile kendisi bırakmalı.
export function useEdgeToEdge() {
  useEffect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    if (!meta) return
    const original = meta.content
    meta.content = `${original}, viewport-fit=cover`
    return () => {
      meta.content = original
    }
  }, [])
}
