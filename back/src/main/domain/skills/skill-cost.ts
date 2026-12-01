type LevelCost = { level: number; cost: number }

/** Coût en points du niveau donné ; 1 si le niveau n'est pas défini. */
export function levelCost(levels: LevelCost[], level: number): number {
  return levels.find((l) => l.level === level)?.cost ?? 1
}

/** Coût cumulé des niveaux de `fromExclusive` (exclu) à `toInclusive` (inclus). */
export function levelRangeCost(
  levels: LevelCost[],
  fromExclusive: number,
  toInclusive: number,
): number {
  let total = 0
  for (let level = fromExclusive + 1; level <= toInclusive; level++) {
    total += levelCost(levels, level)
  }
  return total
}
