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
 * l'ordre, donc un joueur tout débloqué retrouve exactement le tirage commun.
 *
 * Le tirage est figé dès sa première matérialisation : quand `materialized`
 * (clés des quêtes déjà posées pour la période) n'est pas vide, ce sont ces
 * quêtes-là, dans l'ordre commun, quel que soit l'état des déblocages. Sinon un
 * (dé)verrouillage en cours de semaine ferait apparaître une quête de plus.
 */
export function weeklyQuestsForUser<
  T extends { key: string; criterion: { event: AchievementEventKind } },
>(
  pool: T[],
  periodKey: string,
  isUnlocked: (feature: Feature) => boolean,
  count = 3,
  materialized: ReadonlySet<string> = new Set(),
): T[] {
  const keep =
    materialized.size > 0
      ? (q: T) => materialized.has(q.key)
      : (q: T) => isQuestEligible(q.criterion.event, isUnlocked)
  return weeklyQuestOrder(pool, periodKey).filter(keep).slice(0, count)
}
