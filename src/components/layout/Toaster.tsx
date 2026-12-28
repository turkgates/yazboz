import { AnimatePresence, motion } from 'framer-motion'
import { CircleAlert, Info } from 'lucide-react'
import { useToastStore } from '@/stores/toastStore'

export function Toaster() {
  const { toast, dismiss } = useToastStore()

  return (
    <div className="fixed inset-x-0 top-0 z-[70] pt-safe-top px-4 pointer-events-none" aria-live="polite">
      <AnimatePresence>
        {toast && (
          <motion.button
            key={toast.id}
            type="button"
            onClick={dismiss}
            initial={{ opacity: 0, y: -24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -24 }}
            className="pointer-events-auto mt-3 mx-auto max-w-lg w-full bg-tile text-tile-ink rounded-2xl shadow-xl shadow-black/40 px-4 py-3 flex items-center gap-3 text-left"
          >
            {toast.tone === 'error' ? (
              <CircleAlert size={20} className="text-accent shrink-0" />
            ) : (
              <Info size={20} className="shrink-0" />
            )}
            <span className="flex-1 min-w-0 text-sm font-medium">{toast.message}</span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
