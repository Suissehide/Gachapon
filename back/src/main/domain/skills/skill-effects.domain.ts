import type { SkillEffectType } from '../../../generated/client'
import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'

type SkillEffectRow = {
  effectType: SkillEffectType
  effect: number
  malus?: number | null
}

const NEUTRAL_EFFECTS: UserUpgradeEffects = {
  regenReductionMinutes: 0,
  luckMultiplier: 1.0,
  dustHarvestMultiplier: 1.0,
  tokenVaultBonus: 0,
  freePullChance: 0,
  multiTokenChance: 0,
  goldenBallChance: 0,
  shopDiscount: 0,
  pullXpBonus: 0,
  pityReduction: 0,
  variantLuckMultiplier: 1.0,
  dailyShopSlots: 0,
  wishlistSlots: 0,
  pcVaultBonus: 0,
  pcRegenReductionSeconds: 0,
  sweepCostReduction: 0,
  goldBonus: 0,
  combatXpBonus: 0,
  dropBonus: 0,
  upgradeDustDiscount: 0,
  goldShopDiscount: 0,
  dailyShopLuckMultiplier: 1.0,
  equipUpgradeDiscount: 0,
  salvageBonus: 0,
  tokenOverflowDust: 0,
  energyPackCapBonus: 0,
  wishlistPullChance: 0,
  firstClearBonus: 0,
  milestoneBonus: 0,
  unlockOrders: 0,
  unlockAlchemy: 0,
  unlockWanderer: 0,
  orderSlots: 0,
  orderCooldownReduction: 0,
  orderFreeDismiss: 0,
  wandererDurationBonus: 0,
  farmDustPct: 0,
  farmGoldPct: 0,
  cardLevelGoldDiscount: 0,
  freeBattleChance: 0,
  wakeTokens: 0,
  retreatEnergyPct: 0,
  duplicateEchoChance: 0,
  streakShieldPer28Days: 0,
  orderGoldPct: 0,
  wandererLootPct: 0,
  questRewardPct: 0,
}

export function getSkillEffects(rows: SkillEffectRow[]): UserUpgradeEffects {
  const result = { ...NEUTRAL_EFFECTS }
  for (const row of rows) {
    const malus = row.malus ?? 0
    switch (row.effectType) {
      case 'REGEN':
        result.regenReductionMinutes += row.effect
        break
      case 'TOKEN_VAULT':
        result.tokenVaultBonus += row.effect
        break
      case 'LUCK':
        result.luckMultiplier += row.effect / 100
        break
      case 'DUST_HARVEST':
        result.dustHarvestMultiplier += row.effect / 100
        break
      case 'FREE_PULL_CHANCE':
        result.freePullChance += row.effect
        break
      case 'MULTI_TOKEN_CHANCE':
        result.multiTokenChance += row.effect
        break
      case 'GOLDEN_BALL_CHANCE':
        result.goldenBallChance += row.effect
        break
      case 'SHOP_DISCOUNT':
        result.shopDiscount += row.effect
        break
      case 'PULL_XP_BONUS':
        result.pullXpBonus += row.effect
        break
      case 'PITY_BOOST':
        result.pityReduction += row.effect
        break
      case 'VARIANT_LUCK':
        result.variantLuckMultiplier += row.effect / 100
        break
      case 'DAILY_SHOP_SLOT':
        result.dailyShopSlots += row.effect
        break
      case 'WISHLIST_SLOTS':
        result.wishlistSlots += row.effect
        break
      case 'PC_VAULT':
        result.pcVaultBonus += row.effect
        break
      case 'PC_REGEN':
        result.pcRegenReductionSeconds += row.effect
        break
      case 'SWEEP_COST':
        result.sweepCostReduction += row.effect
        break
      case 'GOLD_BONUS':
        result.goldBonus += row.effect
        break
      case 'COMBAT_XP_BONUS':
        result.combatXpBonus += row.effect
        break
      case 'DROP_BONUS':
        result.dropBonus += row.effect
        break
      case 'UPGRADE_DUST_DISCOUNT':
        result.upgradeDustDiscount += row.effect
        break
      case 'GOLD_SHOP_DISCOUNT':
        result.goldShopDiscount += row.effect
        break
      case 'DAILY_SHOP_LUCK':
        result.dailyShopLuckMultiplier += row.effect / 100
        break
      case 'EQUIP_UPGRADE_DISCOUNT':
        result.equipUpgradeDiscount += row.effect
        break
      case 'SALVAGE_BONUS':
        result.salvageBonus += row.effect
        break
      case 'TOKEN_OVERFLOW_DUST':
        result.tokenOverflowDust += row.effect
        break
      case 'ENERGY_PACK_CAP':
        result.energyPackCapBonus += row.effect
        break
      case 'WISHLIST_PULL_CHANCE':
        result.wishlistPullChance += row.effect
        break
      case 'FIRST_CLEAR_BONUS':
        result.firstClearBonus += row.effect
        break
      case 'MILESTONE_BONUS':
        result.milestoneBonus += row.effect
        break
      case 'UNLOCK_ORDERS':
        result.unlockOrders += row.effect
        break
      case 'UNLOCK_ALCHEMY':
        result.unlockAlchemy += row.effect
        break
      case 'UNLOCK_WANDERER':
        result.unlockWanderer += row.effect
        break
      case 'ORDER_SLOTS':
        result.orderSlots += row.effect
        break
      case 'ORDER_COOLDOWN':
        result.orderCooldownReduction += row.effect
        break
      case 'ORDER_FREE_DISMISS':
        result.orderFreeDismiss += row.effect
        break
      case 'WANDERER_DURATION':
        result.wandererDurationBonus += row.effect
        break
      case 'FARM_DUST_BONUS':
        result.farmDustPct += row.effect
        break
      case 'CARD_LEVEL_GOLD_DISCOUNT':
        result.cardLevelGoldDiscount += row.effect
        break
      case 'TRADE_SALVAGE':
        result.salvageBonus += row.effect
        result.equipUpgradeDiscount -= malus
        break
      case 'TRADE_FORGE':
        result.equipUpgradeDiscount += row.effect
        result.salvageBonus -= malus
        break
      case 'TRADE_PILLAGE':
        result.dropBonus += row.effect
        result.farmGoldPct -= malus
        result.farmDustPct -= malus
        break
      case 'WAKE_TOKENS':
        result.wakeTokens += row.effect
        break
      case 'RETREAT_ENERGY':
        result.retreatEnergyPct += row.effect
        break
      case 'DUPLICATE_ECHO':
        result.duplicateEchoChance += row.effect
        break
      case 'STREAK_SHIELD':
        result.streakShieldPer28Days += row.effect
        break
      case 'ORDER_GOLD_BONUS':
        result.orderGoldPct += row.effect
        break
      case 'WANDERER_LOOT_BONUS':
        result.wandererLootPct += row.effect
        break
      case 'QUEST_REWARD_BONUS':
        result.questRewardPct += row.effect
        break
      case 'TRADE_ENDURANCE':
        result.freeBattleChance += row.effect
        result.farmGoldPct -= malus
        result.farmDustPct -= malus
        break
    }
  }
  return result
}
