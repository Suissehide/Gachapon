import { describe, expect, it } from 'vitest'

import type { GridCell } from '../../api/combat.api.ts'
import type { CardArchetype } from '../../constants/card.constant.ts'
import fixture from './__fixtures__/formations.json'
import {
  cellKey,
  DEPLOY_CELLS,
  defaultCellFor,
  defaultFormation,
} from './formation.ts'

const cases = fixture.cases as {
  archetypes: CardArchetype[]
  cells: GridCell[]
}[]
const keys = (cells: GridCell[]) => cells.map(cellKey).sort()

describe('placement par défaut', () => {
  it('connaît les cases du camp du joueur', () => {
    expect(keys(DEPLOY_CELLS)).toEqual(keys(fixture.deployA))
  })

  it.each(
    cases.map((c) => [c.archetypes.join(' '), c] as const),
  )('place %s comme le serveur', (_name, { archetypes, cells }) => {
    expect(defaultFormation(archetypes)).toEqual(cells)
  })

  it('donne à une carte ajoutée la case que le serveur lui donnerait', () => {
    for (const { archetypes, cells } of cases) {
      const last = archetypes.length - 1
      expect(
        defaultCellFor(archetypes[last] as CardArchetype, cells.slice(0, last)),
      ).toEqual(cells[last])
    }
  })

  it('saute une case prise, et rend null quand le camp est plein', () => {
    const first = defaultCellFor('TANK', [])
    expect(first).not.toBeNull()
    const second = defaultCellFor('TANK', [first as GridCell])
    expect(second).not.toBeNull()
    expect(cellKey(second as GridCell)).not.toBe(cellKey(first as GridCell))
    expect(defaultCellFor('TANK', DEPLOY_CELLS)).toBeNull()
  })
})
