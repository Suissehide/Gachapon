// Le rythme et la distribution de la scène de combat multiple (`FarmRush`).

/** Accélère toute la scène d'un bloc, sans toucher à ses proportions. */
export const RUSH_SPEED = 1.25

/** Rythme de la mêlée, en secondes avant `RUSH_SPEED`. */
export function farmRushTiming(played: number): {
  /** Durée d'un combat. */
  step: number
  /** Quand le nuage éclate. */
  end: number
  /** Quand le résultat prend la place de la scène. */
  total: number
} {
  const step = played <= 1 ? 0.45 : Math.min(0.3, 1.5 / played)
  const end = 0.12 + Math.max(1, played) * step
  return { step, end, total: end + 0.95 }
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
