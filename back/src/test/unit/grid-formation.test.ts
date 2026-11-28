import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import {
  defaultFormation,
  formationProblem,
  resolveFormation,
} from '../../main/domain/combat/grid/formation'
import { cellKey } from '../../main/domain/combat/grid/hex'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'

const FRONT: CardArchetype[] = ['TANK', 'FIGHTER', 'BALANCED', 'ASSASSIN']
const five: CardArchetype[] = ['MAGE', 'TANK', 'SUPPORT', 'FIGHTER', 'RANGER']

describe('placement par défaut', () => {
  it('les cas que le front rejoue sont encore ceux du serveur', () => {
    // Écrits par scripts/grid-formation-fixture.ts : un placement qui change
    // ici doit régénérer ce fichier, sinon l'éditeur d'équipe pose ses cartes
    // ailleurs que le serveur.
    const fixture = JSON.parse(
      readFileSync(
        // Jest tourne depuis `back/`.
        resolve(
          process.cwd(),
          '../front/src/components/team/__fixtures__/formations.json',
        ),
        'utf8',
      ),
    ) as { cases: { archetypes: CardArchetype[]; cells: unknown }[] }
    expect(fixture.cases.length).toBeGreaterThan(0)
    for (const { archetypes, cells } of fixture.cases) {
      expect(defaultFormation(archetypes)).toEqual(cells)
    }
  })

  it('pose une case distincte par carte, dans la zone du camp A', () => {
    const cells = defaultFormation(five)
    expect(cells).toHaveLength(5)
    expect(new Set(cells.map(cellKey)).size).toBe(5)
    const deploy = new Set(DEFAULT_BOARD.deployA.map(cellKey))
    expect(cells.every((c) => deploy.has(cellKey(c)))).toBe(true)
  })

  it('met la mêlée devant et les autres derrière', () => {
    const cells = defaultFormation(five)
    five.forEach((a, i) => {
      expect(cells[i]?.q === -1).toBe(FRONT.includes(a))
    })
  })

  it('est déterministe', () => {
    expect(defaultFormation(five)).toEqual(defaultFormation(five))
  })

  it('tient cinq cartes du même rang', () => {
    for (const a of ['TANK', 'MAGE'] as const) {
      const cells = defaultFormation([a, a, a, a, a])
      expect(new Set(cells.map(cellKey)).size).toBe(5)
    }
  })

  it.each([
    ['pas un tableau', { q: -1, r: 0 }],
    ['mauvais nombre', [{ q: -1, r: 0 }]],
    ['case du camp adverse', [{ q: 1, r: 0 }, { q: -1, r: 0 }]],
    ['case en double', [{ q: -1, r: 0 }, { q: -1, r: 0 }]],
    ['coordonnée non entière', [{ q: -1.5, r: 0 }, { q: -1, r: 0 }]],
    ['case mal formée', ['x', { q: -1, r: 0 }]],
  ])('refuse un placement : %s', (_n, cells) => {
    expect(formationProblem(cells, 2)).not.toBeNull()
  })

  it('garde un placement valide, retombe sur le défaut sinon', () => {
    const two: CardArchetype[] = ['TANK', 'MAGE']
    const saved = [
      { q: -2, r: 0 },
      { q: -1, r: 1 },
    ]
    expect(formationProblem(saved, 2)).toBeNull()
    expect(resolveFormation(saved, two)).toEqual(saved)
    expect(resolveFormation(null, two)).toEqual(defaultFormation(two))
    expect(resolveFormation([saved[0]], two)).toEqual(defaultFormation(two))
  })
})
