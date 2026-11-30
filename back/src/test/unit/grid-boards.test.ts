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

const IDS = Object.keys(BOARDS) as BoardId[]
const keys = (cells: readonly Cell[]) => cells.map(cellKey).sort()

/** Les cases qu'on atteint depuis `from` en marchant sur `board.cells`. */
function reachable(board: Board, from: Cell): Set<string> {
  const seen = new Set([cellKey(from)])
  const queue = [from]
  for (const at of queue) {
    for (const next of board.cells) {
      if (hexDistance(at, next) === 1 && !seen.has(cellKey(next))) {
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
    expect(BOARDS.plain.holes ?? []).toEqual([])
  })

  it('la bibliothèque compte douze plateaux, tous différents', () => {
    expect(IDS).toHaveLength(12)
    const shapes = IDS.map((id) => keys(BOARDS[id].cells).join(' '))
    expect(new Set(shapes).size).toBe(12)
  })

  it.each(IDS)('%s : taillé dans l’hexagone, zones de départ de chaque côté', (id) => {
    const board = BOARDS[id]
    expect(board.id).toBe(id)
    // Cases, rochers et vides refont ensemble l'hexagone, sans recouvrement.
    const all = [...board.cells, ...(board.obstacles ?? []), ...(board.holes ?? [])]
    expect(keys(all)).toEqual(keys(hexBoard(3).cells))
    expect(keys(board.deployA)).toEqual(keys(board.cells.filter((c) => c.q < 0)))
    expect(keys(board.deployB)).toEqual(keys(board.cells.filter((c) => c.q > 0)))
    expect(board.deployA.length).toBeGreaterThanOrEqual(8)
    expect(board.deployB.length).toBeGreaterThanOrEqual(8)
  })

  it.each(IDS)('%s : d’un seul tenant', (id) => {
    const board = BOARDS[id]
    expect(reachable(board, board.cells[0] as Cell).size).toBe(board.cells.length)
  })

  it.each(IDS)('%s : le moteur l’accepte', (id) => {
    const board = BOARDS[id]
    const a = board.deployA[0] as Cell
    const b = board.deployB[0] as Cell
    expect(() =>
      simulateGridBattle({
        board,
        teamA: [dummy('A0', a.q, a.r)],
        teamB: [dummy('B0', b.q, b.r)],
        seed: 'plateau',
      }),
    ).not.toThrow()
  })
})
