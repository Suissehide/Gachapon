/**
 * Source unique des quêtes du jeu.
 *
 * Consommée par deux chemins :
 *  - `prisma/seed/quests.ts` — création sur base fraîche (dev, e2e) ;
 *  - `QuestsDomain.bootstrap()` — ajout create-only au démarrage, seul moyen
 *    de faire arriver une nouvelle quête sur une base vivante (le seed est
 *    destructif : il `deleteMany` toutes les tables avant d'écrire).
 *
 * Ajouter une quête = ajouter une entrée ici, rien d'autre. Le `criterion` est
 * typé `QuestCriterion`, si bien qu'une faute de frappe sur un `event` casse la
 * compilation au lieu de produire une quête qui ne progresse jamais.
 */

import type { QuestCriterion } from './quest-matching'

export interface QuestDefinition {
  key: string
  nameFr: string
  nameEn: string
  descriptionFr: string
  descriptionEn: string
  criterion: QuestCriterion
  period: 'ONESHOT' | 'WEEKLY'
  rewardTokens: number
  rewardDust: number
  rewardXp?: number
}

/**
 * Récompense d'une quête hebdomadaire — identique pour toutes. Le tirage étant
 * aléatoire, deux quêtes hebdo de valeurs différentes rendraient les semaines
 * inégales entre joueurs sans qu'aucun n'y puisse rien.
 */
const WEEKLY_REWARD = {
  rewardTokens: 5,
  rewardDust: 80,
  rewardXp: 150,
} as const

export const QUEST_DEFINITIONS: QuestDefinition[] = [
  // -------------------------------------------------------------------------
  // One-shot — chaîne d'onboarding : enseigne une boucle de jeu à la fois.
  // Les jalons de progression (X tirages, posséder une rareté) sont couverts
  // par les succès (achievements) ; les quêtes ne les doublonnent plus.
  //
  // Jetons : 1 jeton = 1 tirage (gacha.pullTokenCost), et la régénération
  // naturelle plafonne à 10 en stock. La chaîne complète vaut 46 jetons, soit
  // ~4 stocks pleins étalés sur les premières heures — assez pour que le
  // débutant ouvre sa collection sans attendre l'horloge, sans pour autant
  // dépasser d'un cran la cadence quotidienne visée.
  // -------------------------------------------------------------------------
  {
    key: 'first_pull',
    nameFr: 'Premier Tirage',
    nameEn: 'First Pull',
    descriptionFr: 'Effectue ton premier tirage au Gachapon.',
    descriptionEn: 'Complete your first pull at the Gachapon.',
    criterion: { event: 'PULL_COMPLETED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 3,
    rewardDust: 0,
  },
  {
    key: 'first_battle',
    nameFr: 'Baptême du Feu',
    nameEn: 'Baptism by Fire',
    descriptionFr: 'Remporte ton premier combat en campagne.',
    descriptionEn: 'Win your first campaign battle.',
    criterion: { event: 'STAGE_CLEARED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 5,
    rewardDust: 25,
  },
  {
    key: 'first_card_level',
    nameFr: 'Première Évolution',
    nameEn: 'First Evolution',
    descriptionFr: "Monte le niveau d'une carte pour la première fois.",
    descriptionEn: 'Level up a card for the first time.',
    criterion: { event: 'CARD_LEVELED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 5,
    rewardDust: 25,
  },
  {
    key: 'first_recycle',
    nameFr: 'Premier Recyclage',
    nameEn: 'First Recycling',
    descriptionFr: 'Recycle ta première carte en poussière.',
    descriptionEn: 'Recycle your first card into dust.',
    criterion: { event: 'CARD_RECYCLED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 3,
    rewardDust: 25,
  },
  {
    key: 'first_gold_spent',
    nameFr: 'Premier Achat',
    nameEn: 'First Purchase',
    descriptionFr: "Dépense de l'or pour la première fois.",
    descriptionEn: 'Spend gold for the first time.',
    criterion: { event: 'GOLD_SPENT', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 3,
    rewardDust: 15,
  },
  {
    key: 'collect_10_unique',
    nameFr: 'Collectionneur Débutant',
    nameEn: 'Budding Collector',
    descriptionFr: 'Possède 10 cartes uniques dans ta collection.',
    descriptionEn: 'Own 10 unique cards in your collection.',
    criterion: {
      event: 'PULL_COMPLETED',
      target: 10,
      filter: { uniqueOnly: true },
    },
    period: 'ONESHOT',
    rewardTokens: 8,
    rewardDust: 100,
  },
  {
    key: 'join_team',
    nameFr: 'Force du Groupe',
    nameEn: 'Strength in Numbers',
    descriptionFr: 'Rejoins ou crée une équipe.',
    descriptionEn: 'Join or create a team.',
    criterion: { event: 'TEAM_JOINED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 4,
    rewardDust: 25,
  },
  // Découverte de l'équipement — trois gestes, dans l'ordre où le joueur les
  // rencontre : il ramasse une pièce, il l'améliore, puis il apprend que le
  // surplus se recycle. Aucun filtre : un débutant ne choisit ni la rareté ni
  // le slot de son premier drop.
  {
    key: 'first_equipment',
    nameFr: 'Premier Butin',
    nameEn: 'First Loot',
    descriptionFr: 'Obtiens ta première pièce d’équipement en combat.',
    descriptionEn: 'Get your first piece of equipment in battle.',
    criterion: { event: 'EQUIPMENT_OBTAINED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 3,
    rewardDust: 25,
  },
  {
    key: 'first_equip_upgrade',
    nameFr: 'Premier Affûtage',
    nameEn: 'First Upgrade',
    descriptionFr: 'Améliore une pièce d’équipement pour la première fois.',
    descriptionEn: 'Upgrade a piece of equipment for the first time.',
    criterion: { event: 'EQUIPMENT_UPGRADED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 4,
    rewardDust: 25,
  },
  {
    key: 'first_equip_salvage',
    nameFr: 'Première Ferraille',
    nameEn: 'First Scrap',
    descriptionFr: 'Recycle ta première pièce d’équipement contre de l’or.',
    descriptionEn: 'Salvage your first piece of equipment for gold.',
    criterion: { event: 'EQUIPMENT_SALVAGED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 3,
    rewardDust: 25,
  },
  // Arbre de compétences : un premier point, puis l'ouverture d'une
  // fonctionnalité, puis sa pratique. Les trois dernières n'apparaissent
  // qu'une fois leur fonctionnalité débloquée (quest-eligibility.ts).
  {
    key: 'first_skill_point',
    nameFr: 'Premier Talent',
    nameEn: 'First Talent',
    descriptionFr: 'Dépense un point dans l’arbre de compétences.',
    descriptionEn: 'Spend a point in the skill tree.',
    criterion: { event: 'SKILL_INVESTED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 1,
    rewardDust: 25,
  },
  {
    key: 'first_unlock',
    nameFr: 'Porte Ouverte',
    nameEn: 'Open Door',
    descriptionFr: 'Débloque une fonctionnalité dans l’arbre de compétences.',
    descriptionEn: 'Unlock a feature in the skill tree.',
    criterion: { event: 'FEATURE_UNLOCKED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 1,
    rewardDust: 50,
  },
  {
    key: 'first_order',
    nameFr: 'Première Livraison',
    nameEn: 'First Delivery',
    descriptionFr: 'Livre ta première commande client.',
    descriptionEn: 'Deliver your first customer order.',
    criterion: { event: 'ORDER_DELIVERED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 1,
    rewardDust: 25,
  },
  {
    key: 'first_alchemy',
    nameFr: 'Première Transmutation',
    nameEn: 'First Transmutation',
    descriptionFr: 'Réalise ta première transmutation d’alchimie.',
    descriptionEn: 'Perform your first alchemy transmutation.',
    criterion: { event: 'ALCHEMY_TRANSMUTED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 1,
    rewardDust: 25,
  },
  {
    key: 'first_wanderer',
    nameFr: 'Chasseur de Monstres',
    nameEn: 'Monster Hunter',
    descriptionFr: 'Bats le monstre errant pour la première fois.',
    descriptionEn: 'Defeat the wandering monster for the first time.',
    criterion: { event: 'WANDERER_DEFEATED', target: 1 },
    period: 'ONESHOT',
    rewardTokens: 1,
    rewardDust: 50,
  },

  // -------------------------------------------------------------------------
  // Hebdomadaires — 3 tirées au sort chaque semaine parmi ce pool
  // (pickWeeklyQuests, déterministe sur le lundi UTC). La taille du pool est
  // le seul levier de variété : 13 quêtes = 286 combinaisons hebdo.
  // -------------------------------------------------------------------------
  {
    key: 'weekly_pulls_30',
    nameFr: 'Semaine Explosive',
    nameEn: 'Explosive Week',
    descriptionFr: 'Effectue 30 tirages cette semaine.',
    descriptionEn: 'Complete 30 pulls this week.',
    criterion: { event: 'PULL_COMPLETED', target: 30 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // Pas de filtre `uniqueOnly` : une collection complète rendrait la quête
  // infaisable et coûterait le bonus « semaine parfaite ». La clé historique
  // est gardée pour ne pas changer la taille du pool, donc le tirage.
  // ~16 % de PEU COMMUNE par tirage : 8 cartes ≈ 50 tirages, entre les 30 de
  // « Semaine Explosive » et les ~65 des 3 RARE d'« Éclat Hebdomadaire ».
  {
    key: 'weekly_uniques_5',
    nameFr: 'Belles Trouvailles',
    nameEn: 'Nice Finds',
    descriptionFr: 'Obtiens 8 cartes PEU COMMUNES cette semaine.',
    descriptionEn: 'Get 8 UNCOMMON cards this week.',
    criterion: {
      event: 'PULL_COMPLETED',
      target: 8,
      filter: { rarity: 'UNCOMMON' },
    },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_rares_3',
    nameFr: 'Éclat Hebdomadaire',
    nameEn: 'Weekly Sparkle',
    descriptionFr: 'Obtiens 3 cartes RARE cette semaine.',
    descriptionEn: 'Get 3 RARE cards this week.',
    criterion: {
      event: 'PULL_COMPLETED',
      target: 3,
      filter: { rarity: 'RARE' },
    },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_battles_15',
    nameFr: 'Combattant Acharné',
    nameEn: 'Relentless Fighter',
    descriptionFr: 'Remporte 15 combats cette semaine.',
    descriptionEn: 'Win 15 battles this week.',
    criterion: { event: 'STAGE_CLEARED', target: 15 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_recycle_15',
    nameFr: 'Alchimiste',
    nameEn: 'Alchemist',
    descriptionFr: 'Recycle 15 exemplaires de cartes cette semaine.',
    descriptionEn: 'Recycle 15 card copies this week.',
    criterion: { event: 'CARD_RECYCLED', target: 15 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_card_levels_8',
    nameFr: "Maître d'Évolution",
    nameEn: 'Master of Evolution',
    descriptionFr: 'Monte le niveau de 8 cartes cette semaine.',
    descriptionEn: 'Level up 8 cards this week.',
    criterion: { event: 'CARD_LEVELED', target: 8 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_gold_spent_4000',
    nameFr: 'Dépensier',
    nameEn: 'Big Spender',
    descriptionFr: 'Dépense 4 000 or cette semaine.',
    descriptionEn: 'Spend 4,000 gold this week.',
    criterion: { event: 'GOLD_SPENT', target: 4000 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // Équipement — calibrées sur les volumes réels : la tour droppe une pièce à
  // chaque victoire en ferme (equipmentDropChance: 1) et la ferme campagne
  // entre 15 % et 20 %. 12 pièces se tiennent donc au même niveau d'effort que
  // les 15 combats de « Combattant Acharné ».
  {
    key: 'weekly_equip_drops_12',
    nameFr: 'Chasseur de Trésors',
    nameEn: 'Treasure Hunter',
    descriptionFr: 'Obtiens 12 pièces d’équipement cette semaine.',
    descriptionEn: 'Get 12 pieces of equipment this week.',
    criterion: { event: 'EQUIPMENT_OBTAINED', target: 12 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // RARE et non EPIC : le poids EPIC est nul aux étages 1-3 de la tour et
  // plafonne à 11 % à l'étage 7, une quête EPIC serait infaisable pour un
  // débutant et lui coûterait son bonus « semaine parfaite ». À ~25 % de RARE
  // sur 12 drops, la cible de 3 est atteignable sans farm supplémentaire.
  {
    key: 'weekly_equip_rare_3',
    nameFr: 'Butin de Qualité',
    nameEn: 'Quality Loot',
    descriptionFr: 'Obtiens 3 pièces d’équipement RARE cette semaine.',
    descriptionEn: 'Get 3 RARE pieces of equipment this week.',
    criterion: {
      event: 'EQUIPMENT_OBTAINED',
      target: 3,
      filter: { rarity: 'RARE' },
    },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // 12 niveaux ≈ 1 500 or répartis sur des pièces fraîches (les niveaux 1-5
  // d'une RARE coûtent ~425 or au total), soit le même ordre de grandeur que
  // les 4 000 or de « Dépensier ».
  {
    key: 'weekly_equip_levels_12',
    nameFr: 'Forgeron',
    nameEn: 'Blacksmith',
    descriptionFr: 'Gagne 12 niveaux d’équipement cette semaine.',
    descriptionEn: 'Gain 12 equipment levels this week.',
    criterion: { event: 'EQUIPMENT_UPGRADED', target: 12 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_equip_salvage_15',
    nameFr: 'Ferrailleur',
    nameEn: 'Scrapper',
    descriptionFr: 'Recycle 15 pièces d’équipement cette semaine.',
    descriptionEn: 'Salvage 15 pieces of equipment this week.',
    criterion: { event: 'EQUIPMENT_SALVAGED', target: 15 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // Boucle quotidienne : 4 commandes livrables par jour (orders.dailyCap), 10
  // se font en trois jours de jeu sur sept.
  {
    key: 'weekly_orders_10',
    nameFr: 'Livreur',
    nameEn: 'Courier',
    descriptionFr: 'Livre 10 commandes cette semaine.',
    descriptionEn: 'Deliver 10 orders this week.',
    criterion: { event: 'ORDER_DELIVERED', target: 10 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  // 5 transmutations communes = 25 doubles (alchemy.costCommon), soit à peu
  // près ce que rendent les 30 tirages de « Semaine Explosive ».
  {
    key: 'weekly_alchemy_5',
    nameFr: 'Apprenti Alchimiste',
    nameEn: 'Apprentice Alchemist',
    descriptionFr: 'Réalise 5 transmutations d’alchimie cette semaine.',
    descriptionEn: 'Perform 5 alchemy transmutations this week.',
    criterion: { event: 'ALCHEMY_TRANSMUTED', target: 5 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
  {
    key: 'weekly_wanderer_3',
    nameFr: 'Traqueur',
    nameEn: 'Tracker',
    descriptionFr: 'Bats 3 monstres errants cette semaine.',
    descriptionEn: 'Defeat 3 wandering monsters this week.',
    criterion: { event: 'WANDERER_DEFEATED', target: 3 },
    period: 'WEEKLY',
    ...WEEKLY_REWARD,
  },
]
