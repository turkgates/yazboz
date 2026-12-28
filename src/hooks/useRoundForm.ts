import { useState } from 'react'
import type { Round } from '@/types'

// Her açılış yeni bir anahtar alır: kapanışı süren formun üstüne açılan form eski girişi devralmaz
export function useRoundForm() {
  const [form, setForm] = useState({ open: false, editing: null as Round | null, key: 0 })
  const show = (editing: Round | null) => setForm((prev) => ({ open: true, editing, key: prev.key + 1 }))

  return {
    ...form,
    openNew: () => show(null),
    openEdit: (round: Round) => show(round),
    close: () => setForm((prev) => ({ ...prev, open: false })),
  }
}
