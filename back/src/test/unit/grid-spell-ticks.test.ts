import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect, StatusId } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000

const status = (id: StatusId, durationMs = LONG, pct?: number): Effect => ({
  type: 'STATUS',
  status: id,
  ...(pct !== undefined && { pct }),
  durationMs,
})
const dot = (atkPct: number, durationMs: number): Effect => ({
  type: 'DOT',
  atkPct,
  durationMs,
})

/** Lanceur qui ne frappe jamais : seuls ses sorts touchent l'ennemi. */
const sniper = (effects: Effect[], over: Partial<GridUnit> = {}) =>
  unit('A0', -1, 0, {
    mobile: false,
    hp: BIG,
    spell: spell('ALL_ENEMIES', effects),
    ...over,
  })

const run = (teamA: GridUnit[], teamB: GridUnit[], timeoutMs = 8000) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs } }))

const ticks = (log: ReturnType<typeof run>['log']) =>
  ofType(log, 'DAMAGE').filter((e) => e.kind === 'DOT')

describe('dégâts sur la durée', () => {
  it('un tick par seconde jusqu’à l’échéance', () => {
    const { log } = run([sniper([dot(50, 3000)])], [dummy('B0', 1, 0)])
    expect(ofType(log, 'STATUS')[0]).toMatchObject({
      t: 0,
      sourceId: 'A0',
      targetId: 'B0',
      status: 'DOT',
      amount: 50,
      durationMs: 3000,
    })
    expect(ticks(log).map((e) => [e.t, e.damage, e.targetHp])).toEqual([
      [1000, 50, 950],
      [2000, 50, 900],
      [3000, 50, 850],
    ])
  })

  it('le dégât est figé à la pose : défense oui, critique et bonus tardif non', () => {
    const amount = (effects: Effect[], a0 = {}, b0 = {}) =>
      ofType(run([sniper(effects, a0)], [dummy('B0', 1, 0, b0)]).log, 'STATUS')[0]
        ?.amount
    expect(amount([dot(50, 3000)], {}, { def: 1000 })).toBe(25)
    expect(amount([dot(50, 3000)], { critRate: 100 })).toBe(50)
    const { log } = run(
      [sniper([dot(50, 3000), { ...status('ATK_UP', LONG, 100), to: 'SELF' }])],
      [dummy('B0', 1, 0)],
    )
    expect(ticks(log).map((e) => e.damage)).toEqual([50, 50, 50])
  })

  it('se cumule trois fois, la plus ancienne pose cède la place', () => {
    const { log } = run(
      [
        sniper([], {
          energyPerSec: 5,
          spell: spell('ALL_ENEMIES', [dot(10, 20_000)], {
            cost: 10,
            startEnergy: 0,
          }),
        }),
      ],
      [dummy('B0', 1, 0, { hp: BIG })],
      12_000,
    )
    const poses = ofType(log, 'STATUS')
    expect(poses.slice(0, 5).map((e) => e.replacedOldest)).toEqual([
      undefined,
      undefined,
      undefined,
      true,
      true,
    ])
    expect(ticks(log).filter((e) => e.t >= 9000 && e.t < 10_000)).toHaveLength(3)
  })

  it('un tick ne brise pas le gel', () => {
    const { log } = run(
      [sniper([status('FREEZE', 4000), dot(50, 3000)])],
      [dummy('B0', 1, 0)],
    )
    expect(ticks(log)).toHaveLength(3)
    expect(ofType(log, 'STATUS_END')).toHaveLength(0)
  })

  it('un tick n’est pas renvoyé', () => {
    // Le poison arrive à t = 2000, bien après le renvoi posé à t = 0.
    const { log } = run(
      [
        sniper([], {
          energyPerSec: 5,
          spell: spell('ALL_ENEMIES', [dot(50, 3000)], {
            cost: 10,
            startEnergy: 0,
          }),
        }),
      ],
      [dummy('B0', 1, 0, { spell: spell('SELF', [status('REFLECT', LONG, 50)]) })],
    )
    // Le lanceur relance ensuite : seules les deux premières poses comptent ici.
    expect(
      ofType(log, 'STATUS')
        .slice(0, 2)
        .map((e) => [e.t, e.status]),
    ).toEqual([
      [0, 'REFLECT'],
      [2000, 'DOT'],
    ])
    expect(ticks(log).length).toBeGreaterThanOrEqual(3)
    expect(ofType(log, 'DAMAGE').some((e) => e.kind === 'REFLECT')).toBe(false)
  })

  it('continue après la mort du lanceur et peut donner la victoire', () => {
    const result = run(
      [sniper([dot(100, 5000)], { hp: 100 }), dummy('A1', -3, 0)],
      [unit('B0', 1, 0, { mobile: false, range: 2, hp: 250 })],
    )
    const death = ofType(result.log, 'DEATH')
    expect(death.map((e) => e.unitId)).toEqual(['A0', 'B0'])
    expect(death[1]?.t).toBe(3000)
    expect(result.log.at(-1)).toEqual({ t: 3000, type: 'WIN', side: 'A' })
    expect(result.won).toBe('A')
  })

  it('un nettoyage arrête les ticks', () => {
    const { log } = run(
      [sniper([dot(50, 6000)])],
      [
        dummy('B0', 1, 0),
        // PV élevés : l'énergie gagnée en subissant les ticks reste négligeable.
        dummy('B1', 3, 0, {
          hp: BIG,
          energyPerSec: 5,
          spell: spell('ALL_ALLIES', [{ type: 'CLEANSE' }], {
            cost: 10,
            startEnergy: 0,
          }),
        }),
      ],
    )
    const ends = ofType(log, 'STATUS_END').filter((e) => e.status === 'DOT')
    expect(ends.map((e) => [e.t, e.targetId]).sort()).toEqual([
      [2000, 'B0'],
      [2000, 'B1'],
    ])
    expect(ticks(log).some((e) => e.t > 2000)).toBe(false)
  })

  it('l’immunité refuse la pose', () => {
    const { log } = run(
      [
        sniper([], {
          spell: spell('ALL_ENEMIES', [dot(50, 3000)], {
            cost: 10,
            startEnergy: 0,
          }),
          energyPerSec: 5,
        }),
      ],
      [dummy('B0', 1, 0, { spell: spell('SELF', [status('IMMUNITY')]) })],
    )
    expect(ofType(log, 'STATUS').find((e) => e.status === 'DOT')?.resisted).toBe(
      'IMMUNITY',
    )
    expect(ticks(log)).toHaveLength(0)
  })
})

describe('régénération', () => {
  it('soigne une part des PV max à chaque tick', () => {
    const { log } = run(
      [
        dummy('A0', -1, 0, {
          hp: 10_000,
          spell: spell('SELF', [status('REGEN', 3000, 5)]),
        }),
      ],
      [unit('B0', 1, 0, { mobile: false, range: 2, spd: 1000 })],
      5000,
    )
    expect(
      ofType(log, 'HEAL').map((e) => [e.t, e.sourceId, e.targetId, e.healed]),
    ).toEqual([
      [1000, 'A0', 'A0', 500],
      [2000, 'A0', 'A0', 500],
      [3000, 'A0', 'A0', 500],
    ])
  })
})

describe('tourelles', () => {
  const turret = (id: string, q: number, effects: Effect[]) =>
    dummy(id, q, 0, {
      atk: 100,
      basicAttack: false,
      energyPerSec: 50,
      spell: spell('ALL_ALLIES', effects, { startEnergy: 0 }),
    })
  const shield: Effect = { type: 'SHIELD', atkPct: 100, durationMs: LONG }

  it('ne frappe jamais et lance au rythme de son énergie', () => {
    const { log } = run(
      [turret('A0', -1, [shield])],
      [dummy('B0', 1, 0, { hp: BIG })],
    )
    expect(ofType(log, 'ATTACK')).toHaveLength(0)
    const casts = ofType(log, 'CAST').map((e) => e.t)
    expect(casts[0]).toBe(2000)
    expect(casts[1]).toBeGreaterThanOrEqual(4000)
    expect(casts[1]).toBeLessThanOrEqual(4200)
  })

  it('ne charge pas pendant un contrôle', () => {
    const { log } = run(
      [turret('A0', -1, [shield])],
      [
        dummy('B0', 1, 0, {
          hp: BIG,
          spell: spell('ALL_ENEMIES', [status('STUN', 3000)]),
        }),
      ],
    )
    expect(ofType(log, 'CAST').find((e) => e.casterId === 'A0')?.t).toBe(5000)
  })

  it('deux tourelles seules finissent en TIMEOUT', () => {
    const started = Date.now()
    const result = run(
      [turret('A0', -1, [shield])],
      [turret('B0', 1, [shield])],
      90_000,
    )
    expect(result.won).toBeNull()
    expect(result.log.at(-1)?.type).toBe('TIMEOUT')
    expect(Date.now() - started).toBeLessThan(1000)
  })
})
