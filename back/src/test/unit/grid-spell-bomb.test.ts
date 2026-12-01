import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000

const bomb = (delayMs = 2000, atkPct = 200): Effect => ({
  type: 'BOMB',
  atkPct,
  delayMs,
})

const run = (teamA: GridUnit[], teamB: GridUnit[], timeoutMs = 3000) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs } })).log

/** Tourelle qui ne fait que poser des bombes sur B0. */
const bomber = (over: Partial<GridUnit> = {}, effect = bomb()) =>
  dummy('A0', -1, 0, {
    atk: 100,
    range: 2,
    basicAttack: false,
    energyPerSec: 50,
    spell: spell('TARGET', [effect]),
    ...over,
  })

/** B0 porte la bombe, B1 est à côté, B2 à deux cases. */
const squad = (b0: Partial<GridUnit> = {}): GridUnit[] => [
  dummy('B0', 1, 0, { hp: BIG, ...b0 }),
  dummy('B1', 2, 0, { hp: BIG }),
  dummy('B2', 3, 0, { hp: BIG }),
]

const blasts = (log: ReturnType<typeof run>) =>
  ofType(log, 'DAMAGE').filter((e) => e.kind === 'BOMB')
const poses = (log: ReturnType<typeof run>) =>
  ofType(log, 'STATUS').filter((e) => e.status === 'BOMB')

describe('bombe', () => {
  it('explose à l’échéance sur le porteur et ses voisins', () => {
    const log = run([bomber()], squad())
    expect(poses(log)[0]).toMatchObject({
      t: 0,
      sourceId: 'A0',
      targetId: 'B0',
      amount: 200,
      durationMs: 2000,
    })
    expect(
      blasts(log).map((e) => [e.t, e.sourceId, e.targetId, e.damage]),
    ).toEqual([
      [2000, 'A0', 'B0', 200],
      [2000, 'A0', 'B1', 200],
    ])
  })

  it('épargne le camp du poseur', () => {
    // A1 marche jusqu'au contact de B0 avant l'explosion.
    const log = run([bomber(), unit('A1', -1, 1, { hp: BIG })], squad())
    expect(blasts(log).map((e) => e.targetId)).toEqual(['B0', 'B1'])
  })

  it('ignore une seconde pose sur le même porteur', () => {
    const log = run([bomber({ energyPerSec: 100 }, bomb(3000))], squad(), 3200)
    expect(poses(log)).toHaveLength(1)
    expect(blasts(log).filter((e) => e.targetId === 'B0')).toHaveLength(1)
  })

  it('est désamorcée par un nettoyage', () => {
    const log = run(
      [bomber()],
      [
        dummy('B0', 1, 0, { hp: BIG }),
        dummy('B1', 2, 0, {
          hp: BIG,
          energyPerSec: 100,
          spell: spell('ALL_ALLIES', [{ type: 'CLEANSE' }], { startEnergy: 0 }),
        }),
      ],
      3500,
    )
    expect(
      ofType(log, 'STATUS_END').map((e) => [e.targetId, e.status]),
    ).toContainEqual(['B0', 'BOMB'])
    expect(blasts(log)).toHaveLength(0)
  })

  it('est refusée par une immunité', () => {
    const log = run(
      [bomber({ energyPerSec: 100, spell: spell('TARGET', [bomb()], { startEnergy: 0 }) })],
      squad({
        spell: spell('SELF', [
          { type: 'STATUS', status: 'IMMUNITY', durationMs: LONG },
        ]),
      }),
    )
    expect(poses(log).length).toBeGreaterThan(0)
    expect(poses(log).every((e) => e.resisted === 'IMMUNITY')).toBe(true)
    expect(blasts(log)).toHaveLength(0)
  })

  it('n’explose pas si le porteur meurt avant', () => {
    const log = run(
      [bomber(), unit('A1', -1, 1, { hp: BIG })],
      squad({ hp: 100 }),
    )
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['B0'])
    expect(blasts(log)).toHaveLength(0)
  })

  it('explose même si le poseur est mort', () => {
    const log = run(
      [bomber(), dummy('A1', -2, 1, { hp: BIG })],
      [
        dummy('B0', 1, 0, { hp: BIG }),
        unit('B1', 2, 0, { hp: BIG, mobile: false, range: 3, atk: 5000 }),
      ],
    )
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['A0'])
    expect(blasts(log).map((e) => [e.sourceId, e.targetId])).toEqual([
      ['A0', 'B0'],
      ['A0', 'B1'],
    ])
  })

  it('brise le gel de ceux qu’elle touche', () => {
    const log = run(
      [
        bomber(),
        dummy('A1', -2, 1, {
          energyPerSec: 100,
          spell: spell(
            'ALL_ENEMIES',
            [{ type: 'STATUS', status: 'FREEZE', durationMs: 5000 }],
            { startEnergy: 0 },
          ),
        }),
      ],
      squad(),
      2500,
    )
    expect(
      ofType(log, 'STATUS_END')
        .filter((e) => e.status === 'FREEZE')
        .map((e) => e.targetId)
        .sort(),
    ).toEqual(['B0', 'B1'])
  })

  it('n’est pas renvoyée', () => {
    const log = run(
      [bomber()],
      squad({
        spell: spell('SELF', [
          { type: 'STATUS', status: 'REFLECT', pct: 50, durationMs: LONG },
        ]),
      }),
    )
    expect(blasts(log)).toHaveLength(2)
    expect(ofType(log, 'DAMAGE').some((e) => e.kind === 'REFLECT')).toBe(false)
  })

  it.each([1000, 6000])('refuse un délai de %d ms', (delayMs) => {
    expect(() => run([bomber({}, bomb(delayMs))], squad())).toThrow(
      /délai de bombe invalide/,
    )
  })

  it('refuse une bombe sans puissance', () => {
    expect(() =>
      run([bomber({}, { type: 'BOMB', delayMs: 2000 })], squad()),
    ).toThrow(/aucune part/)
  })
})
