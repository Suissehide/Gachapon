import { Vector3 } from 'three'
import { expect, it } from 'vitest'

import { ACTS, type TransmuteRarity } from './acts.ts'
import { createDropSim, KIND, MAX_BITS, stepDrops } from './dropSim.ts'
import type { TideState } from './Tide.tsx'

it.each(
  Object.keys(ACTS) as TransmuteRarity[],
)('%s : les gouttes naissent au bord de la bulle, retombent, puis il ne reste rien', (rarity) => {
  const sim = createDropSim()
  const tide = {
    time: 0,
    level: 0.2,
    pop: 0.001,
    bubble: new Vector3(0, 0.55, 0.33),
  } as TideState
  const seen = new Set<number>()
  for (let i = 0; i < 60 * 6; i++) {
    const view = { wide: 1.6, share: 1 }
    stepDrops(sim, 1 / 60, tide, ACTS[rarity].splash, view)
    tide.time += 1 / 60
    tide.pop += 1 / 60
    expect(sim.bits.length).toBeLessThanOrEqual(MAX_BITS)
    for (const b of sim.bits) {
      seen.add(b.kind)
      expect(Number.isFinite(b.x + b.y + b.r)).toBe(true)
      // Au-dessus du breuvage, tout vient du contour de la bulle
      if (i === 0 && b.y > 0.45) {
        expect(Math.hypot(b.x, b.y - 0.55)).toBeGreaterThan(0.25)
      }
    }
  }
  expect(seen.size).toBe(Object.keys(KIND).length)
  expect(sim.bits).toHaveLength(0)
})
