import { Star } from 'lucide-react'
import { clsx } from 'clsx'

/** Une étoile pleine, à moitié pleine ou vide (contour + remplissage coupé). */
export function StarGlyph({
  fill,
  size,
  filledClass = 'text-accent',
  emptyClass = 'text-ink-faint',
  strokeWidth = 1.5,
}: {
  fill: 0 | 0.5 | 1
  size: number
  filledClass?: string
  emptyClass?: string
  strokeWidth?: number
}) {
  return (
    <span className="relative block shrink-0 leading-none" style={{ width: size, height: size }} aria-hidden>
      <Star
        size={size}
        strokeWidth={strokeWidth}
        className={clsx('absolute inset-0 block', fill > 0 ? filledClass : emptyClass)}
      />
      <span className="absolute inset-y-0 left-0 block overflow-hidden leading-none" style={{ width: `${fill * 100}%` }}>
        <Star size={size} strokeWidth={strokeWidth} fill="currentColor" className={clsx('block', filledClass)} />
      </span>
    </span>
  )
}

export function starFill(value: number, index: number): 0 | 0.5 | 1 {
  if (value >= index) return 1
  if (value >= index - 0.5) return 0.5
  return 0
}

/** Affichage en lecture seule d'une note sur 5, demi-étoiles comprises. */
export default function Stars({
  value,
  size = 14,
  gap = 1,
  filledClass,
  emptyClass,
  strokeWidth,
  className,
}: {
  value: number
  size?: number
  gap?: number
  filledClass?: string
  emptyClass?: string
  strokeWidth?: number
  className?: string
}) {
  return (
    <span
      role="img"
      aria-label={`${value.toFixed(1)} sur 5`}
      className={clsx('flex items-center', className)}
      style={{ gap }}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <StarGlyph
          key={i}
          fill={starFill(value, i)}
          size={size}
          filledClass={filledClass}
          emptyClass={emptyClass}
          strokeWidth={strokeWidth}
        />
      ))}
    </span>
  )
}
