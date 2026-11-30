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

  it('la bibliothèque compte vingt plateaux, tous différents', () => {
    expect(IDS).toHaveLength(20)
    const shapes = IDS.map((id) => keys(BOARDS[id].cells).join(' '))
    expect(new Set(shapes).size).toBe(20)
  })

  it.each(IDS)('%s : cases sans recouvrement, un camp de chaque côté', (id) => {
    const board = BOARDS[id]
    expect(board.id).toBe(id)
    const all = [...board.cells, ...(board.obstacles ?? []), ...(board.holes ?? [])]
    expect(new Set(keys(all)).size).toBe(all.length)
    const cells = new Set(keys(board.cells))
    for (const c of [...board.deployA, ...board.deployB]) {
      expect(cells.has(cellKey(c))).toBe(true)
    }
    expect(board.deployA.every((c) => c.q < 0)).toBe(true)
    expect(board.deployB.every((c) => c.q > 0)).toBe(true)
    // Cinq cartes, ou un boss et ses totems, et de quoi les déplacer.
    expect(board.deployA.length).toBeGreaterThanOrEqual(7)
    expect(board.deployB.length).toBeGreaterThanOrEqual(7)
  })

  it('les douze premiers restent taillés dans l’hexagone de rayon 3', () => {
    for (const id of IDS.slice(0, 12)) {
      const board = BOARDS[id]
      expect(
        keys([...board.cells, ...(board.obstacles ?? []), ...(board.holes ?? [])]),
      ).toEqual(keys(hexBoard(3).cells))
    }
  })

  it('les silhouettes n’ont pas toutes la même taille', () => {
    const size = (id: BoardId) => BOARDS[id].cells.length
    expect(size('arena')).toBe(19)
    expect(size('field')).toBe(61)
    expect(size('corridor')).toBe(33)
    expect(size('lake')).toBe(54)
    expect(size('isles')).toBe(40)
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
