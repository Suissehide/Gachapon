import i18n, { currentLocale } from '../i18n/index.ts'
import { formatNumber } from '../libs/utils.ts'

// Résolu une fois au chargement du module — sûr ici parce que
// `useLocale().switchTo` fait toujours un rechargement dur de la page (voir
// `i18n/useLocale.ts`).
export const EFFECT_DESCRIPTIONS: Record<string, string> = {
  REGEN: i18n.t('skills:effectDescriptions.REGEN'),
  LUCK: i18n.t('skills:effectDescriptions.LUCK'),
  DUST_HARVEST: i18n.t('skills:effectDescriptions.DUST_HARVEST'),
  TOKEN_VAULT: i18n.t('skills:effectDescriptions.TOKEN_VAULT'),
  FREE_PULL_CHANCE: i18n.t('skills:effectDescriptions.FREE_PULL_CHANCE'),
  MULTI_TOKEN_CHANCE: i18n.t('skills:effectDescriptions.MULTI_TOKEN_CHANCE'),
  GOLDEN_BALL_CHANCE: i18n.t('skills:effectDescriptions.GOLDEN_BALL_CHANCE'),
  SHOP_DISCOUNT: i18n.t('skills:effectDescriptions.SHOP_DISCOUNT'),
  PULL_XP_BONUS: i18n.t('skills:effectDescriptions.PULL_XP_BONUS'),
  PITY_BOOST: i18n.t('skills:effectDescriptions.PITY_BOOST'),
  VARIANT_LUCK: i18n.t('skills:effectDescriptions.VARIANT_LUCK'),
  DAILY_SHOP_SLOT: i18n.t('skills:effectDescriptions.DAILY_SHOP_SLOT'),
  WISHLIST_SLOTS: i18n.t('skills:effectDescriptions.WISHLIST_SLOTS'),
  PC_VAULT: i18n.t('skills:effectDescriptions.PC_VAULT'),
  PC_REGEN: i18n.t('skills:effectDescriptions.PC_REGEN'),
  SWEEP_COST: i18n.t('skills:effectDescriptions.SWEEP_COST'),
  GOLD_BONUS: i18n.t('skills:effectDescriptions.GOLD_BONUS'),
  COMBAT_XP_BONUS: i18n.t('skills:effectDescriptions.COMBAT_XP_BONUS'),
  DROP_BONUS: i18n.t('skills:effectDescriptions.DROP_BONUS'),
  UPGRADE_DUST_DISCOUNT: i18n.t(
    'skills:effectDescriptions.UPGRADE_DUST_DISCOUNT',
  ),
  GOLD_SHOP_DISCOUNT: i18n.t('skills:effectDescriptions.GOLD_SHOP_DISCOUNT'),
  DAILY_SHOP_LUCK: i18n.t('skills:effectDescriptions.DAILY_SHOP_LUCK'),
  EQUIP_UPGRADE_DISCOUNT: i18n.t(
    'skills:effectDescriptions.EQUIP_UPGRADE_DISCOUNT',
  ),
  SALVAGE_BONUS: i18n.t('skills:effectDescriptions.SALVAGE_BONUS'),
  TOKEN_OVERFLOW_DUST: i18n.t('skills:effectDescriptions.TOKEN_OVERFLOW_DUST'),
  ENERGY_PACK_CAP: i18n.t('skills:effectDescriptions.ENERGY_PACK_CAP'),
  WISHLIST_PULL_CHANCE: i18n.t(
    'skills:effectDescriptions.WISHLIST_PULL_CHANCE',
  ),
  FIRST_CLEAR_BONUS: i18n.t('skills:effectDescriptions.FIRST_CLEAR_BONUS'),
  MILESTONE_BONUS: i18n.t('skills:effectDescriptions.MILESTONE_BONUS'),
  UNLOCK_ORDERS: i18n.t('skills:effectDescriptions.UNLOCK_ORDERS'),
  UNLOCK_ALCHEMY: i18n.t('skills:effectDescriptions.UNLOCK_ALCHEMY'),
  UNLOCK_WANDERER: i18n.t('skills:effectDescriptions.UNLOCK_WANDERER'),
  ORDER_SLOTS: i18n.t('skills:effectDescriptions.ORDER_SLOTS'),
  ORDER_COOLDOWN: i18n.t('skills:effectDescriptions.ORDER_COOLDOWN'),
  ORDER_FREE_DISMISS: i18n.t('skills:effectDescriptions.ORDER_FREE_DISMISS'),
  WANDERER_DURATION: i18n.t('skills:effectDescriptions.WANDERER_DURATION'),
  FARM_DUST_BONUS: i18n.t('skills:effectDescriptions.FARM_DUST_BONUS'),
  CARD_LEVEL_GOLD_DISCOUNT: i18n.t(
    'skills:effectDescriptions.CARD_LEVEL_GOLD_DISCOUNT',
  ),
  TRADE_SALVAGE: i18n.t('skills:effectDescriptions.TRADE_SALVAGE'),
  TRADE_FORGE: i18n.t('skills:effectDescriptions.TRADE_FORGE'),
  TRADE_PILLAGE: i18n.t('skills:effectDescriptions.TRADE_PILLAGE'),
  TRADE_ENDURANCE: i18n.t('skills:effectDescriptions.TRADE_ENDURANCE'),
  WAKE_TOKENS: i18n.t('skills:effectDescriptions.WAKE_TOKENS'),
  RETREAT_ENERGY: i18n.t('skills:effectDescriptions.RETREAT_ENERGY'),
  DUPLICATE_ECHO: i18n.t('skills:effectDescriptions.DUPLICATE_ECHO'),
  STREAK_SHIELD: i18n.t('skills:effectDescriptions.STREAK_SHIELD'),
  ORDER_GOLD_BONUS: i18n.t('skills:effectDescriptions.ORDER_GOLD_BONUS'),
  WANDERER_LOOT_BONUS: i18n.t('skills:effectDescriptions.WANDERER_LOOT_BONUS'),
  QUEST_REWARD_BONUS: i18n.t('skills:effectDescriptions.QUEST_REWARD_BONUS'),
}

export const EFFECT_TYPES = Object.keys(EFFECT_DESCRIPTIONS)

export const EFFECT_OPTIONS = EFFECT_TYPES.map((t) => ({ value: t, label: t }))

// Les clés `_one`/`_other` (voir skills.json) reproduisent EXACTEMENT le
// seuil `v > 1` du code d'origine : au singulier pour v <= 1 (donc aussi
// pour v = 0), pluriel au-delà — i18next choisit `_one` pour v = 0 ou 1 en
// français (catégorie CLDR "one" = i ∈ {0,1}) et seulement pour v = 1 en
// anglais, ce qui correspond à ce comportement dans les deux langues.
//
// Les quatre clés plurielles de ce bloc (TOKEN_VAULT, PITY_BOOST,
// WISHLIST_SLOTS, ENERGY_PACK_CAP) passent DEUX options pour une seule
// valeur, et c'est voulu : `count` choisit la forme grammaticale
// (`_one`/`_other`), `value` alimente le `{{value}}` du texte. `count` seul
// affichait « +{{value}} jetons » à l'écran — i18next n'interpole jamais
// `{{value}}` depuis `count`. Garde-fou : `check-i18n-keys.mjs` compare
// désormais les `{{var}}` de la valeur traduite aux clés de l'objet
// d'options du site d'appel.
export const EFFECT_FORMATTERS: Record<string, (v: number) => string> = {
  REGEN: (v) => i18n.t('skills:formatters.REGEN', { value: v }),
  LUCK: (v) =>
    i18n.t('skills:formatters.LUCK', {
      value: formatNumber(1 + v / 100, currentLocale(), {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }),
    }),
  DUST_HARVEST: (v) => i18n.t('skills:formatters.DUST_HARVEST', { value: v }),
  TOKEN_VAULT: (v) =>
    i18n.t('skills:formatters.TOKEN_VAULT', { count: v, value: v }),
  FREE_PULL_CHANCE: (v) =>
    i18n.t('skills:formatters.FREE_PULL_CHANCE', { value: v }),
  MULTI_TOKEN_CHANCE: (v) =>
    i18n.t('skills:formatters.MULTI_TOKEN_CHANCE', { value: v }),
  GOLDEN_BALL_CHANCE: (v) =>
    i18n.t('skills:formatters.GOLDEN_BALL_CHANCE', { value: v }),
  SHOP_DISCOUNT: (v) => i18n.t('skills:formatters.SHOP_DISCOUNT', { value: v }),
  PULL_XP_BONUS: (v) => i18n.t('skills:formatters.PULL_XP_BONUS', { value: v }),
  PITY_BOOST: (v) =>
    i18n.t('skills:formatters.PITY_BOOST', { count: v, value: v }),
  VARIANT_LUCK: (v) => i18n.t('skills:formatters.VARIANT_LUCK', { value: v }),
  DAILY_SHOP_SLOT: (v) =>
    i18n.t('skills:formatters.DAILY_SHOP_SLOT', { value: v }),
  WISHLIST_SLOTS: (v) =>
    i18n.t('skills:formatters.WISHLIST_SLOTS', { count: v, value: v }),
  PC_VAULT: (v) => i18n.t('skills:formatters.PC_VAULT', { value: v }),
  PC_REGEN: (v) => i18n.t('skills:formatters.PC_REGEN', { value: v }),
  SWEEP_COST: (v) => i18n.t('skills:formatters.SWEEP_COST', { value: v }),
  GOLD_BONUS: (v) => i18n.t('skills:formatters.GOLD_BONUS', { value: v }),
  COMBAT_XP_BONUS: (v) =>
    i18n.t('skills:formatters.COMBAT_XP_BONUS', { value: v }),
  DROP_BONUS: (v) => i18n.t('skills:formatters.DROP_BONUS', { value: v }),
  UPGRADE_DUST_DISCOUNT: (v) =>
    i18n.t('skills:formatters.UPGRADE_DUST_DISCOUNT', { value: v }),
  GOLD_SHOP_DISCOUNT: (v) =>
    i18n.t('skills:formatters.GOLD_SHOP_DISCOUNT', { value: v }),
  DAILY_SHOP_LUCK: (v) =>
    i18n.t('skills:formatters.DAILY_SHOP_LUCK', { value: v }),
  EQUIP_UPGRADE_DISCOUNT: (v) =>
    i18n.t('skills:formatters.EQUIP_UPGRADE_DISCOUNT', { value: v }),
  SALVAGE_BONUS: (v) => i18n.t('skills:formatters.SALVAGE_BONUS', { value: v }),
  TOKEN_OVERFLOW_DUST: (v) =>
    i18n.t('skills:formatters.TOKEN_OVERFLOW_DUST', { value: v }),
  ENERGY_PACK_CAP: (v) =>
    i18n.t('skills:formatters.ENERGY_PACK_CAP', { count: v, value: v }),
  WISHLIST_PULL_CHANCE: (v) =>
    i18n.t('skills:formatters.WISHLIST_PULL_CHANCE', { value: v }),
  FIRST_CLEAR_BONUS: (v) =>
    i18n.t('skills:formatters.FIRST_CLEAR_BONUS', { value: v }),
  MILESTONE_BONUS: (v) =>
    i18n.t('skills:formatters.MILESTONE_BONUS', { value: v }),
  UNLOCK_ORDERS: () => i18n.t('skills:formatters.UNLOCK_ORDERS'),
  UNLOCK_ALCHEMY: () => i18n.t('skills:formatters.UNLOCK_ALCHEMY'),
  UNLOCK_WANDERER: () => i18n.t('skills:formatters.UNLOCK_WANDERER'),
  ORDER_SLOTS: (v) =>
    i18n.t('skills:formatters.ORDER_SLOTS', { count: v, value: v }),
  ORDER_COOLDOWN: (v) =>
    i18n.t('skills:formatters.ORDER_COOLDOWN', { value: v }),
  ORDER_FREE_DISMISS: (v) =>
    i18n.t('skills:formatters.ORDER_FREE_DISMISS', { value: v }),
  WANDERER_DURATION: (v) =>
    i18n.t('skills:formatters.WANDERER_DURATION', { value: v }),
  FARM_DUST_BONUS: (v) =>
    i18n.t('skills:formatters.FARM_DUST_BONUS', { value: v }),
  CARD_LEVEL_GOLD_DISCOUNT: (v) =>
    i18n.t('skills:formatters.CARD_LEVEL_GOLD_DISCOUNT', { value: v }),
  TRADE_SALVAGE: (v) => i18n.t('skills:formatters.TRADE_SALVAGE', { value: v }),
  TRADE_FORGE: (v) => i18n.t('skills:formatters.TRADE_FORGE', { value: v }),
  TRADE_PILLAGE: (v) => i18n.t('skills:formatters.TRADE_PILLAGE', { value: v }),
  TRADE_ENDURANCE: (v) =>
    i18n.t('skills:formatters.TRADE_ENDURANCE', { value: v }),
  WAKE_TOKENS: (v) =>
    i18n.t('skills:formatters.WAKE_TOKENS', { count: v, value: v }),
  RETREAT_ENERGY: (v) =>
    i18n.t('skills:formatters.RETREAT_ENERGY', { value: v }),
  DUPLICATE_ECHO: (v) =>
    i18n.t('skills:formatters.DUPLICATE_ECHO', { value: v }),
  STREAK_SHIELD: (v) => i18n.t('skills:formatters.STREAK_SHIELD', { value: v }),
  ORDER_GOLD_BONUS: (v) =>
    i18n.t('skills:formatters.ORDER_GOLD_BONUS', { value: v }),
  WANDERER_LOOT_BONUS: (v) =>
    i18n.t('skills:formatters.WANDERER_LOOT_BONUS', { value: v }),
  QUEST_REWARD_BONUS: (v) =>
    i18n.t('skills:formatters.QUEST_REWARD_BONUS', { value: v }),
}

export function formatEffect(effectType: string, value: number): string {
  const fmt = EFFECT_FORMATTERS[effectType]
  return fmt ? fmt(value) : String(value)
}

const MALUS_TYPES = [
  'TRADE_SALVAGE',
  'TRADE_FORGE',
  'TRADE_PILLAGE',
  'TRADE_ENDURANCE',
]

/** Coût du niveau `level` ; un niveau absent coûte 1, comme côté back. */
export function levelCost(
  node: { levels: { level: number; cost: number }[] },
  level: number,
): number {
  return node.levels.find((l) => l.level === level)?.cost ?? 1
}

/** Partie malus d'un niveau de compromis ; vide pour un effet sans malus. */
export function formatMalus(type: string, v: number): string {
  if (!MALUS_TYPES.includes(type)) {
    return ''
  }
  return i18n.t(`skills:malus.${type}`, { value: v })
}

export const BRANCH_PALETTE = [
  '#6c47ff',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#3b82f6',
  '#ec4899',
  '#14b8a6',
  '#a855f7',
]
