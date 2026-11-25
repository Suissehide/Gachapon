import { damageReduction } from '../combat-stats.domain'
import { elementMultiplier } from '../element'
import type { GridRules } from './grid-rules'

export type Striker = {
  atk: number
  critRate: number
  critDmg: number
  armorPen: number
  lifesteal: number
  element: string | null
}
export type Struck = { def: number; element: string | null }
export type BasicHit = {
  damage: number
  crit: boolean
  elementMult: number
  /** Soin brut du vol de vie : l'appelant le borne aux PV max. */
  lifesteal: number
}

const pct = (value: number) => Math.max(0, Math.min(100, value)) / 100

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
  const effectiveDef = target.def * (1 - pct(attacker.armorPen))
  const raw =
    attacker.atk *
    (crit ? attacker.critDmg / 100 : 1) *
    elementMult *
    (1 - damageReduction(effectiveDef, rules.defenseK))
  const damage = Math.max(1, Math.round(raw))
  return {
    damage,
    crit,
    elementMult,
    lifesteal: Math.round(damage * pct(attacker.lifesteal)),
  }
}
