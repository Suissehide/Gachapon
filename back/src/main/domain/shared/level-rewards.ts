export type MilestonePack = {
  level: number
  bonusPoints: number
  tokens: number
  dust: number
}

export const SKILL_POINTS_PER_LEVEL = 1

export const MILESTONE_PACKS: MilestonePack[] = [
  { level: 10, bonusPoints: 2, tokens: 5, dust: 100 },
  { level: 25, bonusPoints: 2, tokens: 10, dust: 300 },
  { level: 50, bonusPoints: 2, tokens: 15, dust: 800 },
  { level: 75, bonusPoints: 2, tokens: 20, dust: 1500 },
  { level: 100, bonusPoints: 2, tokens: 30, dust: 3000 },
]

/**
 * Paliers franchis en passant de oldLevel (exclu) à newLevel (inclus).
 * `bonusPct` (« Héritage ») relève les jetons et la poussière du pack, jamais
 * ses points de compétence.
 */
export function milestonesCrossed(
  oldLevel: number,
  newLevel: number,
  bonusPct = 0,
): MilestonePack[] {
  const mult = 1 + bonusPct / 100
  return MILESTONE_PACKS.filter(
    (m) => m.level > oldLevel && m.level <= newLevel,
  ).map((m) => ({
    ...m,
    tokens: Math.round(m.tokens * mult),
    dust: Math.round(m.dust * mult),
  }))
}

/** Points de compétence gagnés : 1 par niveau + bonus des paliers franchis. */
export function skillPointsGained(oldLevel: number, newLevel: number): number {
  if (newLevel <= oldLevel) {
    return 0
  }
  const bonus = milestonesCrossed(oldLevel, newLevel).reduce(
    (sum, m) => sum + m.bonusPoints,
    0,
  )
  return (newLevel - oldLevel) * SKILL_POINTS_PER_LEVEL + bonus
}

/**
 * sourceId d'un palier : unique par (palier, rang de prestige), pour que
 * chaque partie repaie les paliers. Le rang 0 garde la forme
 * `level-N`, celle des lignes déjà en base.
 */
export function milestoneSourceId(level: number, prestigeRank: number): string {
  return prestigeRank > 0 ? `p${prestigeRank}:level-${level}` : `level-${level}`
}
