import { describe, expect, it } from '@jest/globals'

import { hexBoard } from '../../main/domain/combat/grid/board'
import {
  type GridBattleInput,
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import {
  type Cell,
  cellKey,
  hexDistance,
  sameCell,
} from '../../main/domain/combat/grid/hex'
import { battle, unit } from './grid-fixtures'

const TEAM_A: GridUnit[] = [
  unit('A0', -1, 0, { hp: 1700, atk: 70 }),
  unit('A1', -1, 1, { hp: 1150, atk: 125 }),
  unit('A2', -2, 0, { hp: 700, atk: 140, range: 3 }),
  unit('A3', -3, 1, { hp: 750, atk: 125, range: 4 }),
  unit('A4', -2, 2, { hp: 850, atk: 60, range: 3 }),
].map((u) => ({ ...u, critRate: 20 }))

/** Le miroir de l'équipe A par symétrie centrale. */
const TEAM_B: GridUnit[] = TEAM_A.map((u) => ({
  ...u,
  id: u.id.replace('A', 'B'),
  cell: { q: -u.cell.q, r: -u.cell.r },
}))

const mirror = (seed: string) => battle(TEAM_A, TEAM_B, { seed })

/** Rejoue un journal et vérifie qu'aucune règle du plateau n'est violée. */
function checkInvariants(input: GridBattleInput): void {
  const result = simulateGridBattle(input)
  const cells = new Set(input.board.cells.map(cellKey))
  const units = [...input.teamA, ...input.teamB]
  const at = new Map<string, Cell>(units.map((u) => [u.id, u.cell]))
  const range = new Map(units.map((u) => [u.id, u.range]))
  const dead = new Set<string>()
  let last = 0

  const onMove = (e: Extract<GridLogEntry, { type: 'MOVE' }>) => {
    expect(dead.has(e.unitId)).toBe(false)
    expect(sameCell(at.get(e.unitId) as Cell, e.from)).toBe(true)
    expect(hexDistance(e.from, e.to)).toBe(1)
    expect(cells.has(cellKey(e.to))).toBe(true)
    const occupied = [...at.entries()].some(
      ([id, c]) => id !== e.unitId && !dead.has(id) && sameCell(c, e.to),
    )
    expect(occupied).toBe(false)
    at.set(e.unitId, e.to)
  }
  const onAttack = (e: Extract<GridLogEntry, { type: 'ATTACK' }>) => {
    expect(dead.has(e.attackerId)).toBe(false)
    expect(dead.has(e.targetId)).toBe(false)
    const distance = hexDistance(
      at.get(e.attackerId) as Cell,
      at.get(e.targetId) as Cell,
    )
    expect(distance).toBeLessThanOrEqual(range.get(e.attackerId) as number)
  }

  for (const e of result.log) {
    expect(e.t).toBeGreaterThanOrEqual(last)
    last = e.t
    if (e.type === 'MOVE') {
      onMove(e)
    } else if (e.type === 'ATTACK') {
      onAttack(e)
    } else if (e.type === 'DEATH') {
      dead.add(e.unitId)
    }
  }
  const end = result.log.at(-1)
  expect(end?.type === 'WIN' || end?.type === 'TIMEOUT').toBe(true)
  expect(result.won).toBe(end?.type === 'WIN' ? end.side : null)
}

const attacks = (log: GridLogEntry[]) =>
  log.filter(
    (e): e is Extract<GridLogEntry, { type: 'ATTACK' }> => e.type === 'ATTACK',
  )

describe('propriétés du moteur sur grille', () => {
  it('respecte les invariants du plateau sur 300 graines', () => {
    for (let i = 0; i < 300; i++) {
      checkInvariants(mirror(`inv-${i}`))
    }
  })

  it('ne favorise aucun camp en combat miroir', () => {
    let a = 0
    let decided = 0
    for (let i = 0; i < 1000; i++) {
      const { won } = simulateGridBattle(mirror(`eq-${i}`))
      if (won) {
        decided += 1
        a += won === 'A' ? 1 : 0
      }
    }
    expect(decided).toBeGreaterThan(900)
    expect(a / decided).toBeGreaterThan(0.45)
    expect(a / decided).toBeLessThan(0.55)
  })

  it('ne dépend pas de l’orientation d’une formation en miroir gauche-droite', () => {
    const cellsA = [
      { q: -3, r: 0 },
      { q: -3, r: 2 },
      { q: -2, r: -1 },
    ]
    // Miroir gauche-droite, puis la même paire retournée haut-bas.
    const leftRight = (c: Cell) => ({ q: -c.q, r: c.r + c.q })
    const upDown = (c: Cell) => ({ q: c.q, r: -c.r - c.q })
    const rate = (flip: (c: Cell) => Cell, tag: string) => {
      let a = 0
      for (let i = 0; i < 1000; i++) {
        const { won } = simulateGridBattle(
          battle(
            cellsA.map((c, n) => unit(`A${n}`, flip(c).q, flip(c).r)),
            cellsA.map((c, n) => {
              const at = flip(leftRight(c))
              return unit(`B${n}`, at.q, at.r)
            }),
            { seed: `${tag}-${i}` },
          ),
        )
        a += won === 'A' ? 1 : 0
      }
      return a / 1000
    }
    for (const r of [rate((c) => c, 'lr'), rate(upDown, 'ud')]) {
      expect(r).toBeGreaterThan(0.45)
      expect(r).toBeLessThan(0.55)
    }
  })

  it('un tireur derrière son tank n’est pas visé tant que le tank tient', () => {
    for (let i = 0; i < 50; i++) {
      const { log } = simulateGridBattle(
        battle(
          [
            unit('TANK', -1, 0, { hp: 5000, mobile: false }),
            unit('TIREUR', -3, 0, { range: 4 }),
          ],
          [unit('B0', 1, 0), unit('B1', 1, -1)],
          { seed: `dist-${i}` },
        ),
      )
      const tankDeath = log.findIndex(
        (e) => e.type === 'DEATH' && e.unitId === 'TANK',
      )
      const before = tankDeath === -1 ? log : log.slice(0, tankDeath)
      expect(attacks(before).some((e) => e.targetId === 'TIREUR')).toBe(false)
    }
  })

  it('un bloqueur immobile ferme un couloir', () => {
    const line = [-3, -2, -1, 0, 1, 2, 3].map((q) => ({ q, r: 0 }))
    const board = {
      id: 'couloir',
      cells: line,
      deployA: line.slice(0, 2),
      deployB: line.slice(5),
    }
    for (let i = 0; i < 20; i++) {
      const { log } = simulateGridBattle(
        battle(
          [
            unit('TIREUR', -3, 0, { range: 2, atk: 0 }),
            unit('BLOC', -2, 0, { mobile: false, atk: 0, hp: 100_000 }),
          ],
          [unit('B0', 2, 0)],
          { board, seed: `couloir-${i}`, rules: { timeoutMs: 20_000 } },
        ),
      )
      expect(attacks(log).length).toBeGreaterThan(0)
      expect(attacks(log).some((e) => e.targetId === 'TIREUR')).toBe(false)
    }
  })

  it('un obstacle se contourne à pied et ne gêne pas un tir', () => {
    const full = hexBoard(3)
    const rock = { q: 0, r: 0 }
    const board = {
      ...full,
      id: 'rocher',
      cells: full.cells.filter((c) => !sameCell(c, rock)),
      obstacles: [rock],
    }
    const target = unit('B0', 1, 0, { mobile: false, atk: 0 })
    for (let i = 0; i < 20; i++) {
      const seed = `rocher-${i}`
      const melee = simulateGridBattle(
        battle([unit('A0', -1, 0)], [target], { board, seed }),
      )
      const moves = melee.log.filter((e) => e.type === 'MOVE')
      expect(moves.length).toBeGreaterThan(0)
      expect(moves.some((e) => e.type === 'MOVE' && sameCell(e.to, rock))).toBe(
        false,
      )
      expect(melee.won).toBe('A')

      const ranged = simulateGridBattle(
        battle([unit('A0', -2, 0, { range: 4 })], [target], { board, seed }),
      )
      expect(ranged.log.some((e) => e.type === 'MOVE')).toBe(false)
      expect(ranged.won).toBe('A')
    }
  })
})
