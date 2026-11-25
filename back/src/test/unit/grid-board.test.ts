import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD, hexBoard } from '../../main/domain/combat/grid/board'
import { cellKey } from '../../main/domain/combat/grid/hex'

describe('plateaux', () => {
  it('le plateau par défaut est un hexagone de rayon 3', () => {
    expect(DEFAULT_BOARD.id).toBe('hex-3')
    expect(DEFAULT_BOARD.cells).toHaveLength(37)
    expect(DEFAULT_BOARD.deployA).toHaveLength(15)
    expect(DEFAULT_BOARD.deployB).toHaveLength(15)
    expect(DEFAULT_BOARD.deployA.every((c) => c.q < 0)).toBe(true)
    expect(DEFAULT_BOARD.deployB.every((c) => c.q > 0)).toBe(true)
  })

  it('n’a pas de case en double et ses zones sont sur le plateau', () => {
    const keys = new Set(DEFAULT_BOARD.cells.map(cellKey))
    expect(keys.size).toBe(37)
    for (const c of [...DEFAULT_BOARD.deployA, ...DEFAULT_BOARD.deployB]) {
      expect(keys.has(cellKey(c))).toBe(true)
    }
  })

  it('suit le rayon demandé', () => {
    expect(hexBoard(1).cells).toHaveLength(7)
    expect(hexBoard(2).cells).toHaveLength(19)
  })
})
