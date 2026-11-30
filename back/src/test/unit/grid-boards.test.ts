import { describe, expect, it } from '@jest/globals'

import {
  BOARDS,
  type Board,
  type BoardId,
  DEFAULT_BOARD,
  hexBoard,
} from '../../main/domain/combat/grid/board'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { type Cell, cellKey, hexDistance } from '../../main/domain/combat/grid/hex'
import { dummy } from './grid-fixtures'

const OBSTACLES: Record<BoardId, number[]> = {
  plain: [],
  gorge: [-3, -2, 2, 3],
  passes: [-1, 0, 1],
  pillar: [0],
}
const keys = (cells: readonly Cell[]) => cells.map(cellKey).sort()

/** Les cases qu'on atteint depuis `from` en marchant sur `board.cells`. */
function reachable(board: Board, from: Cell): Set<string> {
  const walkable = new Set(board.cells.map(cellKey))
  const seen = new Set([cellKey(from)])
  const queue = [from]
  for (const at of queue) {
    for (const next of board.cells) {
      if (
        hexDistance(at, next) === 1 &&
        walkable.has(cellKey(next)) &&
        !seen.has(cellKey(next))
      ) {
        seen.add(cellKey(next))
        queue.push(next)
      }
    }
  }
  return seen
}

describe('plateaux de combat', () => {
  it('le plateau par défaut est la plaine, aux cases de toujours', () => {
    expect(DEFAULT_BOARD).toBe(BOARDS.plain)
    expect(keys(BOARDS.plain.cells)).toEqual(keys(hexBoard(3).cells))
    expect(BOARDS.plain.obstacles ?? []).toEqual([])
  })

  it.each(Object.keys(OBSTACLES) as BoardId[])('%s : identifiant, obstacles et zones de départ', (id) => {
    const board = BOARDS[id]
    expect(board.id).toBe(id)
    expect(keys(board.obstacles ?? [])).toEqual(
      keys(OBSTACLES[id].map((r) => ({ q: 0, r }))),
    )
    expect(keys(board.deployA)).toEqual(keys(BOARDS.plain.deployA))
    expect(keys(board.deployB)).toEqual(keys(BOARDS.plain.deployB))
    const cells = new Set(keys(board.cells))
    for (const obstacle of board.obstacles ?? []) {
      expect(cells.has(cellKey(obstacle))).toBe(false)
    }
    // Cases praticables et obstacles refont ensemble l'hexagone entier.
    expect(keys([...board.cells, ...(board.obstacles ?? [])])).toEqual(
      keys(BOARDS.plain.cells),
    )
  })

  it.each(Object.keys(OBSTACLES) as BoardId[])('%s : symétrique, et chaque camp peut rejoindre l’autre', (id) => {
    const board = BOARDS[id]
    const obstacles = new Set(keys(board.obstacles ?? []))
    for (const { q, r } of board.obstacles ?? []) {
      expect(obstacles.has(cellKey({ q: -q, r: -r }))).toBe(true)
    }
    for (const from of board.deployA) {
      const seen = reachable(board, from)
      for (const to of board.deployB) {
        expect(seen.has(cellKey(to))).toBe(true)
      }
    }
  })

  it.each(Object.keys(OBSTACLES) as BoardId[])('%s : le moteur l’accepte', (id) => {
    expect(() =>
      simulateGridBattle({
        board: BOARDS[id],
        teamA: [dummy('A0', -1, 0)],
        teamB: [dummy('B0', 1, 0)],
        seed: 'plateau',
      }),
    ).not.toThrow()
  })
})
