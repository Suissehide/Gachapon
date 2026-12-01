import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import { gridBaseStats } from '../../combat/grid/grid-card-stats'
import type { GridRules } from '../../combat/grid/grid-rules'
import type { Spell } from '../../combat/grid/spell'
import {
  BUDGET_BAND,
  budgetTarget,
  spellBudget,
} from '../../combat/grid/spell-budget'
import {
  baseSpellProblem,
  catalogProblem,
} from '../../combat/grid/spell-catalog-rules'
import type { MonsterVariant } from './monster'

/** Part du budget de son archétype que vise une variante à contre-emploi. */
const OFF_ROLE_SHARE = 0.85

/**
 * Ce qui cloche dans un monstre, ou `null`. Un monstre suit les règles d'une
 * carte rare de son archétype. `home` est le rôle d'origine de sa famille :
 * hors de ce rôle, son sort vise un budget réduit — un Minotaure qui soigne
 * soigne moins qu'un soigneur né.
 */
export function monsterProblem(
  variant: MonsterVariant,
  home: CardArchetype,
  rules: GridRules,
): string | null {
  const { archetype, element, family, spell } = variant
  const problem = catalogProblem(
    spell,
    { rarity: 'RARE', archetype, element, family },
    rules,
  )
  if (problem) {
    return problem
  }
  const share = archetype === home ? 1 : OFF_ROLE_SHARE
  const ratio =
    spellBudget(spell, archetype) / (budgetTarget(archetype) * share)
  return Math.abs(ratio - 1) <= BUDGET_BAND.tolerance + 1e-9
    ? null
    : `budget à ${Math.round(ratio * 100)} % de sa cible`
}

/** Un boss a droit aux briques rares, pas à relever ses totems. */
export function bossSpellProblem(
  spell: Spell,
  range: number,
  rules: GridRules,
): string | null {
  if (spell.effects.some((e) => e.type === 'REVIVE')) {
    return 'résurrection interdite à un boss'
  }
  return baseSpellProblem(spell, range, rules, { rareBricks: true })
}

/** Un totem ne sert que son boss. */
export function totemSpellProblem(
  spell: Spell,
  rules: GridRules,
): string | null {
  if (spell.shape.type !== 'ALLY_BOSS') {
    return 'un totem ne vise que son boss'
  }
  if (spell.effects.some((e) => 'atkPct' in e && e.atkPct !== undefined)) {
    return 'montant tiré de l’attaque : un totem n’en a pas'
  }
  // Immobile : sa portée ne contraint aucune forme.
  const { range } = gridBaseStats('RARE', 'SUPPORT')
  return baseSpellProblem(spell, range, rules, { rareBricks: false })
}
