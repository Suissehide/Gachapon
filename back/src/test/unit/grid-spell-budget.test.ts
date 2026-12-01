import { describe, expect, it } from '@jest/globals'

import type {
  Effect,
  Shape,
  Spell,
} from '../../main/domain/combat/grid/spell'
import {
  budgetTarget,
  inBudget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'

const sheet = (
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<Spell> = {},
): Spell => ({
  id: 's',
  cost: 100,
  shape: typeof shape === 'string' ? ({ type: shape } as Shape) : shape,
  effects,
  ...over,
})
const hit = (atkPct: number): Extract<Effect, { type: 'DAMAGE' }> => ({
  type: 'DAMAGE',
  atkPct,
})
const budget = (s: Spell) => spellBudget(s, 'BALANCED')

describe('spellBudget', () => {
  it('vaut 1 pour un coup de 100 % d’ATQ sur une cible', () => {
    expect(budget(sheet('TARGET', [hit(100)]))).toBeCloseTo(1, 5)
  })

  it('monte avec les dégâts, les coups et la zone', () => {
    const one = budget(sheet('TARGET', [hit(100)]))
    expect(budget(sheet('TARGET', [hit(150)]))).toBeGreaterThan(one)
    expect(budget(sheet('TARGET', [{ ...hit(100), hits: 2 }]))).toBeCloseTo(
      2 * one,
      5,
    )
    expect(budget(sheet('ALL_ENEMIES', [hit(100)]))).toBeGreaterThan(
      budget(sheet('TARGET_ADJACENT', [hit(100)])),
    )
  })

  it('baisse avec une condition et avec le coût', () => {
    const one = budget(sheet('TARGET', [hit(100)]))
    expect(
      budget(sheet('TARGET', [{ ...hit(100), when: { if: 'ALLY_DEAD' } }])),
    ).toBeLessThan(one)
    expect(budget(sheet('TARGET', [hit(100)], { cost: 140 }))).toBeLessThan(one)
  })

  it('compte l’élan', () => {
    expect(
      budget(sheet('TARGET', [hit(100)], { startEnergy: 100 })),
    ).toBeGreaterThan(budget(sheet('TARGET', [hit(100)])))
  })

  it('fait payer un contrôle à sa durée', () => {
    const stun = (durationMs: number) =>
      budget(sheet('TARGET', [{ type: 'STATUS', status: 'STUN', durationMs }]))
    expect(stun(2000)).toBeCloseTo(2 * stun(1000), 5)
  })

  it('compte une ligne pour les alliés à part de la forme', () => {
    const heal = (to: Effect['to']): Effect => ({
      type: 'HEAL',
      atkPct: 100,
      to,
    })
    expect(
      budget(sheet('ALL_ENEMIES', [heal('ALL_ALLIES')])),
    ).toBeGreaterThan(budget(sheet('ALL_ENEMIES', [heal('LOWEST_ALLY')])))
    expect(budget(sheet('ALL_ENEMIES', [heal('SELF')]))).toBeCloseTo(
      budget(sheet('TARGET', [heal('SELF')])),
      5,
    )
  })

  it('pèse une frappe selon la défense à la défense de l’archétype', () => {
    const strike = sheet('TARGET', [{ type: 'DAMAGE', defPct: 100 }])
    expect(spellBudget(strike, 'TANK')).toBeGreaterThan(
      spellBudget(strike, 'MAGE') * 3,
    )
  })

  it('accepte ±15 % autour de la cible', () => {
    const t = budgetTarget('MAGE')
    const fits = (value: number) => inBudget(value, 'MAGE')
    expect([t, t * 1.15, t * 0.85].map(fits)).toEqual([true, true, true])
    expect([t * 1.2, t * 0.8].map(fits)).toEqual([false, false])
  })
})
