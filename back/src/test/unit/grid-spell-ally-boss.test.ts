import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const BLESS = spell('ALLY_BOSS', [{ type: 'HEAL', atkPct: 100 }], {
  startEnergy: 0,
})

/** Totem : immobile, sans attaque, qui charge sa jauge avec le temps. */
const totem = (id: string, q: number, r: number, over: Partial<GridUnit> = {}) =>
  dummy(id, q, r, {
    atk: 50,
    hp: BIG,
    basicAttack: false,
    energyPerSec: 100,
    spell: BLESS,
    ...over,
  })

const run = (teamA: GridUnit[], teamB: GridUnit[], seed = 'graine') =>
  simulateGridBattle(battle(teamA, teamB, { seed, rules: { timeoutMs: 6000 } }))

describe('forme « boss allié »', () => {
  const foe = unit('B0', 3, 0, { atk: 30, hp: BIG, range: 6, mobile: false })

  it('vise le boss allié, jamais un autre allié ni le lanceur', () => {
    const { log } = run(
      [
        totem('A0', -3, 0),
        dummy('A1', -2, 0, { hp: BIG }),
        dummy('A2', -1, 0, { hp: BIG, boss: true }),
      ],
      [foe],
    )
    const heals = ofType(log, 'HEAL')
    expect(ofType(log, 'CAST').some((c) => c.casterId === 'A0')).toBe(true)
    expect(heals.every((h) => h.targetId === 'A2')).toBe(true)
  })

  it('avec deux boss, vise toujours le premier', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const { log } = run(
        [
          totem('A0', -3, 0),
          dummy('A1', -1, 0, { hp: BIG, boss: true }),
          dummy('A2', -2, 0, { hp: BIG, boss: true }),
        ],
        [foe],
        seed,
      )
      const casts = ofType(log, 'CAST').filter((c) => c.casterId === 'A0')
      expect(casts.length).toBeGreaterThan(0)
      expect(casts.every((c) => c.targetIds.join() === 'A1')).toBe(true)
    }
  })

  it('n’est plus lancée une fois le boss mort, sans casser le combat', () => {
    const { log } = run(
      [totem('A0', -3, 0), dummy('A1', -1, 0, { hp: 20, boss: true })],
      [unit('B0', 1, 0, { atk: 100, hp: BIG })],
    )
    const death = ofType(log, 'DEATH').find((d) => d.unitId === 'A1')
    expect(death).toBeDefined()
    expect(
      ofType(log, 'CAST').filter(
        (c) => c.casterId === 'A0' && c.t > (death?.t ?? 0),
      ),
    ).toHaveLength(0)
  })

  it('un boss ne se vise pas lui-même', () => {
    const { log } = run(
      [totem('A0', -1, 0, { boss: true })],
      [foe],
    )
    expect(ofType(log, 'CAST')).toHaveLength(0)
  })

  it('se décrit dans les deux langues', () => {
    expect(describeSpell(BLESS, 'fr')[0]).toBe('S’applique au boss allié.')
    expect(describeSpell(BLESS, 'en')[0]).toBe('Applies to the allied boss.')
  })
})
