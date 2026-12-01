import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect, Spell } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }
const give = (pct: number): Effect => ({ type: 'ENERGY_GIVE', pct })

const run = (teamA: GridUnit[], teamB: GridUnit[], timeoutMs = 8000) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs } })).log

/** Un sort que son porteur immobile ne lancera jamais : seule sa jauge compte. */
const gauge = (cost: number, startEnergy: number): Spell =>
  spell('TARGET', [HIT], { cost, startEnergy })

const giver = (id: string, q: number, r: number, pct = 30) =>
  unit(id, q, r, { spell: spell('ALL_ALLIES', [give(pct)]) })

const TARGET = [dummy('B0', 1, 0, { hp: BIG })]

describe('don d’énergie', () => {
  it('donne une part de la jauge de chaque allié', () => {
    const log = run(
      [
        giver('A0', -1, 0),
        dummy('A1', -1, 1, { spell: gauge(100, 0) }),
        dummy('A2', -2, 1, { spell: gauge(200, 0) }),
      ],
      TARGET,
    )
    expect(
      ofType(log, 'ENERGY')
        .map((e) => [e.sourceId, e.targetId, e.delta, e.targetEnergy])
        .sort(),
    ).toEqual([
      ['A0', 'A1', 30, 30],
      ['A0', 'A2', 60, 60],
    ])
  })

  it('ne dépasse pas la jauge', () => {
    const log = run(
      [giver('A0', -1, 0), dummy('A1', -1, 1, { spell: gauge(100, 90) })],
      TARGET,
    )
    expect(ofType(log, 'ENERGY')[0]).toMatchObject({
      delta: 10,
      targetEnergy: 100,
    })
  })

  it('ignore le lanceur et les unités sans sort', () => {
    const log = run([giver('A0', -1, 0), dummy('A1', -1, 1)], TARGET)
    expect(ofType(log, 'CAST').length).toBeGreaterThan(0)
    expect(ofType(log, 'ENERGY')).toHaveLength(0)
  })

  it('ignore un second don avant que le receveur ait lancé', () => {
    const log = run(
      [
        giver('A0', -1, 0),
        dummy('A1', -1, 1, { spell: gauge(100, 0) }),
        giver('A2', -2, 1),
      ],
      TARGET,
    )
    expect(
      ofType(log, 'ENERGY').filter((e) => e.targetId === 'A1'),
    ).toHaveLength(1)
  })

  it('ne laisse pas des donneurs se relancer en boucle', () => {
    const turret = (id: string, q: number, r: number) =>
      dummy(id, q, r, {
        basicAttack: false,
        energyPerSec: 10,
        spell: spell('ALL_ALLIES', [give(50)], { startEnergy: 0 }),
      })
    const log = run(
      [turret('A0', -1, 0), turret('A1', -1, 1), turret('A2', -2, 1)],
      TARGET,
      30_000,
    )
    // Seule, une tourelle lance à 10, 20 et 30 s. Un don par cycle au plus
    // ramène le cycle à 5 s, jamais en dessous.
    for (const id of ['A0', 'A1', 'A2']) {
      const casts = ofType(log, 'CAST').filter((e) => e.casterId === id)
      expect(casts).toHaveLength(4)
      const gaps = casts.slice(1).map((e, i) => e.t - (casts[i]?.t ?? 0))
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(5000)
    }
  })
})

describe('retrait d’énergie', () => {
  const drain = (b0: Partial<GridUnit>) =>
    ofType(
      run(
        [
          unit('A0', -1, 0, {
            range: 2,
            spell: spell('TARGET', [{ type: 'ENERGY_DRAIN', pct: 50 }]),
          }),
        ],
        [dummy('B0', 1, 0, { hp: BIG, ...b0 })],
      ),
      'ENERGY',
    ).filter((e) => e.t === 0)

  it('retire une part de la jauge, sans passer sous zéro', () => {
    expect(drain({ spell: gauge(100, 80) })[0]).toMatchObject({
      delta: -50,
      targetEnergy: 30,
    })
    expect(drain({ spell: gauge(100, 20) })[0]).toMatchObject({
      delta: -20,
      targetEnergy: 0,
    })
  })

  it('n’écrit rien quand il n’y a rien à retirer', () => {
    expect(drain({ spell: gauge(100, 0) })).toHaveLength(0)
    expect(drain({})).toHaveLength(0)
  })
})

describe('validation de l’énergie', () => {
  const check = (s: Spell) => () =>
    simulateGridBattle(battle([unit('A0', -1, 0, { spell: s })], []))

  it.each<[string, Spell, RegExp]>([
    ['don nul', spell('ALL_ALLIES', [give(0)]), /énergie invalide/],
    ['don de plus de 50 %', spell('ALL_ALLIES', [give(51)]), /énergie invalide/],
    [
      'don à soi-même',
      spell('TARGET', [HIT, { ...give(20), to: 'SELF' }]),
      /à soi-même/,
    ],
    ['don à des ennemis', spell('TARGET', [give(20)]), /amical/],
    [
      'retrait sur des alliés',
      spell('ALL_ALLIES', [{ type: 'ENERGY_DRAIN', pct: 20 }]),
      /offensif/,
    ],
  ])('refuse un %s', (_name, s, message) => {
    expect(check(s)).toThrow(message)
  })

  it('accepte un don à l’équipe sur un sort offensif', () => {
    expect(
      check(spell('TARGET', [HIT, { ...give(20), to: 'ALL_ALLIES' }])),
    ).not.toThrow()
  })
})
