// Écrit les cas de placement par défaut que le front doit reproduire à
// l'identique.
//   npx tsx scripts/grid-formation-fixture.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { DEFAULT_BOARD } from '../src/main/domain/combat/grid/board'
import { defaultFormation } from '../src/main/domain/combat/grid/formation'
import type { CardArchetype } from '../src/main/types/domain/combat/archetype.types'

const ALL: CardArchetype[] = [
  'TANK',
  'FIGHTER',
  'BALANCED',
  'ASSASSIN',
  'MAGE',
  'RANGER',
  'SUPPORT',
]
const lists: CardArchetype[][] = [
  ...ALL.map((a) => [a]),
  ...ALL.map((a) => Array<CardArchetype>(5).fill(a)),
  // Toutes les fenêtres glissantes de 2 à 5 archétypes, dans les deux sens.
  ...[2, 3, 4, 5].flatMap((size) =>
    ALL.flatMap((_a, i) => {
      const window = Array.from(
        { length: size },
        (_x, k) => ALL[(i + k) % ALL.length] as CardArchetype,
      )
      return [window, [...window].reverse()]
    }),
  ),
]
const out = resolve(
  __dirname,
  '../../front/src/components/team/__fixtures__/formations.json',
)
writeFileSync(
  out,
  `${JSON.stringify({
    deployA: DEFAULT_BOARD.deployA,
    cases: lists.map((archetypes) => ({
      archetypes,
      cells: defaultFormation(archetypes),
    })),
  })}\n`,
)
console.log(`${out} : ${lists.length} cas`)
