import { useSyncExternalStore } from 'react'

// Yan çevrilmiş telefon. En az genişlik, dik ekranda klavye açılınca yatay sanılmasını önler.
const QUERY = '(orientation: landscape) and (min-width: 560px) and (max-height: 500px)'

function subscribe(onChange: () => void) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

export function useLandscapeBoard() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches)
}
