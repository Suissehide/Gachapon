type Powered = { hp: number; atk: number; def: number; spd: number }

/** Vitesse neutre : elle multiplie le rendement de tout le reste. */
const SPD_REF = 100

/**
 * Puissance affichée d'une unité. Un repère de lecture pour le joueur, pas un
 * outil de calibration : elle ignore le sort, la portée et le placement.
 */
export function gridUnitPower(unit: Powered): number {
  return Math.round(
    (unit.hp / 2 + unit.atk * 1.5 + unit.def) * (unit.spd / SPD_REF),
  )
}

export function gridTeamPower(units: readonly Powered[]): number {
  return units.reduce((sum, unit) => sum + gridUnitPower(unit), 0)
}
