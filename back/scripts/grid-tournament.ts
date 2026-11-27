/**
 * Mesure ce que vaut le sort de chaque carte (cœur :
 * src/test/helpers/grid-tournament.ts) : la carte prend le poste de son
 * archétype dans l'équipe de référence et affronte cette même équipe.
 *
 * Usage : npx tsx scripts/grid-tournament.ts
 *   FIGHTS=200  combats par carte (défaut 100)
 *   LEVEL=40    niveau des deux équipes (défaut 1 ; le palier suit)
 *   FLAT=1      la carte testée a les stats d'une rare : mesure le sort seul
 *   ONLY=humans une seule famille
 */

import { MAX_PALIER } from '../src/main/domain/card-leveling/card-leveling.domain'
import { DEFAULT_GRID_RULES } from '../src/main/domain/combat/grid/grid-rules'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { CARD_SPELLS } from '../src/main/domain/content/spells/catalog'
import {
  type CardResult,
  runTournament,
} from '../src/test/helpers/grid-tournament'
import { emptyTaken, generateSpell } from '../src/test/helpers/spell-generator'

const fights = Number(process.env.FIGHTS ?? 100)
const level = Number(process.env.LEVEL ?? 1)
const only = process.env.ONLY

// DRAFT=1 : les 602 premiers jets du générateur, sans rien écrire. Sert à
// régler les prix avant de produire les fichiers.
const taken = emptyTaken()
const source =
  process.env.DRAFT === '1'
    ? Object.keys(CARD_ROSTER).map(
        (code) =>
          [code, generateSpell(code, taken, DEFAULT_GRID_RULES)] as const,
      )
    : Object.entries(CARD_SPELLS)
const entrants = source
  .filter(([code]) => !only || CARD_ROSTER[code]?.family === only)
  .map(([code, { spell }]) => ({ code, spell }))

const options = {
  fights,
  level,
  palier: Math.min(MAX_PALIER, Math.max(1, Math.ceil(level / 10))),
  flatStats: process.env.FLAT === '1',
  seed: 'tournoi',
}
const result = runTournament(entrants, options)

console.log(
  'Témoins (taux de victoire de la carte de référence de l’archétype)',
)
for (const [archetype, rate] of Object.entries(result.witnesses)) {
  console.log(`  ${archetype.padEnd(10)} ${(rate * 100).toFixed(1)} %`)
}

const pct = (value: number) => `${(value * 100).toFixed(1)} %`
const mean = (cards: CardResult[], of: (c: CardResult) => number) =>
  cards.reduce((sum, c) => sum + of(c), 0) / Math.max(1, cards.length)

function table(title: string, key: 'archetype' | 'element' | 'rarity') {
  console.log(`\n${title}`)
  const groups = new Map<string, CardResult[]>()
  for (const card of result.cards) {
    const group = CARD_ROSTER[card.code]?.[key] ?? '?'
    groups.set(group, [...(groups.get(group) ?? []), card])
  }
  for (const [group, cards] of [...groups.entries()].sort()) {
    console.log(
      `  ${group.padEnd(10)} ${String(cards.length).padStart(3)} cartes  score ${pct(mean(cards, (c) => c.score))}  sorts/combat ${mean(cards, (c) => c.casts / c.fights).toFixed(2)}`,
    )
  }
}

console.log(
  `${entrants.length} cartes, ${fights} combats chacune, niveau ${level}${process.env.FLAT === '1' ? ', stats égales' : ''}`,
)
console.log(
  `durée médiane ${(result.medianDurationMs / 1000).toFixed(1)} s, fins au temps ${pct(mean(result.cards, (c) => c.timeouts / c.fights))}, miroir de référence ${pct(result.mirrorWinRate)}`,
)
table('Par archétype', 'archetype')
table('Par élément', 'element')
table('Par rareté', 'rarity')

// Score moyen des cartes dont le sort contient chaque brique : une brique
// dont les porteurs perdent est trop chère, et inversement.
const bySpell = new Map(entrants.map((e) => [e.code, e.spell]))
const bricks = new Map<string, CardResult[]>()
for (const card of result.cards) {
  const spell = bySpell.get(card.code)
  const tags = new Set([
    `forme ${spell?.shape.type}`,
    ...(spell?.effects ?? []).map((e) =>
      e.type === 'STATUS' ? e.status : `${e.type}${e.to ? `>${e.to}` : ''}`,
    ),
  ])
  for (const tag of tags) {
    bricks.set(tag, [...(bricks.get(tag) ?? []), card])
  }
}
console.log('\nPar brique')
for (const [tag, cards] of [...bricks.entries()].sort(
  (a, b) => mean(a[1], (c) => c.score) - mean(b[1], (c) => c.score),
)) {
  console.log(
    `  ${tag.padEnd(24)} ${String(cards.length).padStart(3)}  score ${pct(mean(cards, (c) => c.score))}`,
  )
}

const out = result.cards
  .filter((c) => c.score < 0.4 || c.score > 0.6)
  .sort((a, b) => a.score - b.score)
console.log(`\nHors 40-60 % : ${out.length} sur ${result.cards.length}`)
for (const c of out.length > 40
  ? [...out.slice(0, 20), ...out.slice(-20)]
  : out) {
  const card = CARD_ROSTER[c.code]
  console.log(
    `  ${c.code} ${card?.rarity} ${card?.archetype} ${card?.element} ${pct(c.score)} (${(c.casts / c.fights).toFixed(1)} sorts/combat)`,
  )
}
const silent = result.cards.filter((c) => c.casts === 0)
console.log(
  `\nNe lancent jamais : ${silent.map((c) => c.code).join(', ') || 'aucune'}`,
)
