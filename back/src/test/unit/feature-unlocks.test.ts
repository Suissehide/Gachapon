import { describe, expect, it } from '@jest/globals'

import {
  assertFeatureUnlocked,
  isFeatureUnlocked,
} from '../../main/domain/skills/feature-unlocks'

describe('feature-unlocks', () => {
  it('verrouillé tant que le nœud n’est pas pris', () => {
    const effects = { unlockOrders: 0, unlockAlchemy: 1, unlockWanderer: 0 }
    expect(isFeatureUnlocked(effects, 'orders')).toBe(false)
    expect(isFeatureUnlocked(effects, 'alchemy')).toBe(true)
    expect(isFeatureUnlocked(effects, 'wanderer')).toBe(false)
    expect(() =>
      assertFeatureUnlocked(
        { unlockOrders: 0, unlockAlchemy: 0, unlockWanderer: 0 },
        'wanderer',
      ),
    ).toThrow()
    expect(() => assertFeatureUnlocked(effects, 'alchemy')).not.toThrow()
  })
})
