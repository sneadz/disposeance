'use client'

import { useCallback, useMemo, useState } from 'react'
import Image from 'next/image'
import { Calendar, Film, Pencil, Star } from 'lucide-react'
import BottomSheet from '@/components/ui/BottomSheet'
import Button from '@/components/ui/Button'
import Toast, { type ToastMessage } from '@/components/ui/Toast'
import Stars from './Stars'
import StarInput from './StarInput'
import { getPosterUrl } from '@/lib/tmdb/api'
import { formatRating, type RatedSeance } from '@/lib/ratings'
import { rateMovieAction } from '@/app/actions/ratings'

function average(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0
}

/**
 * Grille 3 colonnes des séances notées d'un profil, groupées par mois,
 * avec bottom sheet de détail. `isOwn` : profil de l'utilisateur connecté (note modifiable).
 */
export default function RatedGrid({
  items: initialItems,
  profileId,
  viewerId,
  ownerLabel,
  isOwn,
}: {
  items: RatedSeance[]
  profileId: string
  viewerId: string
  ownerLabel: string
  isOwn: boolean
}) {
  const [items, setItems] = useState(initialItems)
  const [openId, setOpenId] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [editValue, setEditValue] = useState(0)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const clearToast = useCallback(() => setToast(null), [])

  const months = useMemo(() => {
    const groups: { label: string; items: RatedSeance[] }[] = []
    for (const item of items) {
      const last = groups[groups.length - 1]
      if (last && last.label === item.monthLabel) last.items.push(item)
      else groups.push({ label: item.monthLabel, items: [item] })
    }
    return groups
  }, [items])

  const selected = items.find((i) => i.movieId === openId) ?? null

  const close = useCallback(() => {
    setOpenId(null)
    setEditing(false)
  }, [])

  const save = async () => {
    if (!selected || !editValue) return
    setSaving(true)
    const previous = items
    const movieId = selected.movieId
    const apply = (list: RatedSeance[]) =>
      list.map((i) =>
        i.movieId !== movieId
          ? i
          : {
              ...i,
              ownerRating: editValue,
              viewerRating: editValue,
              members: i.members.map((m) => (m.userId === viewerId ? { ...m, rating: editValue } : m)),
            }
      )
    setItems(apply)
    const { error } = await rateMovieAction(movieId, editValue)
    setSaving(false)
    if (error) {
      setItems(previous)
      setToast({ id: Date.now(), text: error, tone: 'error' })
      return
    }
    setEditing(false)
    setToast({ id: Date.now(), text: 'Note modifiée', tone: 'success' })
  }

  if (items.length === 0) return null

  const others = selected ? selected.members.filter((m) => m.userId !== profileId && m.userId !== viewerId) : []
  const groupAverage = selected ? average(selected.members.map((m) => m.rating)) : 0

  return (
    <section aria-labelledby="rated-title" className="space-y-6">
      <h2 id="rated-title" className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
        Séances notées
      </h2>

      {months.map((month) => (
        <div key={month.label} className="space-y-2.5">
          <h3 className="text-[13px] font-semibold text-ink-muted">{month.label}</h3>
          <div className="grid grid-cols-3 gap-2.5">
            {month.items.map((item) => (
              <button
                key={item.movieId}
                type="button"
                onClick={() => setOpenId(item.movieId)}
                aria-label={`${item.title}, noté ${formatRating(item.ownerRating)} sur 5`}
                className="relative aspect-[2/3] overflow-hidden rounded-lg bg-surface-raised transition-transform active:scale-[0.97]"
              >
                {item.posterUrl ? (
                  <Image
                    src={getPosterUrl(item.posterUrl, 'w500')!}
                    alt=""
                    fill
                    sizes="(min-width: 672px) 210px, 33vw"
                    className="object-cover"
                  />
                ) : (
                  <span className="flex h-full w-full flex-col items-center justify-center gap-2 p-2 text-center">
                    <Film className="h-6 w-6 text-ink-faint" />
                    <span className="line-clamp-2 text-[11px] text-ink-faint">{item.title}</span>
                  </span>
                )}
                <span
                  aria-hidden
                  className="absolute bottom-1.5 left-1.5 flex items-center gap-[3px] rounded-full bg-base/80 py-0.5 pl-1.5 pr-[7px] text-xs font-bold leading-[18px] text-ink backdrop-blur-[6px]"
                >
                  <Star className="block h-[11px] w-[11px] shrink-0 text-accent" fill="currentColor" strokeWidth={2} />
                  {formatRating(item.ownerRating)}
                </span>
              </button>
            ))}
          </div>
        </div>
      ))}

      <BottomSheet open={!!selected} onClose={close} labelledBy="rated-sheet-title" height="60vh">
        {selected && (
          <div className="flex flex-col gap-[18px]">
            <div className="flex items-end gap-4">
              <div className="relative h-36 w-24 shrink-0 overflow-hidden rounded-xl bg-surface-raised shadow-lg">
                {selected.posterUrl ? (
                  <Image src={getPosterUrl(selected.posterUrl, 'w200')!} alt="" fill sizes="96px" className="object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Film className="h-6 w-6 text-ink-faint" />
                  </div>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2 pb-0.5">
                <h2 id="rated-sheet-title" className="font-display text-[26px] uppercase leading-[1.05] text-ink">
                  {selected.title}
                </h2>
                {selected.dateLabel && (
                  <p className="flex items-center gap-1.5 text-[13px] text-ink-muted">
                    <Calendar className="block h-3.5 w-3.5 shrink-0 text-ink-faint" strokeWidth={1.5} />
                    {selected.dateLabel}
                  </p>
                )}
              </div>
            </div>

            {editing ? (
              <div className="flex flex-col gap-3.5 rounded-2xl bg-surface-raised p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_0_1px_rgba(255,255,255,0.12)]">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] text-ink-muted">Modifier ma note</span>
                  <span className="font-display text-[32px] leading-none text-ink">{formatRating(editValue)}</span>
                </div>
                <div className="flex justify-center">
                  <StarInput value={editValue} onChange={setEditValue} size={34} hitSize={48} label="Ma note" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button variant="ghost" className="h-12 py-0 font-label" onClick={() => setEditing(false)}>
                    Annuler
                  </Button>
                  <Button className="h-12 py-0 font-label" disabled={saving} onClick={save}>
                    Enregistrer
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 rounded-2xl bg-surface-raised shadow-[inset_0_1px_0_rgba(255,255,255,0.06),0_0_0_1px_rgba(255,255,255,0.12)]">
                  <div className="relative flex flex-col gap-1.5 px-4 py-3.5">
                    <span className="text-[13px] text-ink-muted">{ownerLabel}</span>
                    <div className="flex h-8 items-center gap-2">
                      <span className="font-display text-[32px] leading-none text-ink">{formatRating(selected.ownerRating)}</span>
                      <Stars value={selected.ownerRating} size={14} strokeWidth={1.75} />
                    </div>
                    {isOwn && (
                      <button
                        type="button"
                        aria-label="Modifier ma note"
                        onClick={() => {
                          setEditValue(selected.ownerRating)
                          setEditing(true)
                        }}
                        className="absolute right-0.5 top-0.5 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted transition-colors active:text-ink"
                      >
                        <Pencil className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5 border-l border-border-subtle px-4 py-3.5">
                    <span className="text-[13px] text-ink-muted">Moyenne du groupe</span>
                    <div className="flex h-8 items-center gap-2">
                      <span className="font-display text-[32px] leading-none text-ink-muted">{formatRating(groupAverage)}</span>
                      <span className="text-[13px] text-ink-faint">
                        {selected.members.length} note{selected.members.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {others.length > 0 && (
                  <ul aria-label="Notes du groupe" className="flex flex-col gap-1">
                    {others.map((m) => (
                      <li key={m.userId} className="flex h-9 items-center gap-2.5">
                        <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-raised font-label text-xs font-bold text-ink-muted">
                          {m.avatarUrl ? (
                            <Image src={m.avatarUrl} alt="" fill sizes="28px" className="object-cover" />
                          ) : (
                            m.pseudo[0]?.toUpperCase()
                          )}
                        </span>
                        <span className="flex-1 truncate text-sm text-ink">{m.pseudo}</span>
                        <Stars value={m.rating} size={12} strokeWidth={2} />
                        <span className="w-[26px] text-right text-[13px] font-semibold text-ink-muted">{formatRating(m.rating)}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {!isOwn && selected.viewerRating !== null && (
                  <div className="flex items-center gap-2.5 border-t border-border-subtle pt-3.5">
                    <span className="flex-1 text-[13px] text-ink-muted">Ma note</span>
                    <Stars value={selected.viewerRating} size={12} strokeWidth={2} filledClass="text-ink-muted" />
                    <span className="w-[26px] text-right text-[13px] font-semibold text-ink-muted">
                      {formatRating(selected.viewerRating)}
                    </span>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </BottomSheet>

      <Toast message={toast} onDone={clearToast} />
    </section>
  )
}
