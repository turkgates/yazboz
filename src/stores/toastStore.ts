import { create } from 'zustand'

const TOAST_MS = 4000

export type ToastTone = 'info' | 'error'

interface ToastStore {
  toast: { id: number; message: string; tone: ToastTone } | null
  dismiss: () => void
}

export const useToastStore = create<ToastStore>()((set) => ({
  toast: null,
  dismiss: () => set({ toast: null }),
}))

let nextId = 0

export function showToast(message: string, tone: ToastTone = 'info') {
  const id = ++nextId
  useToastStore.setState({ toast: { id, message, tone } })
  setTimeout(() => {
    if (useToastStore.getState().toast?.id === id) useToastStore.setState({ toast: null })
  }, TOAST_MS)
}
