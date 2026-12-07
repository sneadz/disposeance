'use client'

import { useCallback, useEffect, useState } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import { Film, MoreHorizontal, RotateCcw, Users, CalendarX } from 'lucide-react'
import Button from '@/components/ui/Button'
import BottomSheet from '@/components/ui/BottomSheet'
import Toast, { type ToastMessage } from '@/components/ui/Toast'
import StarInput from './StarInput'
import { getPosterUrl } from '@/lib/tmdb/api'
import type { PendingRating } from '@/lib/ratings'
import { cancelRatingAction, rateMovieAction } from '@/app/actions/ratings'

export default function PendingRatings({ items, isAdmin }: { items: PendingRating[]; isAdmin: boolean }) {
  const [drafts, setDrafts] = useState<Record<string, number>>({})
  const [hidden, setHidden] = useState<Set<string>>(new Set())
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (text: string, tone: ToastMessage['tone'] = 'success') => setToast({ id: Date.now(), text, tone })
  const clearToast = useCallback(() => setToast(null), [])

  // Tap en dehors d'une carte : on oublie la note en cours (étoiles vides, plus de bouton Valider)
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Element | null
      if (target?.closest('[data-rating-card]') || target?.closest('[data-sheet]')) return
      setDrafts((d) => (Object.keys(d).length ? {} : d))
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [])

  const hide = (id: string) => setHidden((h) => new Set(h).add(id))
  const unhide = (id: string) =>
    setHidden((h) => {
      const next = new Set(h)
      next.delete(id)
      return next
    })

  const validate = async (item: PendingRating) => {
    const rating = drafts[item.movieId]
    if (!rating) return
    hide(item.movieId)
    setDrafts(({ [item.movieId]: _, ...rest }) => rest)
    const { error } = await rateMovieAction(item.movieId, rating)
    if (error) {
      unhide(item.movieId)
      notify(error, 'error')
    } else {
      notify(`Note enregistrée · ${item.title}`)
    }
  }

  const confirmCancel = async () => {
    if (!confirmId) return
    setCancelling(true)
    const { error } = await cancelRatingAction(confirmId)
    setCancelling(false)
    if (error) return notify(error, 'error')
    hide(confirmId)
    setConfirmId(null)
    notify('Notation annulée pour tout le groupe')
  }

  const visible = items.filter((i) => !hidden.has(i.movieId))
  const target = items.find((i) => i.movieId === confirmId) ?? null

  if (items.length === 0) return null

  return (
    <section aria-labelledby="pending-ratings-title" className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 id="pending-ratings-title" className="text-sm font-bold text-ink">
          Comment c&apos;était ?
        </h2>
        <span className="text-[13px] text-ink-muted">{visible.length} à noter</span>
      </div>

      <AnimatePresence initial={false}>
        {visible.map((item) => {
          const draft = drafts[item.movieId] ?? 0
          return (
            <motion.article
              key={item.movieId}
              data-rating-card
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, height: 0, marginTop: 0, transition: { duration: 0.25 } }}
              className="relative overflow-hidden rounded-2xl bg-surface shadow-card"
            >
              <div className="flex flex-col gap-3.5 p-3.5">
                <div className="flex items-stretch gap-3.5">
                  <div className="relative h-[126px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-surface-raised shadow-lg">
                    {item.posterUrl ? (
                      <Image src={getPosterUrl(item.posterUrl, 'w200')!} alt={item.title} fill sizes="84px" className="object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Film className="h-6 w-6 text-ink-faint" />
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                    <div className={`flex flex-col gap-1 ${isAdmin ? 'pr-8' : ''}`}>
                      <span className="self-start rounded-full bg-accent-soft px-2 py-0.5 font-label text-[11px] font-bold uppercase tracking-[0.06em] text-accent">
                        À noter
                      </span>
                      <h3 className="truncate text-base font-bold leading-snug text-ink">{item.title}</h3>
                      <p className="truncate text-[13px] text-ink-muted">
                        {item.dateLabel}
                        {item.withLabel && ` · ${item.withLabel}`}
                      </p>
                    </div>
                    <div className="-ml-1.5">
                      <StarInput
                        value={draft}
                        onChange={(v) => setDrafts((d) => ({ ...d, [item.movieId]: v }))}
                        label={`Noter ${item.title}`}
                      />
                    </div>
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {draft > 0 && (
                    <motion.div
                      key="validate"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="-mt-3.5 overflow-hidden"
                    >
                      <div className="pt-3.5">
                        <Button className="h-12 w-full font-label" onClick={() => validate(item)}>
                          Valider · {draft.toFixed(1)}
                        </Button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  aria-label={`Options admin pour ${item.title}`}
                  onClick={() => setConfirmId(item.movieId)}
                  className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted transition-colors active:text-ink"
                >
                  <MoreHorizontal className="h-5 w-5" />
                </button>
              )}
            </motion.article>
          )
        })}
      </AnimatePresence>

      {visible.length === 0 && (
        <p className="rounded-2xl bg-surface p-5 text-center text-sm text-ink-muted shadow-card">
          Tout est noté. Tes notes sont sur{' '}
          <a href="/profile" className="text-accent">
            ton profil
          </a>
          .
        </p>
      )}

      {isAdmin && (
        <BottomSheet open={!!confirmId} onClose={() => setConfirmId(null)} labelledBy="cancel-rating-title">
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between pt-2">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-deep text-danger-fg">
                <CalendarX className="h-[22px] w-[22px]" strokeWidth={1.5} />
              </span>
              <span className="rounded-full bg-accent-soft px-2 py-0.5 font-label text-[11px] font-bold uppercase tracking-[0.06em] text-accent">
                Admin
              </span>
            </div>
            <div className="space-y-2">
              <h2 id="cancel-rating-title" className="font-display text-[26px] uppercase leading-[1.05]">
                Annuler la notation ?
              </h2>
              <p className="text-[15px] leading-[22px] text-ink-muted">
                Si le groupe n&apos;est finalement pas allé voir{' '}
                <span className="font-semibold text-ink">{target?.title}</span>, la séance est retirée de l&apos;accueil et
                des profils de tout le monde.
              </p>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-surface-raised px-3.5 py-3 text-[13px] text-ink-muted">
              <Users className="h-4 w-4 shrink-0 text-ink-faint" strokeWidth={1.5} />
              <span>
                {target && target.ratingsCount > 0
                  ? `${target.ratingsCount} note${target.ratingsCount > 1 ? 's' : ''} déjà donnée${target.ratingsCount > 1 ? 's' : ''} ${target.ratingsCount > 1 ? 'seront supprimées' : 'sera supprimée'}.`
                  : "Personne n'a encore noté cette séance."}
              </span>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Button variant="danger" size="lg" className="h-14 py-0 text-[15px]" disabled={cancelling} onClick={confirmCancel}>
                <RotateCcw className="h-[18px] w-[18px]" strokeWidth={1.75} />
                On n&apos;y est pas allés
              </Button>
              <button
                type="button"
                onClick={() => setConfirmId(null)}
                className="h-12 rounded-2xl text-[15px] font-semibold text-ink-muted transition-colors active:text-ink"
              >
                Garder la séance
              </button>
            </div>
          </div>
        </BottomSheet>
      )}

      <Toast message={toast} onDone={clearToast} />
    </section>
  )
}
