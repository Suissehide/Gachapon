import { isStageCleared } from '../campaign/campaign.domain'
import {
  CHAPTER_COUNT,
  STAGES_PER_CHAPTER,
} from '../content/campaign.definitions'

export type PrestigeBlocker =
  | 'LEVEL'
  | 'CAMPAIGN'
  | 'DUEL'
  | 'BET'
  | 'PENDING_REWARDS'

export type PrestigeEligibilityInput = {
  level: number
  levelCap: number
  campaign: { highestChapter: number; highestIndex: number } | null
  activeDuels: number
  activeBets: number
  pendingRewards: number
}

/** Premier obstacle au prestige, dans l'ordre d'affichage, ou null si éligible. */
export function prestigeBlocker(
  input: PrestigeEligibilityInput,
): PrestigeBlocker | null {
  if (input.level < input.levelCap) {
    return 'LEVEL'
  }
  const lastStage = { chapter: CHAPTER_COUNT, index: STAGES_PER_CHAPTER }
  if (!input.campaign || !isStageCleared(lastStage, input.campaign)) {
    return 'CAMPAIGN'
  }
  if (input.activeDuels > 0) {
    return 'DUEL'
  }
  if (input.activeBets > 0) {
    return 'BET'
  }
  if (input.pendingRewards > 0) {
    return 'PENDING_REWARDS'
  }
  return null
}

export function prestigePoints(rank: number, pointsPerRank: number): number {
  return rank * pointsPerRank
}
