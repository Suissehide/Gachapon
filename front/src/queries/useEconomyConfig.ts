import { useQuery } from '@tanstack/react-query'

import { type EconomyConfig, getEconomyConfig } from '../api/economy.api.ts'

export const DEFAULT_ECONOMY: EconomyConfig = {
  xp: {
    base: 100,
    slope: 44,
    levelCap: 100,
    skillPointsPerLevel: 1,
    milestones: [
      { level: 10, bonusPoints: 2, tokens: 5, dust: 100 },
      { level: 25, bonusPoints: 2, tokens: 10, dust: 300 },
      { level: 50, bonusPoints: 2, tokens: 15, dust: 800 },
      { level: 75, bonusPoints: 2, tokens: 20, dust: 1500 },
      { level: 100, bonusPoints: 2, tokens: 30, dust: 3000 },
    ],
  },
  gacha: {
    pullTokenCost: 1,
    pityThreshold: 300,
    astralPityThreshold: 300,
    tokenRegenIntervalMinutes: 60,
    tokenMaxStock: 10,
  },
  recycle: {
    COMMON: 10,
    UNCOMMON: 30,
    RARE: 80,
    EPIC: 240,
    LEGENDARY: 800,
  },
  card: {
    goldCostBase: 5,
    goldCostExp: 1.6,
    dustCostBase: 0.5,
    dustCostExp: 1.4,
    rarityMult: {
      COMMON: 0.25,
      UNCOMMON: 0.4,
      RARE: 0.7,
      EPIC: 2.3,
      LEGENDARY: 3.0,
    },
    statGrowthPerLevel: 0.09,
    ascensionStatBonus: 0.15,
    finishMult: { BRILLIANT: 1.08, HOLOGRAPHIC: 1.15 },
    maxPalier: 7,
  },
  combat: {
    pointsMax: 120,
    regenSeconds: 300,
    battleCost: 5,
    sweepCost: 5,
    elementAdvantageMult: 1.25,
    elementAdvantageCritBonus: 15,
    elementDisadvantageMult: 0.75,
    baseCritRate: 5,
    baseCritDmg: 150,
    baseArmorPen: 0,
    baseLifesteal: 0,
    defenseK: 1000,
  },
  raid: {
    attacksPerDay: 2,
    timeoutTurns: 10,
    minMembers: 10,
    levelHpBonusPct: 100,
    levelRewardPct: 50,
  },
  duel: { pullCount: 5 },
  bet: { pullWindow: 10, minStake: 50, maxStake: 2000 },
  team: {
    maxMembers: 35,
    recruitDays: 7,
    // Repli aligné sur `DEFAULTS` (back/infra/config/config.service.ts) : les
    // quatre bonus ouverts au niveau 1, dix rangs chacun sauf `raid` dont
    // l'effet est un nombre entier d'attaques.
    perks: {
      loot: { perRank: 1, unlockLevel: 1, maxRank: 10 },
      raid: { perRank: 0.5, unlockLevel: 1, maxRank: 2 },
      xp: { perRank: 0.4, unlockLevel: 1, maxRank: 10 },
      forge: { perRank: 0.5, unlockLevel: 1, maxRank: 10 },
    },
  },
  // Repli aligné sur `DEFAULTS` (back/infra/config/config.service.ts).
  orders: { slots: 3, cooldownMinutes: 240, dailyCap: 4, freeDismissPerDay: 1 },
  equip: {
    goldCostBase: 25,
    goldCostExp: 1.35,
    levelScale: 0.1,
    maxLevel: 12,
    substatMilestone: 3,
    maxSubstats: 4,
    initialSubstatsByRarity: {
      COMMON: 0,
      UNCOMMON: 1,
      RARE: 2,
      EPIC: 3,
      LEGENDARY: 4,
    },
    salvageGold: {
      COMMON: 10,
      UNCOMMON: 30,
      RARE: 80,
      EPIC: 240,
      LEGENDARY: 800,
    },
    substatRanges: {
      hpFlat: { min: 60, max: 180 },
      hpPct: { min: 3, max: 8 },
      atkFlat: { min: 13, max: 38 },
      atkPct: { min: 3, max: 8 },
      defFlat: { min: 5, max: 15 },
      defPct: { min: 3, max: 8 },
      spdFlat: { min: 3, max: 8 },
      critRatePct: { min: 2, max: 5 },
      critDmgPct: { min: 4, max: 10 },
      armorPenPct: { min: 2, max: 6 },
      lifestealPct: { min: 1, max: 2 },
    },
  },
  prestige: { pointsPerRank: 15 },
  alchemy: { costCommon: 5, costUncommon: 6, costRare: 8, costEpic: 6 },
}

export function useEconomyConfig() {
  return useQuery({
    queryKey: ['economy', 'config'],
    queryFn: getEconomyConfig,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
  })
}
