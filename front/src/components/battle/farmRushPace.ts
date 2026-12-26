// Le rythme et la distribution de la scène de combat multiple (`FarmRush`).

/** Durée d'un combat selon leur nombre : la scène entière reste sous 2,5 s. */
export function farmRushTiming(played: number): {
  step: number
  lead: number
  total: number
} {
  const step =
    played <= 1 ? 620 : Math.min(320, Math.round(1500 / Math.max(1, played)))
  const lead = 220
  // Dernier impact, puis le lot se pose et on a le temps de le voir.
  return { step, lead, total: lead + (played - 0.5) * step + 620 }
}

/**
 * Qui se fait battre à chaque combat : le boss s'il y en a un (le plus fort de
 * l'étage), sinon les adversaires à tour de rôle.
 */
export function rushOpponents(
  {
    enemies,
    isBoss,
  }: {
    enemies: { imageUrl: string | null; power: number }[]
    isBoss: boolean
  },
  played: number,
): (string | null)[] {
  const byPower = [...enemies].sort((a, b) => b.power - a.power)
  const cast = isBoss ? byPower.slice(0, 1) : byPower
  return Array.from(
    { length: played },
    (_, i) => cast[i % cast.length]?.imageUrl ?? null,
  )
}
