import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type {
  Effect,
  Shape,
  Spell,
  StatusId,
} from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }

const status = (id: StatusId, durationMs = LONG, pct?: number): Effect => ({
  type: 'STATUS',
  status: id,
  ...(pct !== undefined && { pct }),
  durationMs,
})

const later = (shape: Shape['type'] | Shape, effects: Effect[]): Spell =>
  spell(shape, effects, { cost: 10, startEnergy: 0 })

/** Attaquant à distance, increvable, qui lance à t = 0. */
const caster = (effects: Effect[], over: Partial<GridUnit> = {}) =>
  unit('A0', -1, 0, {
    range: 2,
    hp: BIG,
    spell: spell('TARGET', effects),
    ...over,
  })

/** Ennemi fixe qui frappe A0 à distance. */
const archer = (over: Partial<GridUnit> = {}) =>
  unit('B0', 1, 0, { mobile: false, range: 2, hp: BIG, ...over })

const run = (teamA: GridUnit[], teamB: GridUnit[], timeoutMs = 10_000) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs } })).log

describe('étourdissement', () => {
  it('la cible n’agit pas et ne charge pas pendant la durée', () => {
    const log = run(
      [caster([status('STUN', 2000)])],
      [archer({ spell: spell('TARGET', [HIT], { startEnergy: 0 }) })],
    )
    const mine = ofType(log, 'ATTACK').filter((e) => e.attackerId === 'B0')
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((e) => e.t >= 2000)).toBe(true)
    const taken = ofType(log, 'ATTACK').filter((e) => e.targetId === 'B0')
    expect(taken.some((e) => e.t < 2000)).toBe(true)
    expect(taken.filter((e) => e.t < 2000).every((e) => e.targetEnergy === 0)).toBe(
      true,
    )
    expect(taken.find((e) => e.t >= 2000)?.targetEnergy).toBeGreaterThan(0)
  })

  it('ne se renouvelle ni pendant le contrôle ni pendant l’immunité', () => {
    const log = run(
      [caster([], { spell: later('TARGET', [status('STUN', 2000)]) })],
      [dummy('B0', 1, 0, { hp: BIG })],
      12_000,
    )
    const poses = ofType(log, 'STATUS')
    expect(poses.slice(0, 4).map((e) => e.resisted)).toEqual([
      undefined,
      'CONTROL',
      'CONTROL',
      undefined,
    ])
    expect((poses[3]?.t ?? 0) - (poses[0]?.t ?? 0)).toBeGreaterThanOrEqual(5000)
  })

  it('un nettoyage rend la main aussitôt', () => {
    const log = run(
      [caster([status('STUN', 8000)], { atk: 0 })],
      [
        archer(),
        dummy('B1', 3, 0, {
          energyPerSec: 5,
          spell: later('ALL_ALLIES', [{ type: 'CLEANSE' }]),
        }),
      ],
    )
    const end = ofType(log, 'STATUS_END').find((e) => e.status === 'STUN')
    expect(end?.t).toBe(2000)
    expect(ofType(log, 'ATTACK').find((e) => e.attackerId === 'B0')?.t).toBe(
      2000,
    )
  })
})

describe('gel', () => {
  const frozen = (teamB: GridUnit[]) => {
    const log = run([caster([status('FREEZE', 8000)])], teamB)
    const firstHit = ofType(log, 'ATTACK').find((e) => e.attackerId === 'A0')
    return { log, firstHit }
  }

  it('se brise au premier coup direct', () => {
    const { log, firstHit } = frozen([archer()])
    expect(ofType(log, 'STATUS_END')[0]).toMatchObject({
      t: firstHit?.t,
      targetId: 'B0',
      status: 'FREEZE',
    })
    const back = ofType(log, 'ATTACK').find((e) => e.attackerId === 'B0')
    expect(back?.t).toBeGreaterThanOrEqual(firstHit?.t ?? 0)
    expect(back?.t).toBeLessThan(8000)
  })

  it('se brise même si le coup est absorbé', () => {
    const { log, firstHit } = frozen([
      archer(),
      dummy('B1', 3, 0, {
        spell: spell('ALL_ALLIES', [
          { type: 'SHIELD', maxHpPct: 50, durationMs: LONG },
        ]),
      }),
    ])
    expect(firstHit?.absorbed).toBe(100)
    expect(
      ofType(log, 'STATUS_END').some(
        (e) => e.status === 'FREEZE' && e.t === firstHit?.t,
      ),
    ).toBe(true)
  })
})

describe('silence', () => {
  it('bloque le sort, pas les attaques ni la charge', () => {
    const log = run(
      [caster([status('SILENCE', 6000)])],
      [archer({ spell: later('TARGET', [HIT]) })],
    )
    const casts = ofType(log, 'CAST').filter((e) => e.casterId === 'B0')
    expect(casts[0]?.t).toBeGreaterThanOrEqual(6000)
    expect(casts[0]?.t).toBeLessThan(8000)
    const early = ofType(log, 'ATTACK').filter(
      (e) => e.attackerId === 'B0' && e.t < 6000,
    )
    expect(early.length).toBeGreaterThan(1)
    expect(early.at(-1)?.attackerEnergy).toBe(10)
  })
})

describe('provocation', () => {
  it('force la cible, jusqu’à la mort du provocateur', () => {
    const log = run(
      [
        dummy('A0', -2, 0, {
          hp: 250,
          spell: spell('ALL_ENEMIES', [status('TAUNT')]),
        }),
        dummy('A1', -1, 1, { hp: BIG }),
      ],
      [unit('B0', 2, 0, { mobile: false, range: 4 })],
    )
    const death = ofType(log, 'DEATH').find((e) => e.unitId === 'A0')?.t ?? 0
    const hits = ofType(log, 'ATTACK').filter((e) => e.t > 0)
    expect(death).toBeGreaterThan(0)
    expect(
      hits.filter((e) => e.t <= death).every((e) => e.targetId === 'A0'),
    ).toBe(true)
    expect(
      ofType(log, 'STATUS_END').find((e) => e.status === 'TAUNT'),
    ).toMatchObject({ t: death, targetId: 'B0' })
    const after = hits.filter((e) => e.t > death)
    expect(after.length).toBeGreaterThan(0)
    expect(after.every((e) => e.targetId === 'A1')).toBe(true)
  })
})

describe('riposte', () => {
  const guard = (over: Partial<GridUnit> = {}) =>
    dummy('A0', -1, 0, {
      atk: 100,
      hp: BIG,
      spell: spell('SELF', [status('COUNTER')]),
      ...over,
    })

  it('répond à chaque attaque de base reçue, hors de son horloge', () => {
    const log = run(
      [guard()],
      [
        unit('B0', 1, 0, {
          hp: BIG,
          spell: spell('SELF', [status('COUNTER')]),
        }),
      ],
    )
    const hits = ofType(log, 'ATTACK')
    const counters = hits.filter((e) => e.counter)
    expect(counters.length).toBeGreaterThan(4)
    for (const [index, hit] of hits.entries()) {
      const previous = hits[index - 1]
      if (hit.counter) {
        // Jamais de riposte à une riposte, et aucune énergie d'attaque gagnée.
        expect(previous).toMatchObject({
          t: hit.t,
          attackerId: hit.targetId,
          targetId: hit.attackerId,
        })
        expect(previous?.counter).toBeUndefined()
        expect(hit.attackerEnergy).toBe(previous?.targetEnergy)
      }
    }
    const own = hits.filter((e) => e.attackerId === 'A0' && !e.counter)
    expect((own[2]?.t ?? 0) - (own[1]?.t ?? 0)).toBe(1500)
  })

  it('pas de riposte hors de portée', () => {
    const log = run([guard()], [archer()])
    expect(ofType(log, 'ATTACK').length).toBeGreaterThan(2)
    expect(ofType(log, 'ATTACK').some((e) => e.counter)).toBe(false)
  })

  it('pas de riposte sous contrôle', () => {
    const log = run(
      [
        dummy('A0', -1, 0, { atk: 100, hp: BIG }),
        dummy('A1', -3, 0, { spell: spell('ALL_ALLIES', [status('COUNTER')]) }),
      ],
      [
        unit('B0', 1, -1, { hp: BIG }),
        dummy('B1', 1, 0, {
          spell: spell({ type: 'RING', radius: 2 }, [status('STUN')]),
        }),
      ],
    )
    const taken = ofType(log, 'ATTACK').filter((e) => e.targetId === 'A0')
    expect(taken.length).toBeGreaterThan(2)
    expect(ofType(log, 'ATTACK').some((e) => e.counter)).toBe(false)
  })
})

describe('renvoi', () => {
  const mirror = (extra: Effect[] = []) =>
    dummy('A0', -1, 0, {
      hp: BIG,
      spell: spell('SELF', [status('REFLECT', LONG, 50), ...extra]),
    })

  it('renvoie une part des PV perdus, sans jamais tuer', () => {
    const log = run(
      [mirror()],
      [
        archer({
          hp: 1000,
          spell: spell('SELF', [status('REFLECT', LONG, 50)]),
        }),
      ],
      40_000,
    )
    const hits = ofType(log, 'ATTACK').filter((e) => e.t > 0)
    const reflected = ofType(log, 'DAMAGE')
    expect(reflected.length).toBe(hits.length)
    expect(reflected[0]).toMatchObject({
      kind: 'REFLECT',
      sourceId: 'A0',
      targetId: 'B0',
      damage: 50,
      targetHp: 950,
    })
    expect(reflected.every((e) => e.sourceId === 'A0')).toBe(true)
    expect(reflected.at(-1)?.targetHp).toBe(1)
    expect(ofType(log, 'DEATH')).toHaveLength(0)
  })

  it('ne renvoie rien d’un coup absorbé', () => {
    const log = run(
      [mirror([{ type: 'SHIELD', maxHpPct: 50, durationMs: LONG }])],
      [archer()],
    )
    expect(ofType(log, 'ATTACK').length).toBeGreaterThan(2)
    expect(ofType(log, 'DAMAGE')).toHaveLength(0)
  })
})
