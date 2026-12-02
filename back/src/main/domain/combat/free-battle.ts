/**
 * Nombre de combats remboursés parmi `runs` (nœud Endurant) : chaque combat
 * est offert avec une chance de `chancePct` %.
 */
export function freeRuns(
  runs: number,
  chancePct: number,
  rng: () => number,
): number {
  if (chancePct <= 0) {
    return 0
  }
  let free = 0
  for (let i = 0; i < runs; i++) {
    if (rng() * 100 < chancePct) {
      free++
    }
  }
  return free
}

/** `amount` majoré (ou minoré si `pct` < 0) de `pct` %, jamais sous 0. */
export function withPct(amount: number, pct: number): number {
  return Math.max(0, Math.round(amount * (1 + pct / 100)))
}

/**
 * Énergie rendue après un combat unique : tout le coût si Endurant le
 * rembourse, sinon, sur une défaite, la part `retreatPct` % (nœud Retraite),
 * arrondie à l'inférieur.
 */
export function battleRefund(
  cost: number,
  won: boolean,
  freeBattle: boolean,
  retreatPct: number,
): number {
  if (freeBattle) {
    return cost
  }
  return won ? 0 : Math.floor((cost * retreatPct) / 100)
}
