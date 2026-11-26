/**
 * Affiche les sorts d'une famille, tels qu'un joueur les lirait.
 * Usage : npx tsx scripts/print-spells.ts <famille> [fr|en]
 */
import { spellBudget } from '../src/main/domain/combat/grid/spell-budget'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { CARDS as HUMANS } from '../src/main/domain/content/cards.definitions'
import { IMPORTED_CARD_NAMES } from '../src/main/domain/content/imported-cards.definitions'
import { CARD_SPELLS } from '../src/main/domain/content/spells/catalog'
import { describeSpell } from '../src/main/domain/content/spells/describe-spell'

const [family, locale = 'fr'] = process.argv.slice(2)
const l = locale === 'en' ? 'en' : 'fr'

for (const [code, entry] of Object.entries(CARD_SPELLS).sort()) {
  const card = CARD_ROSTER[code]
  if (card?.family !== family) {
    continue
  }
  const human = HUMANS.find((c) => c.id === code)
  const names = human ?? IMPORTED_CARD_NAMES[code]
  const { spell } = entry
  const start = spell.startEnergy ? `, élan ${spell.startEnergy}` : ''
  console.log(
    `${code} ${l === 'fr' ? names?.nameFr : names?.nameEn} — ${card.rarity} ${card.archetype} ${card.element}`,
  )
  console.log(
    `  « ${l === 'fr' ? entry.nameFr : entry.nameEn} » (coût ${spell.cost}${start}, budget ${spellBudget(spell, card.archetype).toFixed(2)})`,
  )
  for (const text of describeSpell(spell, l)) {
    console.log(`    ${text}`)
  }
}
