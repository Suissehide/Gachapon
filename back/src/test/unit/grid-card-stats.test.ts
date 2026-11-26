import { describe, expect, it } from '@jest/globals'

import {
  MAX_PALIER,
  maxLevelInPalier,
} from '../../main/domain/card-leveling/card-leveling.domain'
import { computeFinalStats } from '../../main/domain/combat/combat-stats.domain'
import {
  gridBaseStats,
  ROLE_STAT,
} from '../../main/domain/combat/grid/grid-card-stats'
import { defenseFactor } from '../../main/domain/combat/grid/grid-damage'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { MAIN_STAT_SCALE } from '../../main/domain/content/equipment.definitions'
import {
  CARD_ARCHETYPES,
  type CardArchetype,
} from '../../main/types/domain/combat/archetype.types'
import type { CardRarity } from '../../main/types/domain/gacha/gacha.types'

const RARITIES: CardRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
]

describe('gridBaseStats', () => {
  it('rend la référence pour une commune Équilibrée', () => {
    expect(gridBaseStats('COMMON', 'BALANCED')).toEqual({
      hp: 560,
      atk: 66,
      def: 36,
      spd: 100,
      range: 2,
    })
  })

  it('donne 35 % de plus à une légendaire qu’à une commune, hors vitesse et portée', () => {
    for (const archetype of CARD_ARCHETYPES) {
      const c = gridBaseStats('COMMON', archetype)
      const l = gridBaseStats('LEGENDARY', archetype)
      for (const key of ['hp', 'atk', 'def'] as const) {
        expect(l[key] / c[key]).toBeCloseTo(1.35, 1)
      }
      expect([l.spd, l.range]).toEqual([c.spd, c.range])
    }
  })

  it('fixe portée et vitesse par archétype', () => {
    const of = (a: CardArchetype) => {
      const s = gridBaseStats('RARE', a)
      return [a, s.range, s.spd]
    }
    expect(CARD_ARCHETYPES.map(of)).toEqual([
      ['TANK', 1, 90],
      ['SUPPORT', 3, 95],
      ['FIGHTER', 1, 100],
      ['BALANCED', 2, 100],
      ['RANGER', 4, 105],
      ['ASSASSIN', 1, 115],
      ['MAGE', 3, 100],
    ])
  })
})

describe('survie à niveau égal', () => {
  const fragile = gridBaseStats('COMMON', 'MAGE')
  const strong = gridBaseStats('LEGENDARY', 'MAGE')
  const hit =
    strong.atk * defenseFactor(fragile.def, 0, DEFAULT_GRID_RULES)

  it('un Mage commun encaisse 4 attaques d’un Mage légendaire', () => {
    expect(fragile.hp / Math.round(hit)).toBeGreaterThanOrEqual(4)
  })

  it('et 3 quand celui-ci a l’avantage élémentaire', () => {
    const boosted = Math.round(hit * DEFAULT_GRID_RULES.elementAdvantageMult)
    expect(fragile.hp / boosted).toBeGreaterThanOrEqual(3)
  })
})

describe('plat puis %', () => {
  const roleStat = (
    rarity: CardRarity,
    archetype: CardArchetype,
    level: number,
    palier: number,
    kind: 'Flat' | 'Pct',
  ) => {
    const base = gridBaseStats(rarity, archetype)
    const key = ROLE_STAT[archetype]
    const bonus = `${key}${kind}`
    const stats = computeFinalStats({
      baseHp: base.hp,
      baseAtk: base.atk,
      baseDef: base.def,
      baseSpd: base.spd,
      level,
      palier,
      finishes: [],
      equipment: [{ [bonus]: MAIN_STAT_SCALE[bonus]?.LEGENDARY }],
      baseStats: { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 },
    })
    return stats[key]
  }
  const each = (check: (r: CardRarity, a: CardArchetype) => void) => {
    for (const rarity of RARITIES) {
      for (const archetype of CARD_ARCHETYPES) {
        check(rarity, archetype)
      }
    }
  }

  it('le plat bat le % au niveau 1', () => {
    each((r, a) => {
      expect(roleStat(r, a, 1, 1, 'Flat')).toBeGreaterThan(
        roleStat(r, a, 1, 1, 'Pct'),
      )
    })
  })

  it('le % bat le plat au niveau et au palier maximaux', () => {
    const top = maxLevelInPalier(MAX_PALIER)
    each((r, a) => {
      expect(roleStat(r, a, top, MAX_PALIER, 'Pct')).toBeGreaterThan(
        roleStat(r, a, top, MAX_PALIER, 'Flat'),
      )
    })
  })
})
