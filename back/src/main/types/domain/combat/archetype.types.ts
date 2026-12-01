/**
 * Archétypes de carte, ceux du classeur de production (colonne « Archétype »).
 */
export const CARD_ARCHETYPES = [
  'TANK',
  'SUPPORT',
  'FIGHTER',
  'BALANCED',
  'RANGER',
  'ASSASSIN',
  'MAGE',
] as const
export type CardArchetype = (typeof CARD_ARCHETYPES)[number]
