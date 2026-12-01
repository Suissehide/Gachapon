import { describe, expect, it } from '@jest/globals'

import { TOWER_ELEMENTS } from '../../main/domain/tower/tower-slots'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { spellSignature } from '../../main/domain/combat/grid/spell-catalog-rules'
import {
  FAMILIES,
  FAMILY_ELEMENTS,
  type FamilySlug,
} from '../../main/domain/content/bestiary.definitions'
import { monsterProblem } from '../../main/domain/content/monsters/monster-rules'
import {
  homeArchetype,
  MONSTERS,
  monsterKey,
  monstersOf,
  monstersOfFamily,
} from '../../main/domain/content/monsters/monsters.definitions'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'
import { CARD_ARCHETYPES } from '../../main/types/domain/combat/archetype.types'

const MELEE = ['TANK', 'FIGHTER', 'BALANCED', 'ASSASSIN']
const BACK = ['MAGE', 'RANGER', 'SUPPORT']
const families = Object.keys(FAMILIES) as FamilySlug[]

describe('bestiaire', () => {
  it('a des clés uniques', () => {
    expect(new Set(MONSTERS.map(monsterKey)).size).toBe(MONSTERS.length)
  })

  it.each(families)('%s a 2 ou 3 variantes, dont son élément d’origine', (family) => {
    const variants = monstersOfFamily(family)
    expect(variants.length).toBeGreaterThanOrEqual(2)
    expect(variants.length).toBeLessThanOrEqual(3)
    expect(variants.map((v) => v.element)).toContain(FAMILY_ELEMENTS[family])
    expect(homeArchetype(family)).toBe(
      variants.find((v) => v.element === FAMILY_ELEMENTS[family])?.archetype,
    )
  })

  it.each(TOWER_ELEMENTS)('la tour %s a de quoi varier ses étages', (element) => {
    const archetypes = new Set(monstersOf(element).map((v) => v.archetype))
    expect(monstersOf(element).length).toBeGreaterThanOrEqual(5)
    expect(archetypes.size).toBeGreaterThanOrEqual(4)
    expect(MELEE.some((a) => archetypes.has(a as never))).toBe(true)
    expect(BACK.some((a) => archetypes.has(a as never))).toBe(true)
  })

  it('Lumière et Ténèbres ont au moins 3 variantes, les sept archétypes existent', () => {
    expect(monstersOf('LIGHT').length).toBeGreaterThanOrEqual(3)
    expect(monstersOf('DARK').length).toBeGreaterThanOrEqual(3)
    expect(new Set(MONSTERS.map((v) => v.archetype)).size).toBe(
      CARD_ARCHETYPES.length,
    )
  })

  it.each(MONSTERS.map((v) => [monsterKey(v), v] as const))(
    '%s suit les règles du catalogue et son budget',
    (_key, v) => {
      expect(
        monsterProblem(v, homeArchetype(v.family), DEFAULT_GRID_RULES),
      ).toBeNull()
      expect(v.spell.id).toBe(`mon-${v.family}-${v.element.toLowerCase()}`)
      expect(describeSpell(v.spell, 'fr').length).toBeGreaterThan(0)
      expect(describeSpell(v.spell, 'en')).toHaveLength(
        describeSpell(v.spell, 'fr').length,
      )
    },
  )

  it('n’a pas deux sorts de même structure, ni de même nom', () => {
    for (const of of [
      (v: (typeof MONSTERS)[number]) => spellSignature(v.spell),
      (v: (typeof MONSTERS)[number]) => v.nameFr,
      (v: (typeof MONSTERS)[number]) => v.nameEn,
    ]) {
      expect(new Set(MONSTERS.map(of)).size).toBe(MONSTERS.length)
    }
    for (const v of MONSTERS) {
      expect(v.nameFr.length).toBeGreaterThan(2)
      expect(v.nameEn).not.toMatch(/[àâçéèêëîïôûùüÿœ]/i)
    }
  })
})
