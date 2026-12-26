import { DEFAULT_GRID_RULES } from './grid-rules'

export type Powered = {
  hp: number
  atk: number
  def: number
  spd: number
  critRate: number
  critDmg: number
  armorPen: number
  lifesteal: number
}

/** Vitesse neutre : elle multiplie le rendement de tout le reste. */
const SPD_REF = 100

/** DEF sur laquelle on compte la pénétration : celle d'une cible bien équipée. */
const TARGET_DEF = 1500

/** Place la carte commune de référence, niveau 1 et nue, vers 415. */
const SCALE = 2.1

/**
 * Puissance affichée d'une unité : ses dégâts par seconde et ses PV effectifs,
 * selon les formules du moteur, à parts égales. Doubler l'un ou l'autre compte
 * donc autant, et une sous-stat de critique, de pénétration ou de vol de vie se
 * voit. Un repère de lecture : elle ignore le sort, la portée et le placement.
 * Miroir du front : `computePower` (`cardStats.ts`), tenu par une fixture.
 */
export function gridUnitPower(unit: Powered): number {
  const { defenseK } = DEFAULT_GRID_RULES
  const crit =
    1 + (Math.min(100, unit.critRate) / 100) * (unit.critDmg / 100 - 1)
  const pierce =
    (defenseK + TARGET_DEF) /
    (defenseK + TARGET_DEF * (1 - unit.armorPen / 100))
  // Le vol de vie prolonge l'unité d'une part des dégâts qu'elle inflige.
  const dps =
    unit.atk * (unit.spd / SPD_REF) * crit * pierce * (1 + unit.lifesteal / 300)
  const bulk = unit.hp * (1 + unit.def / defenseK)
  return Math.round(SCALE * Math.sqrt(dps * bulk))
}

export function gridTeamPower(units: readonly Powered[]): number {
  return units.reduce((sum, unit) => sum + gridUnitPower(unit), 0)
}
