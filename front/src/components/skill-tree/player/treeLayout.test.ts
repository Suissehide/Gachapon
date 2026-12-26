import { describe, expect, it } from 'vitest'

import { layoutBranch } from './treeLayout.ts'

/** Une branche écrite « enfant: parents ». */
const branch = (links: Record<string, string[]>) =>
  Object.entries(links).map(([id, parents]) => ({
    id,
    edgesTo: parents.map((fromNodeId) => ({
      fromNodeId,
      toNodeId: id,
      minLevel: 1,
    })),
  }))

// La branche Combat livrée : la plus grande, avec un nœud à deux parents.
const COMBAT = branch({
  endurance: [],
  recuperation: [],
  butinDore: ['endurance'],
  logistique: ['endurance'],
  veteran: ['recuperation'],
  apex: ['butinDore', 'veteran'],
  forgeron: ['apex'],
  ferrailleur: ['veteran'],
  retraite: ['veteran'],
  traque: ['endurance'],
  pisteur: ['traque'],
  prospection: ['butinDore'],
  pillard: ['butinDore'],
  maitreForgeron: ['forgeron'],
  brocanteur: ['ferrailleur'],
  endurant: ['veteran'],
  prime: ['pisteur'],
})

describe('layoutBranch', () => {
  it('place un nœud une colonne après son parent le plus profond', () => {
    const { spots, depth } = layoutBranch(COMBAT)
    expect(depth).toBe(5)
    for (const node of COMBAT) {
      const mine = spots.get(node.id)?.depth ?? 0
      const above = node.edgesTo.map((e) => spots.get(e.fromNodeId)?.depth ?? 0)
      expect(mine).toBe(1 + Math.max(0, ...above))
    }
  })

  it('laisse au moins une rangée entre deux nœuds de même profondeur', () => {
    const spots = [...layoutBranch(COMBAT).spots.values()]
    for (const [i, a] of spots.entries()) {
      for (const b of spots.slice(i + 1)) {
        if (a.depth === b.depth) {
          expect(Math.abs(a.row - b.row)).toBeGreaterThanOrEqual(1)
        }
      }
    }
  })

  it('range la branche Combat en 7 rangées, parents communs rapprochés', () => {
    const { spots, rows } = layoutBranch(COMBAT)
    expect(rows).toBe(7)
    const row = (id: string) => spots.get(id)?.row ?? 0
    // L'apogée se tient entre ses deux parents.
    const [low, high] = [row('butinDore'), row('veteran')].sort((a, b) => a - b)
    expect(row('apex')).toBeGreaterThanOrEqual(low)
    expect(row('apex')).toBeLessThanOrEqual(high)
  })

  it('supporte une branche vide et une boucle de prérequis', () => {
    expect(layoutBranch([]).rows).toBe(0)
    const loop = layoutBranch(branch({ a: ['b'], b: ['a'] }))
    expect(loop.spots.size).toBe(2)
  })
})
