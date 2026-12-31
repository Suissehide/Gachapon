import { describe, expect, it } from '@jest/globals'

import { type Board, hexBoard } from '../../main/domain/combat/grid/board'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { sameCell } from '../../main/domain/combat/grid/hex'
import type { Effect, Shape } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }
const c = (q: number, r: number) => ({ q, r })

/** Lanceur à distance qui lance à t = 0. */
const caster = (
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<GridUnit> = {},
) => unit('A0', -1, 0, { range: 4, spell: spell(shape, effects), ...over })

/** Cible déplaçable qui ne bouge pas d'elle-même : tout est à sa portée. */
const pawn = (id: string, q: number, r: number) =>
  unit(id, q, r, { atk: 0, range: 6, hp: BIG })

const moves = (teamA: GridUnit[], teamB: GridUnit[], board?: Board) =>
  ofType(
    simulateGridBattle(
      battle(teamA, teamB, {
        rules: { timeoutMs: 6000 },
        ...(board && { board }),
      }),
    ).log,
    'DISPLACE',
  )

/** Un couloir d'une case de large, de q = -3 à q = 3. */
const CORRIDOR: Board = (() => {
  const line = [-3, -2, -1, 0, 1, 2, 3].map((q) => c(q, 0))
  return {
    id: 'couloir',
    cells: line,
    deployA: line.slice(0, 3),
    deployB: line.slice(4),
  }
})()

describe('repousser', () => {
  const push = (cells: number): Effect => ({ type: 'PUSH', cells })

  it('éloigne la cible en ligne droite', () => {
    expect(moves([caster('TARGET', [push(2)])], [pawn('B0', 1, 0)])).toEqual([
      {
        t: 0,
        type: 'DISPLACE',
        unitId: 'B0',
        from: c(1, 0),
        to: c(3, 0),
        kind: 'PUSH',
        durationMs: 250,
      },
    ])
  })

  it('s’arrête au bord, devant un obstacle ou une unité', () => {
    const b0 = [pawn('B0', 1, 0)]
    expect(moves([caster('TARGET', [push(5)])], b0)[0]?.to).toEqual(c(3, 0))

    const full = hexBoard(3)
    const rock: Board = {
      ...full,
      id: 'rocher',
      cells: full.cells.filter((x) => !sameCell(x, c(3, 0))),
      deployB: full.deployB.filter((x) => !sameCell(x, c(3, 0))),
      obstacles: [c(3, 0)],
    }
    expect(moves([caster('TARGET', [push(5)])], b0, rock)[0]?.to).toEqual(
      c(2, 0),
    )

    expect(
      moves([caster('TARGET', [push(5)])], [...b0, pawn('B1', 2, 0)]),
    ).toEqual([])
  })

  it('sur une ligne, les cibles reculent sans se gêner', () => {
    const log = moves(
      [caster({ type: 'LINE', length: 4 }, [push(1)])],
      [pawn('B0', 1, 0), pawn('B1', 2, 0)],
    )
    expect(log.map((e) => [e.unitId, e.to])).toEqual([
      ['B1', c(3, 0)],
      ['B0', c(2, 0)],
    ])
  })
})

describe('attirer', () => {
  const pull = (cells: number): Effect => ({ type: 'PULL', cells })

  it('rapproche la cible, au plus jusqu’au contact', () => {
    const b0 = [pawn('B0', 2, 0)]
    expect(moves([caster('TARGET', [pull(1)])], b0)[0]).toMatchObject({
      unitId: 'B0',
      to: c(1, 0),
      kind: 'PULL',
    })
    expect(moves([caster('TARGET', [pull(5)])], b0)[0]?.to).toEqual(c(0, 0))
  })

  it('ne fait rien sur une cible déjà au contact', () => {
    const log = moves(
      [
        unit('A0', -1, 0, {
          spell: spell('TARGET', [pull(2)], { cost: 10, startEnergy: 0 }),
        }),
      ],
      [pawn('B0', 1, 0)],
    )
    expect(log).toEqual([])
  })
})

describe('unités immobiles', () => {
  it('ne subissent ni poussée, ni traction, ni échange', () => {
    for (const effect of [
      { type: 'PUSH', cells: 2 },
      { type: 'PULL', cells: 2 },
      { type: 'SWAP' },
    ] as Effect[]) {
      expect(
        moves([caster('TARGET', [effect])], [dummy('B0', 2, 0)]),
      ).toEqual([])
    }
  })
})

describe('sauter et échanger', () => {
  it('le lanceur se pose au contact de la cible et s’y accroche', () => {
    const { log } = simulateGridBattle(
      battle(
        [caster('FARTHEST_ENEMY', [{ type: 'LEAP' }, HIT], { range: 1 })],
        [dummy('B0', 1, 0, { hp: BIG }), dummy('B1', 3, 0, { hp: BIG })],
        { rules: { timeoutMs: 6000 } },
      ),
    )
    expect(log.slice(0, 3).map((e) => e.type)).toEqual([
      'CAST',
      'DISPLACE',
      'DAMAGE',
    ])
    expect(log[1]).toMatchObject({
      unitId: 'A0',
      from: c(-1, 0),
      to: c(2, 0),
      kind: 'LEAP',
    })
    expect(ofType(log, 'MOVE')).toHaveLength(0)
    expect(ofType(log, 'ATTACK').every((e) => e.targetId === 'B1')).toBe(true)
  })

  it('sans case libre, le saut n’a pas lieu mais le reste du sort oui', () => {
    const { log } = simulateGridBattle(
      battle(
        [caster('FARTHEST_ENEMY', [{ type: 'LEAP' }, HIT], { range: 1 })],
        [dummy('B0', 2, 0, { hp: BIG }), dummy('B1', 3, 0, { hp: BIG })],
        { board: CORRIDOR, rules: { timeoutMs: 3000 } },
      ),
    )
    expect(ofType(log, 'DISPLACE')).toHaveLength(0)
    expect(ofType(log, 'DAMAGE')[0]?.targetId).toBe('B1')
  })

  it('pas de saut vers une cible que le sort vient de tuer', () => {
    const { log } = simulateGridBattle(
      battle(
        [caster('FARTHEST_ENEMY', [HIT, { type: 'LEAP' }], { range: 1 })],
        [dummy('B0', 1, 0, { hp: BIG }), dummy('B1', 3, 0, { hp: 50 })],
        { rules: { timeoutMs: 3000 } },
      ),
    )
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['B1'])
    expect(ofType(log, 'DISPLACE')).toHaveLength(0)
  })

  describe('finishBelowPct : achever avant de sauter', () => {
    // B0 est tout près, B1 au fond ; un sort part toutes les cinq attaques.
    const castTargets = (hp: number, shape: Shape) =>
      ofType(
        simulateGridBattle(
          battle(
            [
              unit('A0', -1, 0, {
                spell: spell(shape, [{ type: 'LEAP' }, HIT], { startEnergy: 0 }),
              }),
            ],
            [dummy('B0', 1, 0, { hp }), dummy('B1', 3, 0, { hp: BIG })],
            { rules: { timeoutMs: 9000 } },
          ),
        ).log,
        'CAST',
      )[0]?.targetIds

    const FINISH: Shape = { type: 'FARTHEST_ENEMY', finishBelowPct: 50 }

    it('reste sur sa cible passée sous le seuil', () => {
      expect(castTargets(900, FINISH)).toEqual(['B0'])
    })

    it('saute au plus loin tant que sa cible est au-dessus', () => {
      expect(castTargets(BIG, FINISH)).toEqual(['B1'])
    })

    it('sans seuil, l’abandonne même entamée', () => {
      expect(castTargets(900, { type: 'FARTHEST_ENEMY' })).toEqual(['B1'])
    })
  })

  it('un bond d’ouverture attend sur place, puis pose l’unité sur l’ennemi le plus loin', () => {
    const { log } = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { range: 1, openingLeap: true })],
        [dummy('B0', 1, 0, { hp: BIG }), dummy('B1', 3, 0, { hp: BIG })],
        { rules: { timeoutMs: 6000 } },
      ),
    )
    expect(log[0]).toMatchObject({
      t: DEFAULT_GRID_RULES.openingLeapMs,
      type: 'DISPLACE',
      unitId: 'A0',
      from: c(-1, 0),
      to: c(2, 0),
      kind: 'LEAP',
    })
    expect(ofType(log, 'MOVE')).toHaveLength(0)
    expect(ofType(log, 'ATTACK').every((e) => e.targetId === 'B1')).toBe(true)
  })

  it('deux bonds d’ouverture se croisent : chacun vise l’ennemi le plus loin au moment du saut', () => {
    const { log } = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { range: 1, openingLeap: true }), dummy('A1', -3, 0, { hp: BIG })],
        [unit('B0', 1, 0, { range: 1, openingLeap: true }), dummy('B1', 3, 0, { hp: BIG })],
        { rules: { timeoutMs: 3000 } },
      ),
    )
    const leaps = ofType(log, 'DISPLACE').map((e) => [e.unitId, e.to])
    expect(leaps).toHaveLength(2)
    expect(leaps).toEqual(
      expect.arrayContaining([
        ['A0', c(2, 0)],
        ['B0', c(-2, 0)],
      ]),
    )
  })

  it('l’ennemi qui atterrit au contact ne fait pas lâcher une cible à portée', () => {
    const { log } = simulateGridBattle(
      battle(
        [unit('A0', -3, 0, { range: 4, hp: BIG })],
        [
          dummy('B0', 1, 0, { hp: BIG }),
          unit('B1', 3, 0, { range: 1, atk: 1, openingLeap: true }),
        ],
        { rules: { timeoutMs: 4000 } },
      ),
    )
    expect(ofType(log, 'DISPLACE')).toHaveLength(1)
    expect(ofType(log, 'ATTACK').filter((e) => e.attackerId === 'A0').every((e) => e.targetId === 'B0')).toBe(true)
  })

  it('une unité immobile ne bondit pas à l’ouverture', () => {
    const { log } = simulateGridBattle(
      battle(
        [unit('A0', -1, 0, { range: 1, mobile: false, openingLeap: true })],
        [dummy('B0', 3, 0, { hp: BIG })],
        { rules: { timeoutMs: 1000 } },
      ),
    )
    expect(ofType(log, 'DISPLACE')).toHaveLength(0)
  })

  it('SWAP échange les cases du lanceur et de la cible', () => {
    const log = moves([caster('TARGET', [{ type: 'SWAP' }])], [pawn('B0', 1, 0)])
    expect(log.map((e) => [e.unitId, e.from, e.to, e.kind])).toEqual([
      ['A0', c(-1, 0), c(1, 0), 'SWAP'],
      ['B0', c(1, 0), c(-1, 0), 'SWAP'],
    ])
  })
})
