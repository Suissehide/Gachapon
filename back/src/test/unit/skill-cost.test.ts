import { describe, expect, it } from '@jest/globals'
import {
  levelCost,
  levelRangeCost,
} from '../../main/domain/skills/skill-cost'

describe('levelRangeCost', () => {
  const levels = [1, 2, 3, 4].map((level) => ({
    level,
    cost: level >= 3 ? 2 : 1,
  }))
  it('additionne les coûts des niveaux franchis', () => {
    expect(levelRangeCost(levels, 0, 2)).toBe(2)
    expect(levelRangeCost(levels, 1, 4)).toBe(5)
    expect(levelRangeCost(levels, 2, 2)).toBe(0)
  })
  it('un niveau absent coûte 1', () => {
    expect(levelCost(levels, 9)).toBe(1)
  })
})
