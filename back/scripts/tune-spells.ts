/**
 * Ramène chaque sort vers 50 % au tournoi en ajustant ses montants (parts de
 * stat des dégâts, soins, boucliers…), sans toucher à sa structure, à ses
 * durées ni à son nom. Le budget n'est qu'un premier filtre : c'est le
 * tournoi qui dit ce qu'un sort vaut.
 *
 * Usage : npx tsx scripts/tune-spells.ts
 *   ROUNDS=5   passes de mesure et d'ajustement (défaut 5)
 *   FIGHTS=200 combats par carte et par passe (défaut 200)
 *   SOFTEN=HUM-037,ELF-035  n'ajuste que ces cartes, après avoir adouci
 *              leurs statuts et remis leur dégât à un niveau lisible
 * Réécrit les fichiers src/main/domain/content/spells/<famille>.spells.ts ;
 * lancer Biome ensuite.
 */
import { readFileSync, writeFileSync } from 'node:fs'

import type { Effect, Spell } from '../src/main/domain/combat/grid/spell'
import { CARD_ROSTER } from '../src/main/domain/content/card-roster'
import { CARD_SPELLS } from '../src/main/domain/content/spells/catalog'
import { runTournament } from '../src/test/helpers/grid-tournament'

const ROUNDS = Number(process.env.ROUNDS ?? 5)
const FIGHTS = Number(process.env.FIGHTS ?? 200)
const PARTS = ['atkPct', 'defPct', 'casterHpPct', 'maxHpPct']
const BAND = 0.06

/** Multiplie les montants d'un sort ; `null` si rien n'y est ajustable. */
function scale(spell: Spell, factor: number): Spell | null {
  let changed = false
  const effects = spell.effects.map((effect) => {
    const out: Record<string, unknown> = { ...effect }
    for (const key of PARTS) {
      const value = out[key]
      if (typeof value === 'number') {
        const step = value >= 40 ? 5 : 1
        const next = Math.max(step, Math.round((value * factor) / step) * step)
        changed ||= next !== value
        out[key] = next
      }
    }
    return out as Effect
  })
  return changed ? { ...spell, effects } : null
}

/**
 * Quand l'ajustement a réduit un dégât à presque rien, c'est que le reste du
 * sort (bonus d'équipe, marque…) pèse trop : on l'adoucit et on repart d'un
 * dégât lisible.
 */
function soften(spell: Spell): Spell {
  const softer = (value: number, min: number, step: number) =>
    Math.max(min, Math.round((value * 0.6) / step) * step)
  const effects = spell.effects.map((effect): Effect => {
    switch (effect.type) {
      case 'STATUS':
        return {
          ...effect,
          ...(effect.pct !== undefined && { pct: softer(effect.pct, 10, 5) }),
          durationMs: Math.max(
            Math.min(effect.durationMs, 1500),
            effect.durationMs - 1000,
          ),
        }
      case 'DAMAGE_MAX_HP':
        return { ...effect, pct: softer(effect.pct, 3, 1) }
      case 'ENERGY_GIVE':
      case 'ENERGY_DRAIN':
        return { ...effect, pct: softer(effect.pct, 10, 5) }
      case 'DAMAGE': {
        const hits = effect.hits ?? 1
        const out: Record<string, unknown> = { ...effect }
        const base = { atkPct: 90, defPct: 90, casterHpPct: 9 }
        for (const [key, value] of Object.entries(base)) {
          if (typeof out[key] === 'number' && !effect.when) {
            out[key] = Math.round(value / hits)
          }
        }
        return out as Effect
      }
      default:
        return effect
    }
  })
  return { ...spell, effects }
}

const spells = new Map(
  Object.entries(CARD_SPELLS).map(([code, entry]) => [code, entry.spell]),
)
const softened = process.env.SOFTEN?.split(',') ?? []
for (const code of softened) {
  spells.set(code, soften(spells.get(code) as Spell))
}
let pending = softened.length > 0 ? softened : [...spells.keys()]
const touched = new Set<string>(softened)

for (let round = 1; round <= ROUNDS && pending.length > 0; round++) {
  const result = runTournament(
    pending.map((code) => ({ code, spell: spells.get(code) as Spell })),
    {
      fights: FIGHTS,
      level: 1,
      palier: 1,
      flatStats: true,
      seed: `reglage-${round}`,
    },
  )
  const next: string[] = []
  for (const card of result.cards) {
    const gap = 0.5 - card.score
    if (Math.abs(gap) <= BAND) {
      continue
    }
    // Un écart de 10 points demande environ 20 % de montant.
    const factor = Math.min(1.5, Math.max(0.65, 1 + gap * 2))
    const scaled = scale(spells.get(card.code) as Spell, factor)
    if (scaled) {
      spells.set(card.code, scaled)
      touched.add(card.code)
      next.push(card.code)
    } else {
      console.log(
        `  ${card.code} : rien à ajuster (${(card.score * 100).toFixed(0)} %)`,
      )
    }
  }
  console.log(
    `passe ${round} : ${pending.length} mesurées, ${next.length} ajustées`,
  )
  pending = next
}

/** Remplace, dans le fichier de la famille, la liste d'effets de chaque carte. */
const byFamily = new Map<string, string[]>()
for (const code of touched) {
  const family = CARD_ROSTER[code]?.family as string
  byFamily.set(family, [...(byFamily.get(family) ?? []), code])
}
for (const [family, codes] of byFamily) {
  const path = `src/main/domain/content/spells/${family}.spells.ts`
  const lines = readFileSync(path, 'utf-8').split('\n')
  for (const code of codes) {
    const start = lines.findIndex((l) => l.startsWith(`  '${code}': {`))
    // Biome écrit une liste d'un seul effet sur une ligne, les autres sur
    // plusieurs : on remplace de `effects:` à la fin de la liste.
    const from = lines.findIndex(
      (l, i) => i > start && l.startsWith('      effects: ['),
    )
    const oneLine = lines[from]?.trimEnd().endsWith('],')
    const to = oneLine
      ? from
      : lines.findIndex((l, i) => i > from && l === '      ],')
    const effects = (spells.get(code) as Spell).effects
    lines.splice(
      from,
      to - from + 1,
      '      effects: [',
      ...effects.map((e) => `        ${JSON.stringify(e)},`),
      '      ],',
    )
  }
  writeFileSync(path, lines.join('\n'))
}
console.log(
  `${touched.size} sorts réécrits, ${pending.length} encore hors bande`,
)
