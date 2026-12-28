import { create } from 'zustand'
import { persist } from 'zustand/middleware'

// Katlamalı 101'de o elin açılış barajı. Yeni ele geçilince kendiliğinden geçersiz kalır
export interface OpenFloor {
  gameId: string
  roundNumber: number
  points: number
  pairs: number
}

interface ViewStore {
  hideTotals: boolean
  toggleTotals: () => void
  openFloor: OpenFloor | null
  setOpenFloor: (floor: OpenFloor | null) => void
}

// Toplamı masada göstermek istemeyenler için: telefona özeldir, tüm oyunlarda aynı kalır
export const useViewStore = create<ViewStore>()(
  persist(
    (set) => ({
      hideTotals: false,
      toggleTotals: () => set((s) => ({ hideTotals: !s.hideTotals })),
      openFloor: null,
      setOpenFloor: (openFloor) => set({ openFloor }),
    }),
    {
      name: 'yazboz-view',
    }
  )
)
