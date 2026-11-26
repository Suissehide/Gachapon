import { describe, expect, it } from '@jest/globals'

import {
  type GridLogEntry,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { battle, unit } from './grid-fixtures'

const ofType = <T extends GridLogEntry['type']>(log: GridLogEntry[], type: T) =>
  log.filter((e): e is Extract<GridLogEntry, { type: T }> => e.type === type)

describe('boucle de combat', () => {
  it('est déterministe pour une graine, et varie avec elle', () => {
    const run = (seed: string) =>
      simulateGridBattle(
        battle(
          [
            unit('A0', -1, 0, { critRate: 30 }),
            unit('A1', -2, 1, { range: 4 }),
          ],
          [
            unit('B0', 1, 0, { critRate: 30 }),
            unit('B1', 2, -1, { range: 4 }),
          ],
          { seed },
        ),
      )
    expect(run('x')).toEqual(run('x'))
    const logs = ['a', 'b', 'c', 'd', 'e'].map((s) =>
      JSON.stringify(run(s).log),
    )
    expect(new Set(logs).size).toBeGreaterThan(1)
  })

  it('le plus fort gagne et le journal se termine par WIN', () => {
    const r = simulateGridBattle(
      battle([unit('A0', -1, 0, { atk: 400 })], [unit('B0', 1, 0)]),
    )
    expect(r.won).toBe('A')
    expect(r.log.at(-1)).toMatchObject({ type: 'WIN', side: 'A' })
    expect(ofType(r.log, 'DEATH').map((e) => e.unitId)).toEqual(['B0'])
    expect(r.durationMs).toBe(r.log.at(-1)?.t)
  })

  it('un corps-à-corps marche jusqu’à sa cible, une case par pas', () => {
    const r = simulateGridBattle(
      battle([unit('A0', -3, 0)], [unit('B0', 3, 0, { mobile: false })]),
    )
    const moves = ofType(r.log, 'MOVE').filter((e) => e.unitId === 'A0')
    expect(moves).toHaveLength(5)
    expect(moves.every((m) => m.durationMs === 400)).toBe(true)
    expect(moves.map((m) => m.t)).toEqual([0, 400, 800, 1200, 1600])
  })

  it('un tireur à portée attaque sans bouger', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -2, 0, { range: 4 })],
        [unit('B0', 2, 0, { mobile: false, atk: 0 })],
      ),
    )
    expect(ofType(r.log, 'MOVE')).toHaveLength(0)
    expect(r.won).toBe('A')
  })

  it('une unité immobile ne bouge jamais, une unité sans attaque ne frappe jamais', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0)],
        [unit('B0', 1, 0, { mobile: false, atk: 0 })],
      ),
    )
    expect(ofType(r.log, 'MOVE').some((e) => e.unitId === 'B0')).toBe(false)
    expect(ofType(r.log, 'ATTACK').some((e) => e.attackerId === 'B0')).toBe(
      false,
    )
    expect(r.won).toBe('A')
  })

  it('la vitesse fixe la cadence d’attaque', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { spd: 200, hp: 100_000 })],
        [unit('B0', 1, 0, { mobile: false, atk: 0, hp: 100_000 })],
        { rules: { timeoutMs: 20_000 } },
      ),
    )
    const hits = ofType(r.log, 'ATTACK').map((e) => e.t)
    expect(hits.length).toBeGreaterThan(3)
    expect((hits[2] ?? 0) - (hits[1] ?? 0)).toBe(750)
  })

  it('une vitesse démesurée est plafonnée par l’intervalle minimal', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { spd: 100_000, atk: 1, hp: 100_000 })],
        [unit('B0', 1, 0, { mobile: false, atk: 0, hp: 100_000 })],
        { rules: { timeoutMs: 10_000 } },
      ),
    )
    const hits = ofType(r.log, 'ATTACK').length
    expect(hits).toBeGreaterThan(50)
    expect(hits).toBeLessThanOrEqual(101)
  })

  it('le vol de vie soigne sans dépasser les PV max', () => {
    // A0 n'a rien perdu : aucun soin ne doit être journalisé.
    const plein = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { lifesteal: 100, hp: 500 })],
        [unit('B0', 1, 0, { mobile: false, atk: 0, hp: 250 })],
      ),
    )
    expect(ofType(plein.log, 'ATTACK').length).toBeGreaterThan(0)
    expect(
      ofType(plein.log, 'ATTACK').every((e) => e.healed === undefined),
    ).toBe(true)
    // A0 blessé récupère des PV en frappant.
    const blesse = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { lifesteal: 50, hp: 5000 })],
        [unit('B0', 1, 0, { hp: 5000 })],
        { rules: { timeoutMs: 20_000 } },
      ),
    )
    expect(
      ofType(blesse.log, 'ATTACK').some(
        (e) => e.attackerId === 'A0' && (e.healed ?? 0) > 0,
      ),
    ).toBe(true)
  })

  it('le vol de vie se mesure sur les PV réellement retirés', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { lifesteal: 50, hp: 100_000 })],
        [unit('B0', 1, 0, { hp: 1050, atk: 300 })],
      ),
    )
    const hits = ofType(r.log, 'ATTACK').filter((e) => e.attackerId === 'A0')
    expect(hits).toHaveLength(11)
    expect(hits.at(-1)).toMatchObject({ targetHp: 0, healed: 25 })
    expect(hits.at(-2)?.healed).toBe(50)
  })

  it('l’intervalle d’attaque est arrondi à la milliseconde', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { spd: 130, range: 2 })],
        [unit('B0', 1, 0, { mobile: false, atk: 0, hp: 500 })],
      ),
    )
    const hits = ofType(r.log, 'ATTACK').map((e) => e.t)
    expect(r.log.every((e) => Number.isInteger(e.t))).toBe(true)
    expect((hits[1] ?? 0) - (hits[0] ?? 0)).toBe(1154)
  })

  it('sans dégâts possibles, le combat finit en TIMEOUT sans vainqueur', () => {
    const r = simulateGridBattle(
      battle([unit('A0', -1, 0, { atk: 0 })], [unit('B0', 1, 0, { atk: 0 })], {
        rules: { timeoutMs: 5000 },
      }),
    )
    expect(r.won).toBeNull()
    expect(r.log.at(-1)).toEqual({ t: 5000, type: 'TIMEOUT' })
    expect(r.durationMs).toBe(5000)
  })

  it('une unité sans chemin attend, le combat se termine quand même', () => {
    // Plateau en deux îles : personne ne peut rejoindre personne.
    const board = {
      id: 'iles',
      cells: [
        { q: -1, r: 0 },
        { q: 1, r: 0 },
      ],
      deployA: [{ q: -1, r: 0 }],
      deployB: [{ q: 1, r: 0 }],
    }
    const r = simulateGridBattle(
      battle([unit('A0', -1, 0)], [unit('B0', 1, 0)], {
        board,
        rules: { timeoutMs: 3000 },
      }),
    )
    expect(r.won).toBeNull()
    expect(ofType(r.log, 'MOVE')).toHaveLength(0)
  })

  it('vise le plus proche', () => {
    const r = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { range: 6, atk: 1 })],
        [
          unit('B0', 1, 0, { mobile: false, atk: 0 }),
          unit('B1', 3, 0, { mobile: false, atk: 0 }),
        ],
        { rules: { timeoutMs: 10_000 } },
      ),
    )
    const hits = ofType(r.log, 'ATTACK')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((e) => e.targetId === 'B0')).toBe(true)
  })

  it('une attaque mortelle est suivie de la mort au même instant', () => {
    const r = simulateGridBattle(
      battle([unit('A0', -1, 0, { atk: 5000 })], [unit('B0', 1, 0)]),
    )
    const kill = r.log.findIndex(
      (e) => e.type === 'ATTACK' && e.attackerId === 'A0',
    )
    expect(r.log[kill]).toMatchObject({ targetId: 'B0', targetHp: 0 })
    expect(r.log[kill + 1]).toEqual({
      t: r.log[kill]?.t,
      type: 'DEATH',
      unitId: 'B0',
    })
  })
})
