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
  const card = { y: 0.55, halfW: 0.15, halfH: 0.22 }
  const seen = new Set<number>()
  for (let i = 0; i < 60 * 6; i++) {
    stepDrops(sim, 1 / 60, tide, ACTS[rarity].splash, {
      wide: 1.6,
      share: 1,
      card,
    })
    tide.time += 1 / 60
    tide.pop += 1 / 60
    expect(sim.bits.length).toBeLessThanOrEqual(MAX_BITS)
    for (const b of sim.bits) {
      seen.add(b.kind)
      expect(Number.isFinite(b.x + b.y + b.r)).toBe(true)
      if (b.kind === KIND.splat) {
        expect(Math.abs(b.x)).toBeGreaterThan(card.halfW)
      } else if (i === 0) {
        expect(Math.hypot(b.x, b.y - 0.55)).toBeGreaterThan(0.25)
      }
    }
  }
  expect(seen.size).toBe(4)
  expect(sim.bits).toHaveLength(0)
})
