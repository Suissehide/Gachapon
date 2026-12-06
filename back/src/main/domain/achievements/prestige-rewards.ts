import type { AchievementCriterion } from './criterion.types'

// Succès dont la récompense ne se regagne pas après un prestige : la série et
// les machines achetées survivent au prestige (la récompense tomberait d'un
// coup), les succès d'événement ne se font qu'une fois.
const NOT_REPAID: ReadonlySet<AchievementCriterion['type']> = new Set([
  'STREAK_REACHED',
  'MACHINES_OWNED',
  'CUSTOM_EVENT',
])

export function isRepaidAfterPrestige(
  criterion: AchievementCriterion,
): boolean {
  return !NOT_REPAID.has(criterion.type)
}

/** Le premier versement porte l'id du succès, les suivants `p<rang>:<id>`. */
export function achievementRewardSourceId(
  achievementId: string,
  prestigeRank: number,
  firstUnlock: boolean,
): string {
  return firstUnlock ? achievementId : `p${prestigeRank}:${achievementId}`
}

export function achievementIdOfRewardSourceId(sourceId: string): string {
  return sourceId.replace(/^p\d+:/, '')
}
