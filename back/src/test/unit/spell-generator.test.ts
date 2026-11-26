import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import type { Effect } from '../../main/domain/combat/grid/spell'
import {
  inBudget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'
import {
  catalogProblem,
  rareBricksOf,
  scaleOf,
  spellSignature,
} from '../../main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import {
  ARCHETYPE_SHAPES,
  BRICKS,
  ELEMENT_FLAVORS,
  emptyTaken,
  FAMILY_TWISTS,
  type GeneratedSpell,
  generateSpell,
} from '../helpers/spell-generator'

const R = DEFAULT_GRID_RULES
const codes = Object.keys(CARD_ROSTER)

// Les 602 premiers jets, tirés une fois pour tous les tests.
const taken = emptyTaken()
const all = new Map<string, GeneratedSpell>(
  codes.map((code) => [code, generateSpell(code, taken, R)]),
)
const entries = [...all.entries()].map(([code, g]) => ({
  code,
  card: CARD_ROSTER[code] as (typeof CARD_ROSTER)[string],
  ...g,
}))

describe('générateur de sorts', () => {
  it('rend le même sort pour le même code', () => {
    const code = codes[0] as string
    expect(generateSpell(code, emptyTaken(), R)).toEqual(
      generateSpell(code, emptyTaken(), R),
    )
  })

  it('donne à chaque carte une signature et un nom qui n’existent pas ailleurs', () => {
    const unique = (of: (g: GeneratedSpell) => string) =>
      new Set(entries.map(of)).size
    expect(unique((g) => spellSignature(g.spell))).toBe(602)
    expect(unique((g) => g.nameFr)).toBe(602)
    expect(unique((g) => g.nameEn)).toBe(602)
  })

  it('ne produit que des fiches valides, dans la bande de budget', () => {
    for (const { card, spell } of entries) {
      expect(catalogProblem(spell, card, R)).toBeNull()
      expect(inBudget(spellBudget(spell, card.archetype), card.archetype)).toBe(true)
    }
  })

  it('prend la forme dans la table de l’archétype', () => {
    for (const { card, spell } of entries) {
      const allowed = ARCHETYPE_SHAPES[card.archetype].map(([s]) => s.type)
      expect(allowed).toContain(spell.shape.type)
    }
  })

  it('colore la plupart des sorts par leur élément', () => {
    // La signature d'une brique : son type et, pour un statut, lequel.
    const tag = (e: Effect) => (e.type === 'STATUS' ? e.status : e.type)
    const probe = { rng: () => 0, card: entries[0]?.card, shape: { type: 'TARGET' } }
    const tagsOf = (element: string) =>
      new Set(
        (ELEMENT_FLAVORS[element] ?? []).map((id) =>
          tag(BRICKS[id].build(probe as never)),
        ),
      )
    for (const element of Object.keys(ELEMENT_FLAVORS)) {
      const mine = entries.filter((e) => e.card.element === element)
      const tags = tagsOf(element)
      const colored = mine.filter((e) =>
        e.spell.effects.some((effect) => tags.has(tag(effect))),
      )
      expect(colored.length / mine.length).toBeGreaterThan(0.6)
    }
  })

  it('ne tire aucune brique rare', () => {
    expect(entries.filter((e) => rareBricksOf(e.spell).length > 0)).toEqual([])
  })

  it('fait varier l’échelle des soins et des boucliers', () => {
    const lines = entries.flatMap((e) =>
      e.spell.effects.filter((x) => x.type === 'HEAL' || x.type === 'SHIELD'),
    )
    expect(lines.length).toBeGreaterThan(150)
    for (const scale of ['atk', 'def', 'hp', 'maxHp']) {
      const share = lines.filter((l) => scaleOf(l) === scale).length / lines.length
      expect([scale, share > 0.1]).toEqual([scale, true])
    }
  })

  it('connaît une variation pour chacune des 18 familles', () => {
    const families = new Set(entries.map((e) => e.card.family))
    expect(Object.keys(FAMILY_TWISTS).sort()).toEqual([...families].sort())
  })
})
