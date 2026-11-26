import { damageReduction } from '../combat-stats.domain'
import { elementMultiplier } from '../element'
import type { GridRules } from './grid-rules'

export type Striker = {
  atk: number
  critRate: number
  critDmg: number
  armorPen: number
  element: string | null
}
export type Struck = { def: number; element: string | null }
export type BasicHit = {
  damage: number
  crit: boolean
  elementMult: number
}

const pct = (value: number) => Math.max(0, Math.min(100, value)) / 100

/** Part des dégâts qui traverse la défense, pénétration d'armure comprise. */
export const defenseFactor = (
  def: number,
  armorPen: number,
  rules: GridRules,
): number => 1 - damageReduction(def * (1 - pct(armorPen)), rules.defenseK)

/** Soin du vol de vie pour `lost` PV réellement retirés à la cible. */
export const lifestealOf = (lost: number, lifesteal: number): number =>
  Math.round(lost * pct(lifesteal))

/**
 * Dégâts d'une attaque de base : critique, puis élément, puis défense.
 * `critRoll` est un tirage dans [0, 1[ fourni par l'appelant.
 */
export function basicHit(
  attacker: Striker,
  target: Struck,
  rules: GridRules,
  critRoll: number,
): BasicHit {
  const crit = critRoll < attacker.critRate / 100
  const elementMult = elementMultiplier(
    attacker.element,
    target.element,
    rules.elementAdvantageMult,
    rules.elementDisadvantageMult,
  )
  const raw =
    attacker.atk *
    (crit ? attacker.critDmg / 100 : 1) *
    elementMult *
    defenseFactor(target.def, attacker.armorPen, rules)
  return { damage: Math.max(1, Math.round(raw)), crit, elementMult }
}
