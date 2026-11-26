/**
 * Écrit le premier jet des sorts d'une famille dans
 * src/main/domain/content/spells/<famille>.spells.ts (cœur :
 * src/test/helpers/spell-generator.ts). Le fichier écrit devient la source et
 * se retouche à la main : le script refuse de l'écraser sans --force.
 *
 * Usage : npx tsx scripts/generate-spells.ts <famille> [--force]
 * Puis : ajouter la famille à catalog.ts et lancer Biome sur le fichier.
 */
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_GRID_RULES } from '../src/main/domain/combat/grid/grid-rules'
import { spellSignature } from '../src/main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { CARDS as HUMANS } from '../src/main/domain/content/cards.definitions'
import { IMPORTED_CARD_NAMES } from '../src/main/domain/content/imported-cards.definitions'
import { CARD_SPELLS } from '../src/main/domain/content/spells/catalog'
import { emptyTaken, generateSpell } from '../src/test/helpers/spell-generator'

const [family, flag] = process.argv.slice(2)
const codes = Object.keys(CARD_ROSTER)
  .filter((code) => CARD_ROSTER[code]?.family === family)
  .sort()
if (!family || codes.length === 0) {
  throw new Error(`Famille inconnue : ${family}`)
}
const here = dirname(fileURLToPath(import.meta.url))
const target = join(
  here,
  `../src/main/domain/content/spells/${family}.spells.ts`,
)
if (existsSync(target) && flag !== '--force') {
  throw new Error(`${target} existe déjà : --force pour l'écraser`)
}

// Les sorts déjà écrits, des autres familles, gardent leur signature et leur nom.
const taken = emptyTaken()
for (const [code, { nameFr, nameEn, spell }] of Object.entries(CARD_SPELLS)) {
  if (CARD_ROSTER[code]?.family !== family) {
    taken.signatures.add(spellSignature(spell))
    taken.namesFr.add(nameFr)
    taken.namesEn.add(nameEn)
  }
}

const cardName = (code: string): string =>
  HUMANS.find((c) => c.id === code)?.nameFr ??
  IMPORTED_CARD_NAMES[code]?.nameFr ??
  code

// Objets écrits sur une ligne : Biome ne les déplie que s'ils débordent.
const entries = codes.map((code) => {
  const card = CARD_ROSTER[code]
  const { nameFr, nameEn, spell } = generateSpell(
    code,
    taken,
    DEFAULT_GRID_RULES,
  )
  const { effects, shape, ...head } = spell
  return `  // ${cardName(code)} — ${card?.rarity} ${card?.archetype} ${card?.element}
  '${code}': {
    nameFr: ${JSON.stringify(nameFr)},
    nameEn: ${JSON.stringify(nameEn)},
    spell: {
${Object.entries(head)
  .map(([key, value]) => `      ${key}: ${JSON.stringify(value)},`)
  .join('\n')}
      shape: ${JSON.stringify(shape)},
      effects: [
${effects.map((e) => `        ${JSON.stringify(e)},`).join('\n')}
      ],
    },
  },`
})

const constant = `${family.toUpperCase()}_SPELLS`
writeFileSync(
  target,
  `import type { CardSpell } from './card-spell'

export const ${constant}: Record<string, CardSpell> = {
${entries.join('\n')}
}
`,
)
console.log(`${codes.length} sorts écrits dans ${target}`)
