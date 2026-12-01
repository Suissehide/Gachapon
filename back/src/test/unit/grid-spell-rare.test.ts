import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type {
  Effect,
  Spell,
  StatusId,
} from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000

const status = (id: StatusId, pct?: number, durationMs = LONG): Effect => ({
  type: 'STATUS',
  status: id,
  ...(pct !== undefined && { pct }),
  durationMs,
})
const hit = (atkPct: number): Effect => ({ type: 'DAMAGE', atkPct })

const run = (teamA: GridUnit[], teamB: GridUnit[], timeoutMs = 8000) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs } })).log

/** Sort qui ne part qu'après la première attaque de son porteur. */
const later = (effects: Effect[]): Spell =>
  spell('TARGET', effects, { cost: 10, startEnergy: 0 })

/** Tourelle qui lance à t = 0 puis toutes les deux secondes. */
const turret = (effects: Effect[], over: Partial<GridUnit> = {}) =>
  dummy('A0', -1, 0, {
    atk: 100,
    range: 2,
    basicAttack: false,
    energyPerSec: 50,
    spell: spell('TARGET', effects),
    ...over,
  })

const enduring = (over: Partial<GridUnit> = {}) =>
  dummy('B0', 1, 0, { spell: spell('SELF', [status('ENDURE')]), ...over })

describe('dernier souffle', () => {
  it('garde 1 PV sous les coups et sous les ticks', () => {
    const log = run(
      [
        unit('A0', -1, 0, {
          range: 2,
          spell: later([{ type: 'DOT', atkPct: 100, durationMs: 5000 }]),
        }),
      ],
      [enduring({ hp: 150 })],
    )
    expect(ofType(log, 'DEATH')).toHaveLength(0)
    expect(ofType(log, 'ATTACK').at(-1)?.targetHp).toBe(1)
    const ticks = ofType(log, 'DAMAGE').filter((e) => e.kind === 'DOT')
    expect(ticks.length).toBeGreaterThan(0)
    expect(ticks.at(-1)?.targetHp).toBe(1)
  })

  it('se dissipe', () => {
    const log = run(
      [unit('A0', -1, 0, { range: 2, spell: later([{ type: 'DISPEL' }]) })],
      [enduring({ hp: 50 })],
    )
    expect(
      ofType(log, 'STATUS_END').map((e) => [e.targetId, e.status]),
    ).toEqual([['B0', 'ENDURE']])
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['B0'])
  })
})

describe('exécution', () => {
  const execute = (belowPct: number): Effect => ({ type: 'EXECUTE', belowPct })
  const executions = (log: ReturnType<typeof run>) =>
    ofType(log, 'DAMAGE').filter((e) => e.kind === 'EXECUTE')

  it('achève une cible passée sous le seuil par la ligne précédente', () => {
    const log = run([turret([hit(900), execute(15)])], [dummy('B0', 1, 0)])
    expect(executions(log)).toMatchObject([
      { t: 0, sourceId: 'A0', targetId: 'B0', damage: 100, targetHp: 0 },
    ])
    expect(ofType(log, 'DEATH').map((e) => [e.t, e.unitId])).toEqual([
      [0, 'B0'],
    ])
  })

  it('laisse une cible au-dessus du seuil', () => {
    const log = run([turret([hit(500), execute(15)])], [dummy('B0', 1, 0)])
    expect(executions(log)).toHaveLength(0)
  })

  it('ne tue pas un boss', () => {
    const log = run(
      [turret([hit(900), execute(15)])],
      [dummy('B0', 1, 0, { boss: true })],
      1500,
    )
    expect(executions(log)).toHaveLength(0)
    expect(ofType(log, 'DEATH')).toHaveLength(0)
  })

  it('ne traverse pas un dernier souffle', () => {
    const log = run(
      [unit('A0', -1, 0, { range: 2, spell: later([hit(900), execute(15)]) })],
      [enduring()],
      3000,
    )
    expect(executions(log)).toHaveLength(0)
    expect(ofType(log, 'DEATH')).toHaveLength(0)
  })

  it('ignore le bouclier', () => {
    // t = 0 : B0 tombe à 10 %. t = 1 s : B1 le couvre d'un bouclier.
    // Au lancement suivant, seule l'exécution passe, et elle ne consomme pas le bouclier.
    const log = run(
      [
        turret([
          { ...hit(900), when: { if: 'TARGET_HP_ABOVE', pct: 50 } },
          { ...execute(15), when: { if: 'TARGET_HAS', status: 'SHIELD' } },
        ]),
      ],
      [
        dummy('B0', 1, 0),
        dummy('B1', 2, 0, {
          energyPerSec: 100,
          spell: spell(
            'LOWEST_ALLY',
            [{ type: 'SHIELD', maxHpPct: 100, durationMs: LONG }],
            { startEnergy: 0 },
          ),
        }),
      ],
      3000,
    )
    expect(executions(log)).toMatchObject([{ damage: 100 }])
    expect(executions(log)[0]?.t).toBeGreaterThan(1000)
    expect(executions(log)[0]).not.toHaveProperty('absorbed')
    expect(ofType(log, 'STATUS_END')).toHaveLength(0)
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['B0'])
  })

  it.each([0, 21])('refuse un seuil de %d %%', (belowPct) => {
    expect(() =>
      run([turret([execute(belowPct)])], [dummy('B0', 1, 0, { hp: BIG })]),
    ).toThrow(/seuil d’exécution invalide/)
  })
})

describe('vol de bonus', () => {
  const thief = (over: Partial<GridUnit> = {}) =>
    unit('A0', -1, 0, {
      range: 2,
      spell: later([{ type: 'STEAL_BUFFS' }]),
      ...over,
    })
  const buffed = (effects: Effect[], over: Partial<GridUnit> = {}) =>
    dummy('B0', 1, 0, { hp: BIG, spell: spell('SELF', effects), ...over })
  const posed = (log: ReturnType<typeof run>, targetId: string) =>
    ofType(log, 'STATUS').filter((e) => e.targetId === targetId)

  it('prend un bonus avec sa force et sa durée restante', () => {
    const log = run([thief()], [buffed([status('ATK_UP', 30, 4000)])])
    const ends = ofType(log, 'STATUS_END')
    expect(ends.map((e) => [e.targetId, e.status])).toEqual([['B0', 'ATK_UP']])
    const at = ends[0]?.t as number
    expect(at).toBeGreaterThan(0)
    expect(posed(log, 'A0')).toMatchObject([
      { t: at, sourceId: 'A0', status: 'ATK_UP', pct: 30, durationMs: 4000 - at },
    ])
  })

  it('laisse le bouclier', () => {
    const log = run(
      [thief()],
      [
        buffed([
          { type: 'SHIELD', maxHpPct: 50, durationMs: LONG },
          status('DEF_UP', 20),
        ]),
      ],
      4000,
    )
    expect(
      ofType(log, 'STATUS_END').map((e) => [e.targetId, e.status]),
    ).toEqual([['B0', 'DEF_UP']])
  })

  it('perd le bonus si le voleur a déjà mieux', () => {
    const log = run(
      [
        thief(),
        dummy('A1', -1, 1, {
          spell: spell('ALL_ALLIES', [status('ATK_UP', 50)]),
        }),
      ],
      [buffed([status('ATK_UP', 30)])],
    )
    expect(
      ofType(log, 'STATUS_END').map((e) => [e.targetId, e.status]),
    ).toEqual([['B0', 'ATK_UP']])
    expect(posed(log, 'A0').map((e) => e.pct)).toEqual([50])
  })

  it('une régénération volée soigne le voleur', () => {
    const log = run(
      [thief({ hp: BIG })],
      [
        buffed([status('REGEN', 10)], {
          atk: 50,
          range: 2,
          basicAttack: true,
        }),
      ],
    )
    const at = ofType(log, 'STATUS_END')[0]?.t as number
    const heals = ofType(log, 'HEAL')
    expect(heals.some((e) => e.targetId === 'A0' && e.sourceId === 'A0')).toBe(
      true,
    )
    expect(heals.filter((e) => e.targetId === 'B0' && e.t > at + 1000)).toEqual(
      [],
    )
  })
})
