import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Game, Round, CezaliGameSettings } from '@/types'
import { DEFAULT_SETTINGS } from '@/types'

interface GameStore {
  currentGame: Game | null
  rounds: Round[]

  startGame: (game: Game) => void
  loadGame: (game: Game, rounds: Round[]) => void
  clearGame: () => void
}

interface SettingsStore {
  settings: CezaliGameSettings
  updateSettings: (updates: Partial<CezaliGameSettings>) => void
  resetSettings: () => void
}

export const useGameStore = create<GameStore>()(
  persist(
    (set) => ({
      currentGame: null,
      rounds: [],

      startGame: (game) => set({ currentGame: game, rounds: [] }),
      loadGame: (game, rounds) => set({ currentGame: game, rounds }),
      clearGame: () => set({ currentGame: null, rounds: [] }),
    }),
    {
      name: 'yazboz-current-game',
      partialize: (state) => ({
        currentGame: state.currentGame,
        rounds: state.rounds,
      }),
    }
  )
)

export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      settings: DEFAULT_SETTINGS,

      updateSettings: (updates) =>
        set((s) => ({ settings: { ...s.settings, ...updates } })),

      resetSettings: () => set({ settings: DEFAULT_SETTINGS }),
    }),
    {
      name: 'yazboz-settings',
    }
  )
)
