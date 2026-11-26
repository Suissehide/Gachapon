import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  inBudget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'
import {
  catalogProblem,
  spellSignature,
} from '../../main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import {
  CARD_SPELLS,
  cardSpell,
} from '../../main/domain/content/spells/catalog'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'

const R = DEFAULT_GRID_RULES
const entries = Object.entries(CARD_SPELLS).map(([code, entry]) => ({
  code,
  card: CARD_ROSTER[code],
  ...entry,
}))
/** Les familles déjà écrites : le catalogue se remplit famille par famille. */
const families = new Set(entries.map((e) => e.card?.family))

/** Les valeurs présentes plus d'une fois, avec les cartes qui les portent. */
function duplicates(of: (e: (typeof entries)[number]) => string) {
  const seen = new Map<string, string[]>()
  for (const e of entries) {
    seen.set(of(e), [...(seen.get(of(e)) ?? []), e.code])
  }
  return [...seen.entries()].filter(([, codes]) => codes.length > 1)
}

describe('catalogue des sorts', () => {
  it('donne un sort à chaque carte des familles écrites, et à elles seules', () => {
    const expected = Object.keys(CARD_ROSTER)
      .filter((code) => families.has(CARD_ROSTER[code]?.family))
      .sort()
    expect(entries.map((e) => e.code).sort()).toEqual(expected)
    expect(entries.length).toBeGreaterThan(0)
  })

  it('nomme chaque fiche par le code de sa carte', () => {
    for (const e of entries) {
      expect(e.spell.id).toBe(e.code.toLowerCase())
    }
  })

  it('ne contient que des fiches conformes aux règles du catalogue', () => {
    const problems = entries.flatMap((e) => {
      const problem = e.card && catalogProblem(e.spell, e.card, R)
      return problem ? [`${e.code} : ${problem}`] : []
    })
    expect(problems).toEqual([])
  })

  it('tient chaque sort dans la bande de budget', () => {
    const out = entries.flatMap((e) => {
      const budget = e.card ? spellBudget(e.spell, e.card.archetype) : 0
      return e.card && inBudget(budget, e.card.archetype) ? [] : [`${e.code} : ${budget.toFixed(2)}`]
    })
    expect(out).toEqual([])
  })

  it('ne répète ni signature, ni nom, ni texte', () => {
    expect(duplicates((e) => spellSignature(e.spell))).toEqual([])
    expect(duplicates((e) => e.nameFr)).toEqual([])
    expect(duplicates((e) => e.nameEn)).toEqual([])
    for (const locale of ['fr', 'en'] as const) {
      expect(
        duplicates((e) => describeSpell(e.spell, locale).join(' ')),
      ).toEqual([])
    }
  })

  it('rend le sort d’une carte, et refuse une carte sans sort', () => {
    const first = entries[0]
    expect(first && cardSpell(first.code)).toBe(first && CARD_SPELLS[first.code])
    expect(() => cardSpell('XXX-000')).toThrow(/Sort introuvable : XXX-000/)
  })
})
