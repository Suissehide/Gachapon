import { describe, expect, it } from '@jest/globals'

import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { toMonsterUnit } from '../../main/domain/combat/grid/monster-unit'
import type { FamilySlug } from '../../main/domain/content/bestiary.definitions'
import { FAMILY_BUILDS } from '../../main/domain/content/monsters/family-builds'
import type { MonsterVariant } from '../../main/domain/content/monsters/monster'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'
import { battle, dummy } from './grid-fixtures'

const variant = (
  archetype: CardArchetype,
  family: FamilySlug = 'slimes',
): MonsterVariant => ({
  family,
  element: 'WATER',
  archetype,
  nameFr: 'x',
  nameEn: 'x',
  spell: {
    id: 'm',
    cost: 100,
    shape: { type: 'TARGET' },
    effects: [{ type: 'DAMAGE', atkPct: 100 }],
  },
})
const at = { id: 'B0', cell: { q: 1, r: 0 } }

describe('toMonsterUnit', () => {
  it('prend les stats de son archétype, inclinées par sa famille, à l’échelle', () => {
    const base = gridBaseStats('RARE', 'TANK')
    const build = FAMILY_BUILDS.minotaurs
    const u = toMonsterUnit({
      ...at,
      variant: variant('TANK', 'minotaurs'),
      scale: 2,
      appearance: 'monsters/minotaurs/MINO-001',
    })
    expect(u.hp).toBe(Math.round(base.hp * build.hp * 2))
    expect(u.atk).toBe(Math.round(base.atk * build.atk * 2))
    expect(u.def).toBe(Math.round(base.def * build.def * 2))
    expect(u.spd).toBe(base.spd + build.spd)
    expect(u.range).toBe(base.range)
    expect(u).toMatchObject({
      element: 'WATER',
      archetype: 'TANK',
      mobile: true,
      imageUrl: 'monsters/minotaurs/MINO-001',
    })
    expect(u.spell?.id).toBe('m')
  })

  it('un Assassin bondit à l’ouverture, les autres non', () => {
    const leaps = (a: CardArchetype) =>
      toMonsterUnit({ ...at, variant: variant(a), scale: 1 }).openingLeap ===
      true
    expect(leaps('ASSASSIN')).toBe(true)
    expect(leaps('MAGE')).toBe(false)
  })

  it('un boss a ses PV multipliés et la marque boss', () => {
    const plain = toMonsterUnit({ ...at, variant: variant('FIGHTER'), scale: 1 })
    const boss = toMonsterUnit({
      ...at,
      variant: variant('FIGHTER'),
      scale: 1,
      boss: true,
      hpMult: 4,
    })
    expect(boss.boss).toBe(true)
    expect(boss.hp).toBe(Math.round(plain.hp * 4))
    expect(plain.boss).toBeUndefined()
  })

  it('reste jouable à très grande échelle', () => {
    const u = toMonsterUnit({ ...at, variant: variant('RANGER'), scale: 50 })
    expect(Number.isInteger(u.hp) && Number.isInteger(u.atk)).toBe(true)
    expect(() =>
      simulateGridBattle(battle([dummy('A0', -1, 0)], [u])),
    ).not.toThrow()
  })
})
