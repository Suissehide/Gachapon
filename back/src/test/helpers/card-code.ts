import { randomUUID } from 'node:crypto'

/**
 * Un code pour une carte de test : sans code, une carte n'est donnée par
 * aucune source (tirage, boutique, récompense). Hors roster, il n'ouvre ni
 * stats ni sort : une carte qui doit combattre prend un vrai code du roster.
 */
export const testCardCode = () => `TST-${randomUUID().slice(0, 12)}`
