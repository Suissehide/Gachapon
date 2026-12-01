import { describe, expect, it } from '@jest/globals'

import { MAX_PALIER } from '../../main/domain/card-leveling/card-leveling.domain'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  type Effect,
  type Spell,
  validateSpell,
} from '../../main/domain/combat/grid/spell'
import { scaleSpell } from '../../main/domain/combat/grid/spell-scale'
import { spell } from './grid-fixtures'
import { EXAMPLE_SPELLS } from './grid-spell-examples'

const R = DEFAULT_GRID_RULES
const scaled = (effects: Effect[], palier: number, over: Partial<Spell> = {}) =>
  scaleSpell(spell('TARGET', effects, over), palier, R)

describe('scaleSpell', () => {
  const SAMPLE = spell({ type: 'LINE', length: 3 }, [
    { type: 'DAMAGE', atkPct: 100, when: { if: 'TARGET_HP_BELOW', pct: 40 } },
  ])

  it('rend au palier 1 une copie égale', () => {
    const copy = scaleSpell(SAMPLE, 1, R)
    expect(copy).toEqual(SAMPLE)
    expect(copy).not.toBe(SAMPLE)
    expect(copy.effects[0]).not.toBe(SAMPLE.effects[0])
  })

  it('ajoute 8 % par palier aux chiffres', () => {
    expect(
      scaled(
        [
          { type: 'DAMAGE', atkPct: 100, defPct: 50, hits: 3 },
          { type: 'DAMAGE_MAX_HP', pct: 10 },
          { type: 'DOT', casterHpPct: 5, durationMs: 4000 },
          { type: 'HEAL', maxHpPct: 20, to: 'SELF' },
        ],
        4,
      ).effects,
    ).toEqual([
      { type: 'DAMAGE', atkPct: 124, defPct: 62, hits: 3 },
      { type: 'DAMAGE_MAX_HP', pct: 12.4 },
      { type: 'DOT', casterHpPct: 6.2, durationMs: 4000 },
      { type: 'HEAL', maxHpPct: 24.8, to: 'SELF' },
    ])
  })

  it('grossit boucliers, statuts chiffrés, énergie, bombes et invocations', () => {
    const turret = spell('TARGET', [{ type: 'DAMAGE', atkPct: 100 }])
    expect(
      scaled(
        [
          { type: 'SHIELD', atkPct: 50, durationMs: 3000, to: 'SELF' },
          { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
          { type: 'ENERGY_DRAIN', pct: 20 },
          { type: 'BOMB', atkPct: 200, delayMs: 2000 },
          {
            type: 'SUMMON',
            summon: { hpPct: 40, atkPct: 30, range: 2, mobile: false, spell: turret },
          },
        ],
        2,
      ).effects,
    ).toEqual([
      { type: 'SHIELD', atkPct: 54, durationMs: 3000, to: 'SELF' },
      { type: 'STATUS', status: 'DEF_DOWN', pct: 21.6, durationMs: 3000 },
      { type: 'ENERGY_DRAIN', pct: 21.6 },
      { type: 'BOMB', atkPct: 216, delayMs: 2000 },
      {
        type: 'SUMMON',
        summon: { hpPct: 43.2, atkPct: 32.4, range: 2, mobile: false, spell: turret },
      },
    ])
  })

  it('ne touche ni au coût, ni à l’élan, ni à la forme, ni aux seuils, ni aux durées', () => {
    const fixed: Effect[] = [
      { type: 'STATUS', status: 'STUN', durationMs: 1500 },
      { type: 'EXECUTE', belowPct: 15 },
      { type: 'PUSH', cells: 2 },
    ]
    const out = scaleSpell(
      spell({ type: 'LINE', length: 3 }, fixed, { cost: 120, startEnergy: 60 }),
      MAX_PALIER,
      R,
    )
    expect(out).toMatchObject({
      cost: 120,
      startEnergy: 60,
      shape: { type: 'LINE', length: 3 },
      effects: fixed,
    })
    expect(scaleSpell(SAMPLE, MAX_PALIER, R).effects[0]?.when).toEqual({
      if: 'TARGET_HP_BELOW',
      pct: 40,
    })
  })

  it('écrête aux plafonds de la validation', () => {
    const [down, give] = scaleSpell(
      spell('TARGET', [
        { type: 'STATUS', status: 'SPD_DOWN', pct: 95, durationMs: 3000 },
        { type: 'ENERGY_GIVE', pct: 45, to: 'ALL_ALLIES' },
      ]),
      MAX_PALIER,
      R,
    ).effects
    expect(down).toMatchObject({ pct: 99 })
    expect(give).toMatchObject({ pct: 50 })
    const [revive] = scaleSpell(
      spell({ type: 'DEAD_ALLY' }, [{ type: 'REVIVE', hpPct: 45 }], { cost: 200 }),
      MAX_PALIER,
      R,
    ).effects
    expect(revive).toMatchObject({ hpPct: 50 })
  })

  it.each(Object.entries(EXAMPLE_SPELLS))(
    'laisse %s valide au palier maximal',
    (_name, example) => {
      const top = scaleSpell(example as Spell, MAX_PALIER, R)
      expect(() =>
        validateSpell(top, { id: 'x', range: 1, mobile: true }, R),
      ).not.toThrow()
    },
  )
})
