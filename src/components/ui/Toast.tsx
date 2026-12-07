'use client'

import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, X } from 'lucide-react'

export interface ToastMessage {
  id: number
  text: string
  tone: 'success' | 'error'
}

export default function Toast({ message, onDone }: { message: ToastMessage | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onDone, 3200)
    return () => clearTimeout(t)
  }, [message, onDone])

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] mx-auto max-w-2xl px-4">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message.id}
            role="status"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="flex items-center gap-2.5 rounded-2xl bg-surface-raised px-3.5 py-3 text-sm text-ink shadow-device"
          >
            {message.tone === 'success' ? (
              <Check className="h-[18px] w-[18px] shrink-0 text-success" strokeWidth={1.75} />
            ) : (
              <X className="h-[18px] w-[18px] shrink-0 text-danger-fg" strokeWidth={1.75} />
            )}
            <span className="flex-1">{message.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
