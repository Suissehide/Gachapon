import { describe, expect, it } from '@jest/globals'

import {
  type GridBattleInput,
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

const status = (id: StatusId, pct?: number, durationMs = LONG): Effect => ({
  type: 'STATUS',
  status: id,
  ...(pct !== undefined && { pct }),
  durationMs,
})

/** Attaquant à distance qui lance à t = 0. */
const caster = (
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<GridUnit> = {},
) => unit('A0', -1, 0, { range: 2, spell: spell(shape, effects), ...over })

/** Sort qui ne part qu'après la première attaque de son porteur. */
const later = (shape: Shape['type'], effects: Effect[]): Spell =>
  spell(shape, effects, { cost: 10, startEnergy: 0 })

const run = (
  teamA: GridUnit[],
  teamB: GridUnit[],
  over: Partial<GridBattleInput> = {},
) =>
  simulateGridBattle(
    battle(teamA, teamB, { rules: { timeoutMs: 8000 }, ...over }),
  ).log

/** Les attaques de `id` après l'instant 0, où partent les sorts prêts. */
const hitsOf = (log: ReturnType<typeof run>, id = 'A0') =>
  ofType(log, 'ATTACK').filter((e) => e.attackerId === id && e.t > 0)

describe('dégâts en pourcentage des PV max', () => {
  const damage = (target: Partial<GridUnit>) =>
    ofType(
      run([caster('TARGET', [{ type: 'DAMAGE_MAX_HP', pct: 20 }])], [
        dummy('B0', 1, 0, target),
      ]),
      'DAMAGE',
    )[0]?.damage

  it('retire une part des PV max, sans défense ni critique', () => {
    expect(damage({})).toBe(200)
    expect(damage({ def: 5000 })).toBe(200)
  })

  it('est plafonné sur l’attaque du lanceur', () => {
    expect(damage({ hp: BIG })).toBe(300)
  })
})

describe('soins', () => {
  /** B0 blesse A0 ; A1, hors de portée, soigne le plus blessé. */
  const healing = (effect: Effect, a0: Partial<GridUnit> = {}) =>
    run(
      [
        dummy('A0', -1, 0, a0),
        dummy('A1', -3, 0, { atk: 100, spell: spell('LOWEST_ALLY', [effect]) }),
        dummy('A2', -3, 1),
      ],
      [unit('B0', 1, 0, { mobile: false, range: 2, atk: 500 })],
    )

  it('attend qu’un allié soit blessé, puis soigne le plus atteint', () => {
    const log = healing({ type: 'HEAL', atkPct: 150 }, { hp: BIG })
    const cast = ofType(log, 'CAST')[0]
    expect(cast?.t).toBeGreaterThanOrEqual(ofType(log, 'ATTACK')[0]?.t ?? 0)
    expect(cast?.targetIds).toEqual(['A0'])
    expect(ofType(log, 'HEAL')[0]).toMatchObject({
      sourceId: 'A1',
      targetId: 'A0',
      healed: 150,
    })
  })

  it('ne dépasse pas les PV max', () => {
    const heal = ofType(healing({ type: 'HEAL', atkPct: 900 }), 'HEAL')[0]
    expect(heal?.targetHp).toBe(1000)
    expect(heal?.healed).toBeLessThanOrEqual(900)
  })

  it('se mesure aussi sur les PV max de la cible', () => {
    expect(
      ofType(healing({ type: 'HEAL', maxHpPct: 10 }), 'HEAL')[0]?.healed,
    ).toBe(100)
  })

  it('un soin pur ne part jamais si personne n’est blessé', () => {
    const result = simulateGridBattle(
      battle(
        [
          unit('A0', -1, 0),
          dummy('A1', -3, 0, {
            atk: 100,
            spell: spell('ALL_ALLIES', [{ type: 'HEAL', atkPct: 100 }]),
          }),
        ],
        [dummy('B0', 1, 0, { hp: 300 })],
      ),
    )
    expect(result.won).toBe('A')
    expect(ofType(result.log, 'CAST')).toHaveLength(0)
  })

  it('l’anti-soin réduit les soins reçus', () => {
    const log = run(
      [caster('TARGET', [status('ANTI_HEAL', 50)])],
      [
        dummy('B0', 1, 0, {
          spell: spell('SELF', [{ type: 'HEAL', maxHpPct: 10 }]),
        }),
      ],
    )
    expect(ofType(log, 'HEAL')[0]?.healed).toBe(50)
  })
})

describe('boucliers', () => {
  const shielded = (effects: Effect[]) =>
    run(
      [dummy('A0', -1, 0, { atk: 100, spell: spell('SELF', effects) })],
      [unit('B0', 1, 0, { mobile: false, range: 2 })],
    )
  const shield = (atkPct: number, durationMs = LONG): Effect => ({
    type: 'SHIELD',
    atkPct,
    durationMs,
  })

  it('absorbe les dégâts avant les PV, puis tombe', () => {
    const log = shielded([shield(200)])
    expect(ofType(log, 'STATUS')[0]).toMatchObject({
      t: 0,
      sourceId: 'A0',
      targetId: 'A0',
      status: 'SHIELD',
      amount: 200,
      durationMs: LONG,
    })
    const hits = ofType(log, 'ATTACK')
    expect(hits.slice(0, 3).map((e) => [e.absorbed, e.targetHp])).toEqual([
      [100, 1000],
      [100, 1000],
      [undefined, 900],
    ])
    // Un coup absorbé ne retire pas de PV : il ne rapporte pas d'énergie.
    expect(hits[1]?.targetEnergy).toBe(0)
    expect(hits[2]?.targetEnergy).toBe(15)
    const end = ofType(log, 'STATUS_END')[0]
    expect(end).toMatchObject({ t: hits[1]?.t, status: 'SHIELD' })
  })

  it('n’absorbe plus après son échéance', () => {
    const late = ofType(shielded([shield(5000, 1000)]), 'ATTACK').filter(
      (e) => e.t >= 1000,
    )
    expect(late.length).toBeGreaterThan(0)
    expect(late.every((e) => e.absorbed === undefined)).toBe(true)
  })

  it('un bouclier plus petit ne remplace pas un plus grand', () => {
    const poses = ofType(shielded([shield(200), shield(100)]), 'STATUS')
    expect(poses.map((e) => e.amount)).toEqual([200])
  })
})

describe('bonus et malus de stats', () => {
  it('ATK_UP augmente les attaques du porteur', () => {
    const log = run(
      [caster('SELF', [status('ATK_UP', 50)])],
      [dummy('B0', 1, 0, { hp: BIG })],
    )
    expect(ofType(log, 'STATUS')[0]).toMatchObject({
      status: 'ATK_UP',
      pct: 50,
      durationMs: LONG,
    })
    expect(hitsOf(log)[0]?.damage).toBe(150)
  })

  it('DEF_DOWN fait passer plus de dégâts', () => {
    const log = run(
      [caster('TARGET', [status('DEF_DOWN', 50)])],
      [dummy('B0', 1, 0, { hp: BIG, def: 1000 })],
    )
    expect(hitsOf(log)[0]?.damage).toBe(67)
  })

  it('SPD_UP raccourcit l’intervalle d’attaque', () => {
    const hits = hitsOf(
      run(
        [caster('SELF', [status('SPD_UP', 50)])],
        [dummy('B0', 1, 0, { hp: BIG })],
      ),
    )
    expect((hits[2]?.t ?? 0) - (hits[1]?.t ?? 0)).toBe(1000)
  })

  it('un statut expire à son échéance', () => {
    const hits = hitsOf(
      run(
        [caster('SELF', [status('ATK_UP', 50, 2000)])],
        [dummy('B0', 1, 0, { hp: BIG })],
      ),
    )
    expect(hits.filter((e) => e.t < 2000).every((e) => e.damage === 150)).toBe(
      true,
    )
    expect(hits.filter((e) => e.t >= 2000).every((e) => e.damage === 100)).toBe(
      true,
    )
  })

  it('MARK augmente les dégâts de toutes les sources', () => {
    const log = run(
      [caster('TARGET', [status('MARK', 50)]), unit('A1', -2, 0, { range: 4 })],
      [dummy('B0', 1, 0, { hp: BIG })],
    )
    expect(hitsOf(log, 'A0')[0]?.damage).toBe(150)
    expect(hitsOf(log, 'A1')[0]?.damage).toBe(150)
  })
})

describe('protections', () => {
  it('INVINCIBLE empêche de perdre des PV, pas de recevoir un malus', () => {
    const log = run(
      [caster('TARGET', [status('ATK_DOWN', 30)])],
      [dummy('B0', 1, 0, { spell: spell('SELF', [status('INVINCIBLE')]) })],
    )
    expect(hitsOf(log)[0]).toMatchObject({ damage: 100, targetHp: 1000 })
    const pose = ofType(log, 'STATUS').find((e) => e.status === 'ATK_DOWN')
    expect(pose?.targetId).toBe('B0')
    expect(pose?.resisted).toBeUndefined()
  })

  it('IMMUNITY refuse les nouveaux malus', () => {
    const log = run(
      [
        unit('A0', -1, 0, {
          range: 2,
          spell: later('TARGET', [status('DEF_DOWN', 50)]),
        }),
      ],
      [
        dummy('B0', 1, 0, {
          hp: BIG,
          def: 1000,
          spell: spell('SELF', [status('IMMUNITY')]),
        }),
      ],
    )
    const pose = ofType(log, 'STATUS').find((e) => e.status === 'DEF_DOWN')
    expect(pose?.resisted).toBe('IMMUNITY')
    expect(hitsOf(log).every((e) => e.damage === 50)).toBe(true)
  })
})

describe('résistance des boss', () => {
  const posed = (boss: boolean) =>
    ofType(
      run(
        [
          caster('TARGET', [
            status('ATK_DOWN', 70),
            status('SPD_DOWN', 25),
            status('DEF_DOWN', 70),
          ]),
        ],
        [dummy('B0', 1, 0, { hp: BIG, ...(boss && { boss }) })],
      ),
      'STATUS',
    )
      .slice(0, 3)
      .map((e) => `${e.status} ${e.pct}`)

  it('plafonne à 40 % les baisses d’ATQ et de vitesse, pas celle de DEF', () => {
    expect(posed(true)).toEqual(['ATK_DOWN 40', 'SPD_DOWN 25', 'DEF_DOWN 70'])
    expect(posed(false)).toEqual(['ATK_DOWN 70', 'SPD_DOWN 25', 'DEF_DOWN 70'])
  })
})

describe('nettoyage et dissipation', () => {
  it('CLEANSE retire les malus et garde les bonus', () => {
    const log = run(
      [
        caster('SELF', [status('ATK_UP', 50)], { range: 4 }),
        dummy('A1', -3, 0, {
          energyPerSec: 2,
          spell: later('ALL_ALLIES', [{ type: 'CLEANSE' }]),
        }),
      ],
      [
        dummy('B0', 1, 0, {
          hp: BIG,
          range: 4,
          spell: spell('ALL_ENEMIES', [
            status('ATK_DOWN', 30),
            status('MARK', 30),
          ]),
        }),
      ],
    )
    const ends = ofType(log, 'STATUS_END').filter((e) => e.targetId === 'A0')
    expect(ends.map((e) => e.status).sort()).toEqual(['ATK_DOWN', 'MARK'])
    const cleansedAt = ends[0]?.t ?? 0
    const hits = hitsOf(log)
    expect(hits.find((e) => e.t < cleansedAt)?.damage).toBe(105)
    expect(hits.find((e) => e.t > cleansedAt)?.damage).toBe(150)
  })

  it('DISPEL retire les bonus et le bouclier', () => {
    const log = run(
      [unit('A0', -1, 0, { range: 2, spell: later('TARGET', [{ type: 'DISPEL' }]) })],
      [
        dummy('B0', 1, 0, {
          hp: BIG,
          spell: spell('SELF', [
            status('DEF_UP', 50),
            { type: 'SHIELD', maxHpPct: 10, durationMs: LONG },
          ]),
        }),
      ],
    )
    const ends = ofType(log, 'STATUS_END').filter((e) => e.targetId === 'B0')
    expect(ends.map((e) => e.status).sort()).toEqual(['DEF_UP', 'SHIELD'])
  })
})

describe('lignes sur soi et conditions sur les statuts', () => {
  it('une ligne « sur soi » ne s’applique qu’une fois', () => {
    const log = run(
      [
        caster({ type: 'CONE', length: 2 }, [
          HIT,
          { type: 'SHIELD', atkPct: 50, durationMs: LONG, to: 'SELF' },
        ]),
      ],
      [dummy('B0', 1, 0), dummy('B1', 1, -1, { hp: 2000 })],
    )
    expect(ofType(log, 'CAST')[0]?.targetIds).toHaveLength(2)
    expect(ofType(log, 'STATUS')).toMatchObject([
      { status: 'SHIELD', targetId: 'A0' },
    ])
  })

  /** Nombre d'entrées de `type` produites par chacun des deux premiers sorts. */
  const perCast = (effects: Effect[], type: 'DAMAGE' | 'STATUS') => {
    const log = run(
      [unit('A0', -1, 0, { range: 2, spell: later('TARGET', effects) })],
      [dummy('B0', 1, 0, { hp: BIG })],
    )
    return ofType(log, 'CAST')
      .slice(0, 2)
      .map(
        (cast) =>
          ofType(log, type).filter(
            (e) => e.t === cast.t && !('status' in e && e.status === 'MARK'),
          ).length,
      )
  }

  it('TARGET_HAS regarde les statuts présents avant le sort', () => {
    const marked: Effect = {
      ...HIT,
      when: { if: 'TARGET_HAS', status: 'MARK' },
    }
    expect(perCast([status('MARK', 50), marked], 'DAMAGE')).toEqual([0, 1])
  })

  it('TARGET_HAS_DEBUFF sur une ligne « sur soi » regarde la cible', () => {
    const guard: Effect = {
      type: 'SHIELD',
      atkPct: 50,
      durationMs: LONG,
      to: 'SELF',
      when: { if: 'TARGET_HAS_DEBUFF' },
    }
    expect(perCast([status('MARK', 50), guard], 'STATUS')).toEqual([0, 1])
  })

  it('ALL_ALLIES inclut le lanceur', () => {
    const log = run(
      [
        caster('ALL_ALLIES', [status('DEF_UP', 20)]),
        unit('A1', -2, 0),
      ],
      [dummy('B0', 1, 0)],
    )
    expect(ofType(log, 'CAST')[0]?.targetIds).toEqual(['A0', 'A1'])
  })
})
