import { describe, expect, it } from '@jest/globals'

import { FAMILIES } from '../../main/domain/content/bestiary.definitions'
import { FAMILY_BUILDS } from '../../main/domain/content/monsters/family-builds'

describe('gabarits de famille', () => {
  const builds = Object.entries(FAMILY_BUILDS)

  it('en donne un à chaque famille du bestiaire', () => {
    expect(Object.keys(FAMILY_BUILDS).sort()).toEqual(
      Object.keys(FAMILIES).sort(),
    )
  })

  it.each(builds)('%s reste une inclinaison, pas un autre monstre', (_f, b) => {
    for (const mult of [b.hp, b.atk, b.def]) {
      expect(mult).toBeGreaterThanOrEqual(0.85)
      expect(mult).toBeLessThanOrEqual(1.15)
    }
    const product = b.hp * b.atk * b.def
    expect(product).toBeGreaterThanOrEqual(0.9)
    expect(product).toBeLessThanOrEqual(1.1)
    expect(Number.isInteger(b.spd)).toBe(true)
    expect(Math.abs(b.spd)).toBeLessThanOrEqual(10)
  })

  it('distingue les familles entre elles', () => {
    expect(new Set(builds.map(([, b]) => JSON.stringify(b))).size).toBeGreaterThanOrEqual(8)
  })
})
