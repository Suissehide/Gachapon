/**
 * Plafond journalier d'achats de packs d'énergie : la valeur de config plus
 * les paliers de la compétence Opulence. Extrait du domaine pour que la règle
 * soit testable sans base — `#checkEnergyDailyCap` ne fait plus que compter
 * les achats du jour et comparer.
 */
/**
 * Plafond journalier propre à un article (`value.dailyCap`), ou `null` s'il
 * n'en a pas. Compté par article, en plus du plafond des packs d'énergie.
 */
export function itemDailyCap(value: unknown): number | null {
  const cap = (value as { dailyCap?: unknown } | null)?.dailyCap
  return typeof cap === 'number' && Number.isInteger(cap) && cap > 0
    ? cap
    : null
}

export function effectiveEnergyDailyCap(
  baseCap: number,
  capBonus: number,
): number {
  return Math.max(0, baseCap + capBonus)
}
