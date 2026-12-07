'use client'

import { useState } from 'react'
import { StarGlyph, starFill } from './Stars'

/**
 * Saisie d'une note de 0.5 à 5. Chaque étoile a deux zones de tap :
 * moitié gauche = n − 0.5, moitié droite = n.
 */
export default function StarInput({
  value,
  onChange,
  size = 30,
  hitSize = 44,
  label,
}: {
  value: number
  onChange: (value: number) => void
  size?: number
  hitSize?: number
  label: string
}) {
  const [hover, setHover] = useState(0)
  const shown = hover || value

  return (
    <div role="group" aria-label={label} className="flex" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <div
          key={n}
          className="relative flex items-center justify-center transition-transform active:scale-90"
          style={{ width: hitSize, height: hitSize }}
        >
          <StarGlyph fill={starFill(shown, n)} size={size} />
          <button
            type="button"
            aria-label={`${(n - 0.5).toFixed(1)} étoile${n > 1 ? 's' : ''}`}
            aria-pressed={value === n - 0.5}
            onClick={() => onChange(n - 0.5)}
            onMouseEnter={() => setHover(n - 0.5)}
            className="absolute inset-y-0 left-0 w-1/2"
          />
          <button
            type="button"
            aria-label={`${n} étoile${n > 1 ? 's' : ''}`}
            aria-pressed={value === n}
            onClick={() => onChange(n)}
            onMouseEnter={() => setHover(n)}
            className="absolute inset-y-0 right-0 w-1/2"
          />
        </div>
      ))}
    </div>
  )
}
