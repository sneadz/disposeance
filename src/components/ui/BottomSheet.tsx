'use client'

import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'

const CLOSE_OFFSET = 120 // px glissés vers le bas
const CLOSE_VELOCITY = 500 // px/s

/**
 * Bottom sheet mobile-first : glisser vers le bas pour fermer (seuil de distance ou de vitesse),
 * tap sur le fond ou Échap pour fermer. `height` fixe (ex. "60vh") ou contenu si absent.
 */
export default function BottomSheet({
  open,
  onClose,
  labelledBy,
  height,
  children,
}: {
  open: boolean
  onClose: () => void
  labelledBy?: string
  height?: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="backdrop"
            aria-hidden
            className="fixed inset-0 z-40 bg-accent-fg/60"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            key="sheet"
            data-sheet
            role="dialog"
            aria-modal="true"
            aria-labelledby={labelledBy}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-2xl flex-col rounded-t-3xl2 bg-surface shadow-device"
            style={{ height, maxHeight: '90vh' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 32, stiffness: 320 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > CLOSE_OFFSET || info.velocity.y > CLOSE_VELOCITY) onClose()
            }}
          >
            <div className="flex shrink-0 cursor-grab justify-center pb-1 pt-2.5 active:cursor-grabbing">
              <div className="h-1 w-9 rounded-full bg-ink-faint" />
            </div>
            <div className="flex-1 overflow-y-auto px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-3">{children}</div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}
