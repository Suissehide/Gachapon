export type TokenState = {
  tokens: number
  newLastTokenAt: Date | null
  nextTokenAt: Date | null
  /**
   * Jetons produits par le temps écoulé mais perdus faute de place. Toujours
   * calculé, même quand la compétence Trop-plein n'est pas montée : c'est un
   * FAIT sur l'intervalle, pas un effet. La conversion en poussière est la
   * décision de l'appelant.
   */
  overflow: number
}

export type UserUpgradeEffects = {
  regenReductionMinutes: number
  luckMultiplier: number
  dustHarvestMultiplier: number
  tokenVaultBonus: number
  freePullChance: number
  multiTokenChance: number
  goldenBallChance: number
  shopDiscount: number
  pullXpBonus: number
  pityReduction: number
  variantLuckMultiplier: number
  dailyShopSlots: number
  /** Emplacements de vœu SUPPLÉMENTAIRES (nœud « Collectionneur »). */
  wishlistSlots: number
  pcVaultBonus: number
  pcRegenReductionSeconds: number
  sweepCostReduction: number
  goldBonus: number
  combatXpBonus: number
  dropBonus: number
  upgradeDustDiscount: number
  goldShopDiscount: number
  dailyShopLuckMultiplier: number
  /** Remise (%) sur le coût en or d'amélioration d'équipement, additive au bonus d'équipe `forge`. */
  equipUpgradeDiscount: number
  /** Bonus (%) d'or au recyclage d'équipement. */
  salvageBonus: number
  /**
   * Poussière rendue PAR JETON perdu au plafond de stockage. Zéro = le
   * débordement est jeté en silence, comportement historique.
   */
  tokenOverflowDust: number
  /** Achats de packs d'énergie supplémentaires par jour, au-delà de `shop.energyDailyCap`. */
  energyPackCapBonus: number
  /** « Vœu exaucé » : % de chance de réorienter un tirage vers un vœu de MÊME rareté. */
  wishlistPullChance: number
  /** « Déjà-vu » : bonus (%) d'or et d'XP sur le butin de PREMIER passage (campagne, tour). */
  firstClearBonus: number
  /** « Héritage » : bonus (%) de jetons et de poussière des paliers de niveau. */
  milestoneBonus: number
  /** Déblocage (0/1) des commandes. */
  unlockOrders: number
  /** Déblocage (0/1) de l'alchimie. */
  unlockAlchemy: number
  /** Déblocage (0/1) du monstre errant. */
  unlockWanderer: number
  /** Emplacements de commande SUPPLÉMENTAIRES. */
  orderSlots: number
  /** Minutes retirées au délai entre deux commandes. */
  orderCooldownReduction: number
  /** Renvois de commande gratuits par jour. */
  orderFreeDismiss: number
  /** Minutes ajoutées à la durée du monstre errant. */
  wandererDurationBonus: number
  /** Bonus (%) de poussière au farm ; négatif = malus de compromis. */
  farmDustPct: number
  /** Bonus (%) d'or au farm ; ne reçoit que des malus de compromis. */
  farmGoldPct: number
  /** Remise (%) sur le coût en or d'amélioration d'une carte. */
  cardLevelGoldDiscount: number
  /** « Routine » : % de chance qu'un combat ne coûte pas d'énergie. */
  freeBattleChance: number
  /** « Réveil » : jetons versés à la première connexion du jour. */
  wakeTokens: number
  /** « Retraite » : % de l'énergie du combat rendu après une défaite. */
  retreatEnergyPct: number
  /** « Écho » : % de chance qu'un doublon tiré donne une copie de plus. */
  duplicateEchoChance: number
  /** « Constance » : jours manqués pardonnés à la série sur 28 jours. */
  streakShieldPer28Days: number
  /** « Pourboire » : % d'or en plus sur les commandes. */
  orderGoldPct: number
  /** « Prime » : % en plus sur le lot du monstre errant (hors carte). */
  wandererLootPct: number
  /** « Assidu » : % d'or, poussière et jetons en plus sur les quêtes hebdo. */
  questRewardPct: number
}
