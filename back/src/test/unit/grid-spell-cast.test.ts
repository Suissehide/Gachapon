import { describe, expect, it } from '@jest/globals'

import {
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect, Shape } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }
const BIG = 100_000

/** Lanceur à distance, prêt à lancer dès le début. */
const caster = (
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<GridUnit> = {},
) => unit('A0', -1, 0, { range: 2, spell: spell(shape, effects), ...over })

/** Les entrées `DAMAGE` du lanceur au même instant que son premier `CAST`. */
function firstCastDamage(log: GridLogEntry[], casterId = 'A0') {
  const cast = ofType(log, 'CAST').find((e) => e.casterId === casterId)
  return ofType(log, 'DAMAGE').filter(
    (e) => e.sourceId === casterId && e.t === cast?.t,
  )
}

const firstCast = (teamA: GridUnit[], teamB: GridUnit[]) =>
  ofType(simulateGridBattle(battle(teamA, teamB)).log, 'CAST')[0]

describe('énergie', () => {
  it('chaque attaque rapporte de l’énergie, le sort part jauge pleine', () => {
    const { log } = simulateGridBattle(
      battle(
        [caster('TARGET', [HIT], { spell: spell('TARGET', [HIT], { startEnergy: 0 }) })],
        [dummy('B0', 1, 0, { hp: BIG })],
        { rules: { timeoutMs: 40_000 } },
      ),
    )
    const mine = log.filter(
      (e) => e.type === 'ATTACK' || e.type === 'CAST',
    )
    const tenth = mine.slice(0, 10)
    expect(
      tenth.map((e) => (e.type === 'ATTACK' ? e.attackerEnergy : null)),
    ).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
    expect(mine[10]?.type).toBe('CAST')
    expect(mine[11]).toMatchObject({ type: 'ATTACK', attackerEnergy: 10 })
  })

  it('perdre des PV rapporte de l’énergie', () => {
    const { log } = simulateGridBattle(
      battle(
        [
          unit('A0', -1, 0, {
            mobile: false,
            hp: BIG,
            spell: spell('TARGET', [HIT], { startEnergy: 0 }),
          }),
        ],
        [unit('B0', 1, 0, { mobile: false, range: 2, atk: 2000 })],
        { rules: { timeoutMs: 10_000 } },
      ),
    )
    const hits = ofType(log, 'ATTACK')
    // 2000 PV sur 100 000 : 2 % des PV max, soit 1 d'énergie par coup.
    expect(hits.slice(0, 3).map((e) => e.targetEnergy)).toEqual([1, 2, 3])
    expect(hits.every((e) => e.attackerEnergy === undefined)).toBe(true)
  })

  it('l’élan fait partir le sort dès le début', () => {
    const { log } = simulateGridBattle(
      battle([caster('TARGET', [HIT])], [dummy('B0', 1, 0)]),
    )
    expect(log[0]).toMatchObject({
      t: 0,
      type: 'CAST',
      casterId: 'A0',
      spellId: 'sort',
      targetIds: ['B0'],
      targetId: 'B0',
      durationMs: 500,
    })
  })

  it('sans sort, aucune entrée ne porte d’énergie', () => {
    const { log } = simulateGridBattle(
      battle([unit('A0', -1, 0)], [unit('B0', 1, 0)]),
    )
    for (const e of ofType(log, 'ATTACK')) {
      expect(e.attackerEnergy).toBeUndefined()
      expect(e.targetEnergy).toBeUndefined()
    }
    expect(ofType(log, 'CAST')).toHaveLength(0)
  })

  it('le lanceur ne fait rien d’autre pendant le lancement', () => {
    const { log } = simulateGridBattle(
      battle([caster('TARGET', [HIT])], [dummy('B0', 1, 0, { hp: BIG })], {
        rules: { timeoutMs: 5000 },
      }),
    )
    const next = log.find((e) => e.type === 'ATTACK')
    expect(next?.t).toBeGreaterThanOrEqual(500)
  })
})

describe('dégâts d’un sort', () => {
  const damageOf = (effects: Effect[], over: Partial<GridUnit> = {}) =>
    firstCastDamage(
      simulateGridBattle(
        battle([caster('TARGET', effects, over)], [dummy('B0', 1, 0, { hp: BIG })]),
      ).log,
    )

  it('frappe à hauteur de la part d’attaque', () => {
    expect(damageOf([{ type: 'DAMAGE', atkPct: 180 }])).toMatchObject([
      { kind: 'SPELL', targetId: 'B0', damage: 180, targetHp: BIG - 180 },
    ])
  })

  it('plusieurs coups donnent plusieurs entrées', () => {
    expect(
      damageOf([{ type: 'DAMAGE', atkPct: 60, hits: 3 }]).map((e) => e.damage),
    ).toEqual([60, 60, 60])
  })

  it('se mesure aussi sur la défense et les PV du lanceur', () => {
    expect(
      damageOf([{ type: 'DAMAGE', defPct: 200 }], { def: 150 })[0]?.damage,
    ).toBe(300)
    expect(damageOf([{ type: 'DAMAGE', casterHpPct: 10 }])[0]?.damage).toBe(
      100,
    )
    expect(
      damageOf([{ type: 'DAMAGE', atkPct: 100, casterHpPct: 10 }])[0]?.damage,
    ).toBe(200)
  })

  it('peut être critique', () => {
    expect(damageOf([HIT], { critRate: 100, critDmg: 200 })[0]).toMatchObject({
      damage: 200,
      crit: true,
    })
  })

  it('une cible tuée ne reçoit pas les lignes suivantes', () => {
    const { log } = simulateGridBattle(
      battle([caster('TARGET', [HIT, HIT])], [dummy('B0', 1, 0, { hp: 50 })]),
    )
    expect(log.map((e) => e.type)).toEqual(['CAST', 'DAMAGE', 'DEATH', 'WIN'])
  })

  it('même entrée, même journal', () => {
    const input = battle(
      [caster({ type: 'CONE', length: 2 }, [HIT]), unit('A1', -2, 1)],
      [unit('B0', 1, 0), unit('B1', 1, -1), unit('B2', 2, 0)],
    )
    expect(simulateGridBattle(input)).toEqual(simulateGridBattle(input))
  })
})

describe('formes ennemies', () => {
  it('TARGET_ADJACENT touche la cible et ses voisines', () => {
    const cast = firstCast(
      [caster('TARGET_ADJACENT', [HIT])],
      [dummy('B0', 1, 0), dummy('B1', 2, -1), dummy('B2', 3, -1)],
    )
    expect(cast?.targetIds).toEqual(['B0', 'B1'])
    expect(cast?.cells).toHaveLength(7)
  })

  it('LINE traverse la cible', () => {
    const cast = firstCast(
      [caster({ type: 'LINE', length: 3 }, [HIT])],
      [dummy('B0', 1, 0), dummy('B1', 2, 0), dummy('B2', 1, 1)],
    )
    expect(cast?.targetIds).toEqual(['B0', 'B1'])
    expect(cast?.cells).toEqual([
      { q: 0, r: 0 },
      { q: 1, r: 0 },
      { q: 2, r: 0 },
    ])
  })

  it('CONE touche autour de la direction de la cible', () => {
    const cast = firstCast(
      [caster({ type: 'CONE', length: 2 }, [HIT])],
      [dummy('B0', 1, 0), dummy('B1', 1, -1, { hp: 2000 }), dummy('B2', 2, 0)],
    )
    expect(cast?.targetId).toBe('B0')
    expect([...(cast?.targetIds ?? [])].sort()).toEqual(['B0', 'B1'])
  })

  it('RING attend qu’un ennemi soit dans le rayon', () => {
    const { log } = simulateGridBattle(
      battle(
        [caster({ type: 'RING', radius: 2 }, [HIT], { range: 1 })],
        [dummy('B0', 2, 0), dummy('B1', 3, 0)],
      ),
    )
    expect(log[0]?.type).toBe('MOVE')
    expect(log[1]).toMatchObject({ type: 'CAST', t: 400, targetIds: ['B0'] })
  })

  it('FARTHEST_ENEMY part sans cible à portée', () => {
    const cast = firstCast(
      [caster('FARTHEST_ENEMY', [HIT], { range: 1 })],
      [dummy('B0', 1, 0), dummy('B1', 3, 0)],
    )
    expect(cast).toMatchObject({ t: 0, targetIds: ['B1'] })
    expect(cast?.targetId).toBeUndefined()
  })

  it('WEAKEST_ENEMY compare les pourcentages de PV', () => {
    const { log } = simulateGridBattle(
      battle(
        [
          unit('A0', -1, 0, {
            range: 4,
            spell: spell('WEAKEST_ENEMY', [HIT], { cost: 10, startEnergy: 0 }),
          }),
        ],
        [dummy('B0', 1, 0, { hp: BIG }), dummy('B1', 3, 0, { hp: 500 })],
        { rules: { timeoutMs: 5000 } },
      ),
    )
    expect(ofType(log, 'CAST')[0]?.targetIds).toEqual(['B0'])
  })

  it('ALL_ENEMIES touche tout le monde, du plus proche au plus loin', () => {
    const cast = firstCast(
      [caster('ALL_ENEMIES', [HIT])],
      [dummy('B2', 3, 0), dummy('B0', 1, 0), dummy('B1', 2, 0)],
    )
    expect(cast?.targetIds).toEqual(['B0', 'B1', 'B2'])
  })
})

describe('conditions', () => {
  const when = (condition: Effect['when']): Effect => ({ ...HIT, when: condition })
  const count = (effects: Effect[], over: Partial<GridUnit> = {}) =>
    firstCastDamage(
      simulateGridBattle(
        battle([caster('TARGET', effects, over)], [dummy('B0', 1, 0)]),
      ).log,
    ).length

  it('filtrent une ligne selon la cible ou le lanceur', () => {
    expect(count([HIT, when({ if: 'TARGET_HP_ABOVE', pct: 50 })])).toBe(2)
    expect(count([HIT, when({ if: 'TARGET_HP_BELOW', pct: 50 })])).toBe(1)
    expect(count([HIT, when({ if: 'CASTER_HP_BELOW', pct: 50 })])).toBe(1)
    expect(count([HIT, when({ if: 'ALLY_DEAD' })])).toBe(1)
  })

  it('sont évaluées avant toute ligne', () => {
    expect(
      count([
        { type: 'DAMAGE', atkPct: 600 },
        when({ if: 'TARGET_HP_BELOW', pct: 50 }),
      ]),
    ).toBe(1)
  })

  it('voient un allié mort et un lanceur blessé', () => {
    const tap: Effect = { type: 'DAMAGE', atkPct: 1 }
    const { log } = simulateGridBattle(
      battle(
        [
          unit('A0', -1, 0, {
            range: 2,
            hp: BIG,
            spell: spell(
              'TARGET',
              [
                tap,
                { ...tap, when: { if: 'ALLY_DEAD' } },
                { ...tap, when: { if: 'CASTER_HP_BELOW', pct: 100 } },
              ],
              { cost: 10, startEnergy: 0 },
            ),
          }),
          // À distance égale, B0 vise le plus faible : A1 tombe au premier coup.
          dummy('A1', -1, 1, { hp: 50 }),
        ],
        [unit('B0', 1, 0, { mobile: false, range: 2, hp: BIG })],
        { rules: { timeoutMs: 10_000 } },
      ),
    )
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['A1'])
    const lastCast = ofType(log, 'CAST').at(-1)
    expect(
      ofType(log, 'DAMAGE').filter((e) => e.t === lastCast?.t),
    ).toHaveLength(3)
  })

  it('deviennent vraies quand la cible faiblit', () => {
    const tap: Effect = { type: 'DAMAGE', atkPct: 1 }
    const { log } = simulateGridBattle(
      battle(
        [
          unit('A0', -1, 0, {
            range: 2,
            spell: spell(
              'TARGET',
              [tap, { ...tap, when: { if: 'TARGET_HP_BELOW', pct: 50 } }],
              { cost: 10, startEnergy: 0 },
            ),
          }),
        ],
        [dummy('B0', 1, 0, { hp: 300 })],
      ),
    )
    const perCast = ofType(log, 'CAST').map(
      (cast) => ofType(log, 'DAMAGE').filter((e) => e.t === cast.t).length,
    )
    expect(perCast.slice(0, 2)).toEqual([1, 2])
  })
})
