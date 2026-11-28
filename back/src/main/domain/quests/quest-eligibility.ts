import type { AchievementEventKind } from '../achievements/events.types'
import type { Feature } from '../skills/feature-unlocks'
import { weeklyQuestOrder } from './quest-matching'

const FEATURE_BY_EVENT: Partial<Record<AchievementEventKind, Feature>> = {
  ORDER_DELIVERED: 'orders',
  ALCHEMY_TRANSMUTED: 'alchemy',
  WANDERER_DEFEATED: 'wanderer',
}

/** Fonctionnalité qu'il faut avoir débloquée pour que l'événement existe. */
export const questFeature = (event: AchievementEventKind): Feature | null =>
  FEATURE_BY_EVENT[event] ?? null

/** Une quête est visible quand la fonctionnalité de son événement est débloquée. */
export const isQuestEligible = (
  event: AchievementEventKind,
  isUnlocked: (feature: Feature) => boolean,
): boolean => {
  const feature = questFeature(event)
  return feature === null || isUnlocked(feature)
}

/**
 * Tirage hebdomadaire du joueur : l'ordre commun de la semaine, filtré sur les
 * quêtes éligibles. Une quête verrouillée est remplacée par la suivante dans
 * l'ordre (`keep` garde une quête verrouillée dont la récompense est due), donc un joueur tout débloqué retrouve exactement le tirage commun.
 */
export function weeklyQuestsForUser<
  T extends { key: string; criterion: { event: AchievementEventKind } },
>(
  pool: T[],
  periodKey: string,
  isUnlocked: (feature: Feature) => boolean,
  count = 3,
  keep: (quest: T) => boolean = () => false,
): T[] {
  return weeklyQuestOrder(pool, periodKey)
    .filter((q) => keep(q) || isQuestEligible(q.criterion.event, isUnlocked))
    .slice(0, count)
}
