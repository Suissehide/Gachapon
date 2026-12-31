import { describe, expect, it } from 'vitest'

import {
  CROWN,
  cameraLift,
  climbLayout,
  landings,
  roofOf,
  scrollTo,
} from './climbLayout.ts'
import { climbSky } from './climbSky.ts'

/** Étages d'une tour, et un nombre pair : le toit ne s'y pose pas pareil. */
const COUNTS = [20, 25]

const VIEWS = [
  ['ordinateur', 1440, 742],
  ['grand écran', 2300, 1080],
  ['téléphone', 390, 648],
] as const

describe('ascension d’une tour', () => {
  it('les paliers montent en alternant gauche et droite', () => {
    const steps = landings(25)
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i].y).toBeGreaterThan(steps[i - 1].y)
      expect(Math.sign(steps[i].angle)).toBe(-Math.sign(steps[i - 1].angle))
    }
  })

  it.each(
    VIEWS,
  )('%s : chaque étage tient dans la largeur, sans toucher son voisin', (_, w, h) => {
    const { spots, height } = climbLayout(w, h, 25)
    expect(spots).toHaveLength(25)
    for (const [i, { x, y }] of spots.entries()) {
      // Demi-largeur d'une étiquette, puis sa hauteur au-dessus du palier.
      expect(x).toBeGreaterThan(38)
      expect(x).toBeLessThan(w - 38)
      expect(y).toBeGreaterThan(110)
      expect(y).toBeLessThan(height)
      if (i > 1) {
        // Même côté, deux étages plus bas.
        expect(spots[i - 2].y - y).toBeGreaterThan(w < 640 ? 84 : 98)
      }
    }
  })

  it.each(VIEWS)('%s : on peut amener chaque étage dans la vue', (_, w, h) => {
    const layout = climbLayout(w, h, 25)
    for (const [i, { y }] of layout.spots.entries()) {
      const at = y - scrollTo(layout, i, h)
      expect(at).toBeGreaterThan(100)
      // Au-dessus de la barre d'équipe.
      expect(at).toBeLessThan(h - 100)
    }
  })

  it.each(COUNTS)('le toit entier tient dans la vue, à %i étages', (count) => {
    for (const [, w, h] of VIEWS) {
      const { ground, zoom } = climbLayout(w, h, count)
      const tip = ground - (roofOf(count) + CROWN) * 0.857 * zoom
      // Sous les boutons du haut.
      expect(tip).toBeGreaterThan(w < 640 ? 130 : 80)
    }
  })

  it('la caméra monte d’autant que le défilement', () => {
    const layout = climbLayout(1440, 742, 25)
    const up = cameraLift(layout, 100, 742) - cameraLift(layout, 400, 742)
    expect(up * layout.zoom).toBeCloseTo(300)
  })

  it('le ciel part de la brume du décor et finit au sommet', () => {
    const sky = climbSky('forge', { ground: 3000, height: 3300, zoom: 60 })
    expect(sky).toMatch(/^linear-gradient\(to top, #7a3b34 540px, /)
    const stops = [...sky.matchAll(/ (\d+)px/g)].map((m) => Number(m[1]))
    expect(stops).toEqual([...stops].sort((a, b) => a - b))
    expect(stops[stops.length - 1]).toBeLessThanOrEqual(3300)
  })
})
