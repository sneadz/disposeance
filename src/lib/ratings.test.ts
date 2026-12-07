import { describe, expect, it } from 'vitest'
import { formatRating, formatSeanceDate, isValidRating } from './ratings'

describe('isValidRating', () => {
  it('accepte les demi-étoiles de 0.5 à 5', () => {
    for (const v of [0.5, 1, 2.5, 4, 4.5, 5]) expect(isValidRating(v)).toBe(true)
  })
  it('refuse le reste', () => {
    for (const v of [0, 5.5, 3.3, -1, Number.NaN]) expect(isValidRating(v)).toBe(false)
  })
})

describe('formatRating', () => {
  it('affiche toujours une décimale', () => {
    expect(formatRating(4)).toBe('4.0')
    expect(formatRating(3.5)).toBe('3.5')
  })
})

describe('formatSeanceDate', () => {
  it('formate en heure de Paris', () => {
    // 6 déc. 2026 19:30 UTC = 20:30 à Paris
    expect(formatSeanceDate('2026-12-06T19:30:00Z')).toBe('Dim. 6 déc · 20:30')
  })
  it('gère une date absente', () => {
    expect(formatSeanceDate(null)).toBe('')
  })
})
