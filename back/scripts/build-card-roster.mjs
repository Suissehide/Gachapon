// Régénère `src/main/domain/content/card-roster.ts` depuis `cards-data.json`
// (projection du classeur, ignorée par git) : le registre, lui, est suivi, pour
// que les tests et le combat connaissent rareté, archétype et élément de
// chaque carte sans le classeur.
//
// Usage : node scripts/build-card-roster.mjs <chemin de cards-data.json>

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = process.argv[2]
if (!source) {
  throw new Error('Chemin de cards-data.json attendu en argument')
}
const families = JSON.parse(readFileSync(source, 'utf-8'))
const rows = Object.values(families)
  .flat()
  .sort((a, b) => a.id.localeCompare(b.id))
  .map(
    (c) =>
      `  ['${c.id}', '${c.rarity}', '${c.archetype}', '${c.element}', '${c.folder}'],`,
  )

const out = `// Généré par scripts/build-card-roster.mjs : ne pas éditer à la main.

import type { CardArchetype } from '../../types/domain/combat/archetype.types'
import type { CardRarity } from '../../types/domain/gacha/gacha.types'

export type RosterCard = {
  rarity: CardRarity
  archetype: CardArchetype
  element: string
  /** Dossier d'images de la famille : \`humans\`, \`goblins\`… */
  family: string
}

type Row = [string, CardRarity, CardArchetype, string, string]

// prettier-ignore
const ROWS: Row[] = [
${rows.join('\n')}
]

/** Chaque carte du jeu, par code (\`HUM-037\`). */
export const CARD_ROSTER: Readonly<Record<string, RosterCard>> =
  Object.fromEntries(
    ROWS.map(([code, rarity, archetype, element, family]) => [
      code,
      { rarity, archetype, element, family },
    ]),
  )
`
const target = join(
  dirname(fileURLToPath(import.meta.url)),
  '../src/main/domain/content/card-roster.ts',
)
writeFileSync(target, out)
console.log(`${rows.length} cartes écrites`)
