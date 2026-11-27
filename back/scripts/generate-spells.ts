/**
 * Produit ou recale les fiches de sort de
 * src/main/domain/content/spells/<famille>.spells.ts (cœur :
 * src/test/helpers/spell-generator.ts). Ces fichiers sont la source des sorts
 * et se retouchent à la main.
 *
 * npx tsx scripts/generate-spells.ts <famille> [--force]
 *   Écrit le premier jet d'une famille. Refuse d'écraser un fichier existant
 *   sans --force, qui efface aussi les fiches écrites à la main : à réserver
 *   à une famille jamais retouchée. Ajouter ensuite la famille à catalog.ts.
 *
 * npx tsx scripts/generate-spells.ts --refit
 *   Après un changement de prix ou de règle : recale les montants de chaque
 *   sort sur sa cible de budget, sans toucher à sa structure ni à son nom. Un
 *   sort commun à rare qui enfreint une règle du catalogue est retiré au
 *   générateur ; une épique ou une légendaire, écrite à la main, est signalée.
 *
 * Lancer Biome sur le dossier ensuite.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { DEFAULT_GRID_RULES } from '../src/main/domain/combat/grid/grid-rules'
import {
  catalogProblem,
  spellSignature,
} from '../src/main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { CARDS as HUMANS } from '../src/main/domain/content/cards.definitions'
import { IMPORTED_CARD_NAMES } from '../src/main/domain/content/imported-cards.definitions'
import type { CardSpell } from '../src/main/domain/content/spells/card-spell'
import { CARD_SPELLS } from '../src/main/domain/content/spells/catalog'
import {
  emptyTaken,
  generateSpell,
  refitSpell,
} from '../src/test/helpers/spell-generator'

const R = DEFAULT_GRID_RULES
const here = dirname(fileURLToPath(import.meta.url))
const fileOf = (family: string): string =>
  join(here, `../src/main/domain/content/spells/${family}.spells.ts`)

const cardName = (code: string): string =>
  HUMANS.find((c) => c.id === code)?.nameFr ??
  IMPORTED_CARD_NAMES[code]?.nameFr ??
  code

// Objets écrits sur une ligne : Biome ne les déplie que s'ils débordent.
function block(code: string, { nameFr, nameEn, spell }: CardSpell): string[] {
  const { effects, shape, ...head } = spell
  return [
    `  '${code}': {`,
    `    nameFr: ${JSON.stringify(nameFr)},`,
    `    nameEn: ${JSON.stringify(nameEn)},`,
    '    spell: {',
    ...Object.entries(head).map(
      ([key, value]) => `      ${key}: ${JSON.stringify(value)},`,
    ),
    `      shape: ${JSON.stringify(shape)},`,
    '      effects: [',
    ...effects.map((e) => `        ${JSON.stringify(e)},`),
    '      ],',
    '    },',
    '  },',
  ]
}

function comment(code: string): string {
  const card = CARD_ROSTER[code]
  return `  // ${cardName(code)} — ${card?.rarity} ${card?.archetype} ${card?.element}`
}

/** Remplace, dans le fichier de sa famille, la fiche de chaque carte donnée. */
function rewrite(family: string, entries: Map<string, CardSpell>): void {
  const lines = readFileSync(fileOf(family), 'utf-8').split('\n')
  for (const [code, entry] of entries) {
    const start = lines.findIndex((l) => l.startsWith(`  '${code}': {`))
    const end = lines.findIndex(
      (l, i) => i > start && (l.startsWith('  // ') || l === '}'),
    )
    if (start === -1 || end === -1) {
      throw new Error(`Fiche ${code} introuvable dans ${fileOf(family)}`)
    }
    lines.splice(start, end - start, ...block(code, entry))
  }
  writeFileSync(fileOf(family), lines.join('\n'))
}

function writeFamily(family: string, force: boolean): void {
  const codes = Object.keys(CARD_ROSTER)
    .filter((code) => CARD_ROSTER[code]?.family === family)
    .sort()
  if (codes.length === 0) {
    throw new Error(`Famille inconnue : ${family}`)
  }
  if (existsSync(fileOf(family)) && !force) {
    throw new Error(`${fileOf(family)} existe déjà : --force pour l'écraser`)
  }
  // Les sorts déjà écrits des autres familles gardent signature et nom.
  const taken = emptyTaken()
  for (const [code, { nameFr, nameEn, spell }] of Object.entries(CARD_SPELLS)) {
    if (CARD_ROSTER[code]?.family !== family) {
      taken.signatures.add(spellSignature(spell))
      taken.namesFr.add(nameFr)
      taken.namesEn.add(nameEn)
    }
  }
  const entries = codes.flatMap((code) => [
    comment(code),
    ...block(code, generateSpell(code, taken, R)),
  ])
  writeFileSync(
    fileOf(family),
    `import type { CardSpell } from './card-spell'

export const ${family.toUpperCase()}_SPELLS: Record<string, CardSpell> = {
${entries.join('\n')}
}
`,
  )
  console.log(`${codes.length} sorts écrits pour ${family}`)
}

function refitAll(): void {
  const fitted = new Map<string, CardSpell>()
  const broken: string[] = []
  const seen = new Set<string>()
  // Les épiques et légendaires d'abord : à signature égale, c'est la fiche
  // générée qui cède.
  const handWritten = (code: string): number =>
    ['EPIC', 'LEGENDARY'].includes(CARD_ROSTER[code]?.rarity ?? '') ? 0 : 1
  const ordered = Object.entries(CARD_SPELLS).sort(
    ([a], [b]) => handWritten(a) - handWritten(b) || a.localeCompare(b),
  )
  for (const [code, entry] of ordered) {
    const card = CARD_ROSTER[code]
    if (!card) {
      throw new Error(`Carte inconnue : ${code}`)
    }
    const spell = refitSpell(entry.spell, card.archetype)
    const signature = spell && spellSignature(spell)
    if (
      spell &&
      signature &&
      !seen.has(signature) &&
      !catalogProblem(spell, card, R)
    ) {
      seen.add(signature)
      fitted.set(code, { ...entry, spell })
    } else {
      broken.push(code)
    }
  }
  // Les fiches saines réservent leur signature et leur nom avant tout retirage.
  const taken = emptyTaken()
  for (const { nameFr, nameEn, spell } of fitted.values()) {
    taken.signatures.add(spellSignature(spell))
    taken.namesFr.add(nameFr)
    taken.namesEn.add(nameEn)
  }
  const byHand: string[] = []
  for (const code of broken) {
    const card = CARD_ROSTER[code]
    if (card?.rarity === 'EPIC' || card?.rarity === 'LEGENDARY') {
      const entry = CARD_SPELLS[code] as CardSpell
      const problem =
        catalogProblem(entry.spell, card, R) ?? 'hors de la bande de budget'
      byHand.push(`${code} (${cardName(code)}) : ${problem}`)
    } else {
      fitted.set(code, generateSpell(code, taken, R))
    }
  }
  const families = new Map<string, Map<string, CardSpell>>()
  for (const [code, entry] of fitted) {
    const family = CARD_ROSTER[code]?.family as string
    families.set(family, (families.get(family) ?? new Map()).set(code, entry))
  }
  for (const [family, entries] of families) {
    rewrite(family, entries)
  }
  console.log(
    `${fitted.size} fiches recalées, dont ${broken.length - byHand.length} retirées au générateur`,
  )
  if (byHand.length > 0) {
    console.log(`À reprendre à la main :\n  ${byHand.join('\n  ')}`)
    process.exitCode = 1
  }
}

const [first, flag] = process.argv.slice(2)
if (first === '--refit') {
  refitAll()
} else {
  writeFamily(first ?? '', flag === '--force')
}
