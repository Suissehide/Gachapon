import type { AchievementCriterion } from './criterion.types'
import type { AchievementEventKind } from './events.types'

type CriterionType = AchievementCriterion['type']

const COUNTER_TYPES: ReadonlySet<CriterionType> = new Set([
  'PULL_COUNT',
  'DUST_SPENT',
  'TOKENS_SPENT',
  'CARDS_RECYCLED',
  'REWARDS_CLAIMED',
  'STAGES_CLEARED_COUNT',
  'BOSS_DEFEATS_COUNT',
  'FLAWLESS_CLEARS_COUNT',
  'UNDERSTAFFED_CLEARS_COUNT',
])

const STATE_TYPES: ReadonlySet<CriterionType> = new Set([
  'OWN_RARITY_COUNT',
  'COLLECTION_COMPLETE',
  'SETS_COMPLETED',
  'LEVEL_REACHED',
  'STREAK_REACHED',
  'MACHINES_OWNED',
  'CAMPAIGN_CHAPTER_REACHED',
  'CARDS_AT_MAX_LEVEL',
])

export const isCounterCriterion = (c: AchievementCriterion): boolean =>
  COUNTER_TYPES.has(c.type)

export const isStateCriterion = (c: AchievementCriterion): boolean =>
  STATE_TYPES.has(c.type)

export const isCustomCriterion = (c: AchievementCriterion): boolean =>
  c.type === 'CUSTOM_EVENT'

const EVENT_TO_COUNTER_TYPES: Record<AchievementEventKind, CriterionType[]> = {
  PULL_COMPLETED: ['PULL_COUNT'],
  TOKENS_SPENT: ['TOKENS_SPENT'],
  DUST_SPENT: ['DUST_SPENT'],
  CARD_RECYCLED: ['CARDS_RECYCLED'],
  REWARD_CLAIMED: ['REWARDS_CLAIMED'],
  LEVEL_UP: [],
  STREAK_UPDATED: [],
  MACHINE_PURCHASED: [],
  STAGE_CLEARED: [
    'STAGES_CLEARED_COUNT',
    'BOSS_DEFEATS_COUNT',
    'FLAWLESS_CLEARS_COUNT',
    'UNDERSTAFFED_CLEARS_COUNT',
  ],
  CARD_LEVELED: [],
  GOLD_SPENT: [],
  TEAM_JOINED: [],
  // Aucun succès ne consomme encore les événements équipement : ils
  // n'existent que pour alimenter les quêtes (fan-out dans
  // AchievementsDomain.track). Les entrées vides sont exigées par le
  // Record exhaustif sur AchievementEventKind.
  EQUIPMENT_OBTAINED: [],
  EQUIPMENT_UPGRADED: [],
  EQUIPMENT_SALVAGED: [],
  ORDER_DELIVERED: [],
  ALCHEMY_TRANSMUTED: [],
  SKILL_INVESTED: [],
  FEATURE_UNLOCKED: [],
  WANDERER_DEFEATED: [],
}

const EVENT_TO_STATE_TYPES: Record<AchievementEventKind, CriterionType[]> = {
  PULL_COMPLETED: ['OWN_RARITY_COUNT', 'COLLECTION_COMPLETE', 'SETS_COMPLETED'],
  TOKENS_SPENT: [],
  DUST_SPENT: [],
  CARD_RECYCLED: ['OWN_RARITY_COUNT', 'COLLECTION_COMPLETE', 'SETS_COMPLETED'],
  REWARD_CLAIMED: [],
  LEVEL_UP: ['LEVEL_REACHED'],
  STREAK_UPDATED: ['STREAK_REACHED'],
  MACHINE_PURCHASED: ['MACHINES_OWNED'],
  STAGE_CLEARED: ['CAMPAIGN_CHAPTER_REACHED'],
  CARD_LEVELED: ['CARDS_AT_MAX_LEVEL'],
  GOLD_SPENT: [],
  TEAM_JOINED: [],
  // Aucun succès ne consomme encore les événements équipement : ils
  // n'existent que pour alimenter les quêtes (fan-out dans
  // AchievementsDomain.track). Les entrées vides sont exigées par le
  // Record exhaustif sur AchievementEventKind.
  EQUIPMENT_OBTAINED: [],
  EQUIPMENT_UPGRADED: [],
  EQUIPMENT_SALVAGED: [],
  ORDER_DELIVERED: [],
  ALCHEMY_TRANSMUTED: [],
  SKILL_INVESTED: [],
  FEATURE_UNLOCKED: [],
  WANDERER_DEFEATED: [],
}

export const counterTypesFor = (kind: AchievementEventKind): CriterionType[] =>
  EVENT_TO_COUNTER_TYPES[kind]

export const stateTypesFor = (kind: AchievementEventKind): CriterionType[] =>
  EVENT_TO_STATE_TYPES[kind]
