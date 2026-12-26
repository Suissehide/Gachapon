import { describe, expect, it } from 'vitest'

import { cutoutSize, cutoutUrl } from './cutout.ts'

describe('image détourée', () => {
  it('vit à côté du PNG de la carte', () => {
    expect(cutoutUrl('https://s3/cards/humans/HUM-003.png')).toBe(
      'https://s3/cards/humans/HUM-003-cut.webp',
    )
  })

  it('n’existe pas pour une carte envoyée dans un autre format', () => {
    expect(cutoutUrl('https://s3/cards/ma-carte.webp')).toBeNull()
  })

  it('garde ses proportions, et une petite créature reste lisible', () => {
    const [, tall] = cutoutSize(400, 900)
    const [w, h] = cutoutSize(400, 300)
    expect(w / h).toBeCloseTo(4 / 3)
    expect(h).toBeLessThan(tall)
    expect(h).toBeGreaterThan(tall * 0.6)
  })

  it('borne la largeur des ailes déployées', () => {
    expect(cutoutSize(640, 480)[0]).toBeLessThanOrEqual(2.2)
  })
})
