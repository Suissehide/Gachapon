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
