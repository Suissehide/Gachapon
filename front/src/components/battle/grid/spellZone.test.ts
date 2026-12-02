import { describe, expect, it } from 'vitest'

import { hexCone, hexLine } from './spellZone.ts'

// Tracés produits par hexLine (côté 0) et hexCone du moteur
// (back/src/main/domain/combat/grid/hex.ts) : la copie doit dire pareil.
const ENGINE = [
  {
    from: { q: -2, r: 1 },
    toward: { q: 2, r: -1 },
    length: 3,
    line: [
      { q: -1, r: 1 },
      { q: 0, r: 0 },
      { q: 1, r: 0 },
    ],
    cone: [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: 0, r: -1 },
      { q: 0, r: 0 },
      { q: 0, r: 1 },
      { q: 1, r: -2 },
      { q: 1, r: -1 },
      { q: 1, r: 0 },
      { q: 1, r: 1 },
    ],
  },
  {
    from: { q: 0, r: 0 },
    toward: { q: 1, r: -2 },
    length: 4,
    line: [
      { q: 1, r: -1 },
      { q: 1, r: -2 },
      { q: 2, r: -3 },
      { q: 2, r: -4 },
    ],
    cone: [
      { q: 0, r: -4 },
      { q: 0, r: -3 },
      { q: 0, r: -2 },
      { q: 0, r: -1 },
      { q: 1, r: -4 },
      { q: 1, r: -3 },
      { q: 1, r: -2 },
      { q: 1, r: -1 },
      { q: 2, r: -4 },
      { q: 2, r: -3 },
      { q: 2, r: -2 },
      { q: 3, r: -4 },
      { q: 3, r: -3 },
      { q: 4, r: -4 },
    ],
  },
  {
    from: { q: -1, r: 2 },
    toward: { q: 2, r: 2 },
    length: 2,
    line: [
      { q: 0, r: 2 },
      { q: 1, r: 2 },
    ],
    cone: [
      { q: 0, r: 2 },
      { q: 0, r: 3 },
      { q: 1, r: 1 },
      { q: 1, r: 2 },
    ],
  },
]

describe('zone de sort : copie de la géométrie du moteur', () => {
  it.each(ENGINE)('ligne et cône de %o', ({
    from,
    toward,
    length,
    line,
    cone,
  }) => {
    expect(hexLine(from, toward, length)).toEqual(line)
    expect(hexCone(from, toward, length)).toEqual(cone)
  })
})
