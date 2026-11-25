import { describe, expect, it } from '@jest/globals'

import {
  type Cell,
  cellKey,
  firstStepToward,
  hexDistance,
  hexNeighbors,
  sameCell,
} from '../../main/domain/combat/grid/hex'

const c = (q: number, r: number): Cell => ({ q, r })

describe('géométrie hexagonale', () => {
  it('mesure la distance axiale', () => {
    expect(hexDistance(c(0, 0), c(0, 0))).toBe(0)
    expect(hexDistance(c(0, 0), c(3, 0))).toBe(3)
    expect(hexDistance(c(0, 0), c(2, -2))).toBe(2)
    expect(hexDistance(c(-1, 2), c(2, -1))).toBe(3)
    expect(hexDistance(c(0, 0), c(1, 1))).toBe(2)
  })

  it('donne six voisins à distance 1, dans un ordre fixe', () => {
    const n = hexNeighbors(c(0, 0))
    expect(n).toEqual([
      c(1, 0),
      c(1, -1),
      c(0, -1),
      c(-1, 0),
      c(-1, 1),
      c(0, 1),
    ])
    expect(n.every((x) => hexDistance(c(0, 0), x) === 1)).toBe(true)
  })

  it('identifie une case', () => {
    expect(cellKey(c(-2, 3))).toBe('-2,3')
    expect(sameCell(c(1, 2), c(1, 2))).toBe(true)
    expect(sameCell(c(1, 2), c(2, 1))).toBe(false)
  })

  it('avance d’une case sur un plus court chemin', () => {
    const step = firstStepToward(
      c(0, 0),
      (x) => sameCell(x, c(3, 0)),
      () => true,
    )
    expect(step).not.toBeNull()
    expect(hexDistance(step as Cell, c(3, 0))).toBe(2)
  })

  it('contourne un obstacle', () => {
    // Couloir q ∈ [0,4], r = 0, plus un détour par r = -1 autour de (2,0).
    const open = new Set(['0,0', '1,0', '3,0', '4,0', '2,-1', '3,-1'])
    const step = firstStepToward(
      c(1, 0),
      (x) => sameCell(x, c(4, 0)),
      (x) => open.has(cellKey(x)),
    )
    expect(step).toEqual(c(2, -1))
  })

  it('en miroir, choisit le pas symétrique', () => {
    const open = () => true
    for (const goal of [c(2, 1), c(3, -1), c(1, 2), c(-2, 3)]) {
      const step = firstStepToward(c(0, 0), (x) => sameCell(x, goal), open)
      const mirrored = firstStepToward(
        c(0, 0),
        (x) => sameCell(x, c(-goal.q, -goal.r)),
        open,
        true,
      )
      expect(mirrored).toEqual(c(0 - (step as Cell).q, 0 - (step as Cell).r))
    }
  })

  it('rend null si le but est inatteignable ou déjà atteint', () => {
    const open = new Set(['0,0', '1,0'])
    const walk = (x: Cell) => open.has(cellKey(x))
    expect(
      firstStepToward(c(0, 0), (x) => sameCell(x, c(5, 0)), walk),
    ).toBeNull()
    expect(
      firstStepToward(c(0, 0), (x) => sameCell(x, c(0, 0)), walk),
    ).toBeNull()
  })
})
