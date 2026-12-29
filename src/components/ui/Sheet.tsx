import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ChevronLeft, X } from 'lucide-react'

export function Sheet({
  title,
  subtitle,
  onClose,
  onBack,
  footer,
  full = false,
  children,
}: {
  title: string
  subtitle?: string
  onClose: () => void
  onBack?: () => void
  footer?: ReactNode
  // Ekranın tamamını kullanan pencere
  full?: boolean
  children: ReactNode
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-50 flex items-end justify-center"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/70" />
      <motion.div
        role="dialog"
        aria-label={title}
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', damping: 34, stiffness: 360 }}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full max-w-lg bg-surface overflow-hidden flex flex-col text-left ${
          full
            ? 'h-[calc(var(--app-height)-env(safe-area-inset-top)-0.5rem)] rounded-t-3xl wide:h-(--app-height) wide:max-w-none wide:rounded-none wide:px-[env(safe-area-inset-left)]'
            : 'max-h-[92dvh] rounded-t-3xl'
        }`}
      >
        <div className={`flex items-center gap-2 pr-3 pt-3 wide:pt-1 pb-1 shrink-0 ${onBack ? 'pl-2' : 'pl-5'}`}>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Geri"
              className="w-11 h-11 rounded-full text-soft flex items-center justify-center shrink-0"
            >
              <ChevronLeft size={26} />
            </button>
          )}
          <div className="flex-1 min-w-0">
            <h3 className="text-white font-semibold text-xl leading-tight truncate">{title}</h3>
            {subtitle && <p className="text-muted text-sm leading-tight">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="w-11 h-11 rounded-full text-soft flex items-center justify-center shrink-0"
          >
            <X size={22} />
          </button>
        </div>
        <div
          className={`flex-1 min-h-0 overflow-y-auto pt-2 flex flex-col *:shrink-0 gap-5 ${full ? 'px-4' : 'px-5'} ${
            footer ? 'pb-4' : 'pb-safe'
          }`}
        >
          {children}
        </div>
        {footer && (
          <div className={`pt-3 pb-safe shrink-0 bg-surface ${full ? 'px-4 wide:pt-1' : 'px-5'}`}>{footer}</div>
        )}
      </motion.div>
    </motion.div>
  )
}

export function SheetAction({
  icon,
  label,
  detail,
  tone = 'default',
  onClick,
}: {
  icon: ReactNode
  label: string
  detail?: string
  tone?: 'default' | 'danger'
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-14 px-4 py-2 rounded-2xl bg-raised active:bg-line flex items-center gap-4 text-left ${
        tone === 'danger' ? 'text-danger' : 'text-white'
      }`}
    >
      <span className={tone === 'danger' ? '' : 'text-soft'}>{icon}</span>
      <span className="flex-1 min-w-0">
        <span className="block font-medium">{label}</span>
        {detail && <span className="block text-muted text-sm">{detail}</span>}
      </span>
    </button>
  )
}

export function ConfirmDialog({
  message,
  detail,
  confirmLabel = 'Sil',
  tone = 'danger',
  busy = false,
  error,
  onCancel,
  onConfirm,
}: {
  message: string
  detail?: string
  confirmLabel?: string
  tone?: 'danger' | 'gold'
  // Sunucudan yanıt beklenirken pencere açık kalır
  busy?: boolean
  error?: string
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
      className="fixed inset-0 z-[60] flex items-center justify-center px-6"
    >
      <div className="absolute inset-0 bg-black/70" onClick={() => !busy && onCancel()} />
      <motion.div
        role="alertdialog"
        aria-label={message}
        initial={{ scale: 0.95 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.95 }}
        className="relative bg-surface rounded-3xl p-6 max-w-sm w-full"
      >
        <p className="text-white text-lg font-semibold">{message}</p>
        {detail && <p className="text-soft mt-2">{detail}</p>}
        {error && <p className="text-danger mt-3">{error}</p>}
        <div className="flex gap-2 mt-6">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="flex-1 h-12 rounded-xl bg-raised disabled:opacity-50 text-white font-medium"
          >
            Vazgeç
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={`flex-1 h-12 rounded-xl font-semibold disabled:opacity-50 ${
              tone === 'gold' ? 'bg-gold text-tile-ink' : 'bg-accent text-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </motion.div>
    </motion.div>
  )
}
