import { describe, expect, it } from '@jest/globals'

import {
  type Cell,
  cellKey,
  firstStepsToward,
  hexCone,
  hexDistance,
  hexLine,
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

  it('rend tous les premiers pas des plus courts chemins', () => {
    const open = () => true
    const steps = (goal: Cell) =>
      firstStepsToward(c(0, 0), (x) => sameCell(x, goal), open)
    expect(steps(c(3, 0))).toEqual([c(1, 0)])
    expect(steps(c(2, 1))).toEqual([c(1, 0), c(0, 1)])
    expect(steps(c(-2, -1))).toEqual([c(0, -1), c(-1, 0)])
  })

  it('contourne un obstacle', () => {
    // Couloir q ∈ [0,4], r = 0, plus un détour par r = -1 autour de (2,0).
    const open = new Set(['0,0', '1,0', '3,0', '4,0', '2,-1', '3,-1'])
    const steps = firstStepsToward(
      c(1, 0),
      (x) => sameCell(x, c(4, 0)),
      (x) => open.has(cellKey(x)),
    )
    expect(steps).toEqual([c(2, -1)])
  })

  it('ne rend rien si le but est inatteignable ou déjà atteint', () => {
    const open = new Set(['0,0', '1,0'])
    const walk = (x: Cell) => open.has(cellKey(x))
    expect(
      firstStepsToward(c(0, 0), (x) => sameCell(x, c(5, 0)), walk),
    ).toEqual([])
    expect(
      firstStepsToward(c(0, 0), (x) => sameCell(x, c(0, 0)), walk),
    ).toEqual([])
  })
})

const keys = (cells: Cell[]) => cells.map(cellKey).sort()
const rotate = (x: Cell): Cell => c(0 - x.r, x.q + x.r)

describe('lignes et cônes', () => {
  it('trace une ligne sur un axe, sans dépendre du côté', () => {
    for (const roll of [0.1, 0.9]) {
      expect(hexLine(c(0, 0), c(1, 0), 3, roll)).toEqual([
        c(1, 0),
        c(2, 0),
        c(3, 0),
      ])
    }
    expect(hexLine(c(0, 0), c(3, 0), 2, 0.1)).toEqual([c(1, 0), c(2, 0)])
  })

  it('hors axe, le tirage choisit un côté pour tout le tracé', () => {
    const sides = [0.1, 0.9].map((roll) =>
      hexLine(c(0, 0), c(1, 1), 4, roll).map(cellKey).join(' '),
    )
    expect(sides.sort()).toEqual(['0,1 1,1 1,2 2,2', '1,0 1,1 2,1 2,2'])
  })

  it('avance d’une case par rang, dans toutes les directions', () => {
    const towards = [...hexNeighbors(c(0, 0)), c(2, 1), c(-1, 3), c(-3, 1)]
    for (const toward of towards) {
      const line = hexLine(c(1, -1), c(1 + toward.q, toward.r - 1), 5, 0.3)
      expect(line.map((x) => hexDistance(c(1, -1), x))).toEqual([1, 2, 3, 4, 5])
    }
  })

  it('passe par la cible', () => {
    for (const toward of [c(2, 1), c(-1, 3), c(1, -3), c(3, -1)]) {
      for (const roll of [0.2, 0.8]) {
        const line = hexLine(c(0, 0), toward, 4, roll)
        expect(line.some((x) => sameCell(x, toward))).toBe(true)
      }
    }
  })

  it('ouvre un cône de 60° autour de la direction', () => {
    expect(keys(hexCone(c(0, 0), c(1, 0), 2))).toEqual(
      keys([c(1, 0), c(2, 0), c(2, -1), c(1, 1)]),
    )
    expect(keys(hexCone(c(0, 0), c(1, 1), 2))).toEqual(
      keys([c(1, 0), c(0, 1), c(2, 0), c(1, 1), c(0, 2)]),
    )
  })

  it('un cône tourne avec sa direction', () => {
    let toward = c(2, 1)
    let cone = hexCone(c(0, 0), toward, 3)
    for (let turn = 0; turn < 6; turn++) {
      toward = rotate(toward)
      cone = cone.map(rotate)
      expect(keys(hexCone(c(0, 0), toward, 3))).toEqual(keys(cone))
    }
  })
})
