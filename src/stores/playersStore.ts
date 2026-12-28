import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { SavedPlayer } from '@/types'

interface PlayersStore {
  players: SavedPlayer[]
  setPlayers: (players: SavedPlayer[]) => void
}

// Kayıtlı oyuncular telefonda da durur: isim önerileri ve görseller internetsizken de çalışır
export const usePlayersStore = create<PlayersStore>()(
  persist(
    (set) => ({
      players: [],
      setPlayers: (players) => set({ players }),
    }),
    { name: 'yazboz-players-cache' }
  )
)
