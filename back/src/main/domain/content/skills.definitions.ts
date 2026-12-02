/**
 * Textes de l’arbre de compétences — 4 branches et 47 nœuds.
 *
 * Vit sous `src/main/` et non dans `prisma/seed/` parce que du code de
 * PRODUCTION le consomme : le backfill de traductions au démarrage doit lire
 * ces libellés, et `npm run build` ne transpile que `src/main/`.
 *
 * Seuls les TEXTES sont ici : la topologie de l'arbre (positions, paliers,
 * effets, arêtes) reste dans `prisma/seed/skills.ts`, parce qu'elle se
 * construit par créations successives dont les identifiants servent aux
 * arêtes — elle n'a pas de forme tabulaire à partager.
 *
 * Les clés sont les noms des variables du seed : `SkillBranch` et
 * `SkillNode` n'ont pas de colonne `key` en base, et c'est `nameFr` qui sert
 * de clé de rapprochement au backfill.
 */

export interface SkillTextDefinition {
  nameFr: string
  nameEn: string
  descriptionFr: string
  descriptionEn: string
}

export const SKILL_BRANCH_TEXT = {
  flux: {
    nameFr: 'Flux',
    nameEn: 'Flux',
    descriptionFr: 'Tickets & Énergie',
    descriptionEn: 'Tokens & Energy',
  },
  fortune: {
    nameFr: 'Fortune',
    nameEn: 'Fortune',
    descriptionFr: 'Gacha & Chance',
    descriptionEn: 'Gacha & Luck',
  },
  collection: {
    nameFr: 'Collection',
    nameEn: 'Collection',
    descriptionFr: 'Dust & Boutique',
    descriptionEn: 'Dust & Shop',
  },
  combat: {
    nameFr: 'Combat',
    nameEn: 'Combat',
    descriptionFr: 'Énergie & Butin',
    descriptionEn: 'Energy & Loot',
  },
} as const satisfies Record<string, SkillTextDefinition>

export const SKILL_NODE_TEXT = {
  regen: {
    nameFr: 'Régénération',
    nameEn: 'Regeneration',
    descriptionFr: 'Réduit le délai de régénération des jetons',
    descriptionEn: 'Reduces token regeneration time',
  },
  stockage: {
    nameFr: 'Stockage',
    nameEn: 'Storage',
    descriptionFr: 'Augmente le stockage max de jetons',
    descriptionEn: 'Increases max token storage',
  },
  multiToken: {
    nameFr: 'Multi-jetons',
    nameEn: 'Multi-Token',
    descriptionFr: 'Chance de recevoir plusieurs jetons à la fois',
    descriptionEn: 'Chance to receive several tokens at once',
  },
  tirageGratuitFlux: {
    nameFr: 'Tirage gratuit',
    nameEn: 'Free Pull',
    descriptionFr: 'Chance de tirer sans consommer de jeton',
    descriptionEn: 'Chance to pull without spending a token',
  },
  reveil: {
    nameFr: 'Réveil',
    nameEn: 'Wake-up',
    descriptionFr: 'Jetons offerts à la première connexion du jour',
    descriptionEn: 'Free tokens on your first login of the day',
  },
  ferveur: {
    nameFr: 'Ferveur',
    nameEn: 'Fervor',
    descriptionFr: "Bonus d'XP par tirage",
    descriptionEn: 'XP bonus per pull',
  },
  heritage: {
    nameFr: 'Héritage',
    nameEn: 'Legacy',
    descriptionFr: 'Plus de jetons et de poussière aux paliers de niveau',
    descriptionEn: 'More tokens and dust from level milestones',
  },
  luck: {
    nameFr: 'Chance',
    nameEn: 'Luck',
    descriptionFr:
      "Multiplie les chances de tirer une carte Rare ou mieux (jusqu'à ×1,12)",
    descriptionEn:
      'Multiplies the odds of pulling a Rare card or better (up to ×1.12)',
  },
  bouleDor: {
    nameFr: "Boule d'or",
    nameEn: 'Golden Ball',
    descriptionFr: "Chance d'obtenir une boule en or",
    descriptionEn: 'Chance to get a golden ball',
  },
  voeuExauce: {
    nameFr: 'Vœu exaucé',
    nameEn: 'Wish Granted',
    descriptionFr:
      "Chance qu'un tirage donne une carte souhaitée de même rareté",
    descriptionEn: 'Chance for a pull to give a wished card of the same rarity',
  },
  opulence: {
    nameFr: 'Opulence',
    nameEn: 'Opulence',
    descriptionFr:
      "Relève la limite journalière d'achat de packs d'énergie (3 → 6)",
    descriptionEn: 'Raises the daily energy pack purchase limit (3 → 6)',
  },
  destin: {
    nameFr: 'Destin',
    nameEn: 'Fate',
    descriptionFr: 'Abaisse le seuil de pitié',
    descriptionEn: 'Lowers the pity threshold',
  },
  prisme: {
    nameFr: 'Prisme',
    nameEn: 'Prism',
    descriptionFr: 'Augmente les chances de variantes Brillante/Holo',
    descriptionEn: 'Increases the odds of Brilliant/Holo variants',
  },
  echo: {
    nameFr: 'Écho',
    nameEn: 'Echo',
    descriptionFr: "Chance qu'un doublon tiré donne une copie de plus",
    descriptionEn: 'Chance for a pulled duplicate to give an extra copy',
  },
  recyclage: {
    nameFr: 'Recyclage',
    nameEn: 'Recycling',
    descriptionFr: 'Plus de poussière lors du recyclage de doublons',
    descriptionEn: 'More dust when recycling duplicates',
  },
  reduction: {
    nameFr: 'Réduction',
    nameEn: 'Discount',
    descriptionFr: 'Réduit les prix en poussière de la boutique',
    descriptionEn: 'Reduces dust prices in the shop',
  },
  artisan: {
    nameFr: 'Artisan',
    nameEn: 'Artisan',
    descriptionFr: "Réduit le coût en poussière d'amélioration des cartes",
    descriptionEn: 'Reduces the dust cost of card upgrades',
  },
  marchandeur: {
    nameFr: 'Marchandeur',
    nameEn: 'Haggler',
    descriptionFr: 'Réduit les prix en or de la boutique',
    descriptionEn: 'Reduces gold prices in the shop',
  },
  apexCollection: {
    nameFr: 'Apogée de Collection',
    nameEn: 'Collection Apex',
    descriptionFr: 'Plus de cartes rares au marché',
    descriptionEn: 'More rare cards in the market',
  },
  collectionneur: {
    nameFr: 'Collectionneur',
    nameEn: 'Collector',
    descriptionFr: 'Emplacements de vœu supplémentaires (2 de base)',
    descriptionEn: 'Extra wish slots (2 by default)',
  },
  etalElargi: {
    nameFr: 'Étal élargi',
    nameEn: 'Expanded Stall',
    descriptionFr: 'Cartes supplémentaires au marché',
    descriptionEn: 'Extra cards in the market',
  },
  endurance: {
    nameFr: 'Endurance',
    nameEn: 'Endurance',
    descriptionFr: "Augmente le stock maximum d'énergie",
    descriptionEn: 'Increases max energy storage',
  },
  recuperation: {
    nameFr: 'Récupération',
    nameEn: 'Recovery',
    descriptionFr: "Réduit le délai de régénération de l'énergie",
    descriptionEn: 'Reduces energy regeneration time',
  },
  butinDore: {
    nameFr: 'Butin doré',
    nameEn: 'Golden Loot',
    descriptionFr: 'Bonus de gold sur les victoires',
    descriptionEn: 'Gold bonus on victories',
  },
  logistique: {
    nameFr: 'Logistique',
    nameEn: 'Logistics',
    descriptionFr: 'Réduit le coût du farm',
    descriptionEn: 'Reduces farming cost',
  },
  veteran: {
    nameFr: 'Vétéran',
    nameEn: 'Veteran',
    descriptionFr: "Bonus d'XP combat",
    descriptionEn: 'Battle XP bonus',
  },
  retraite: {
    nameFr: 'Retraite',
    nameEn: 'Retreat',
    descriptionFr:
      "Rend une part de l'énergie après une défaite en campagne ou en tour",
    descriptionEn:
      'Refunds part of the energy after a defeat in the campaign or a tower',
  },
  apexCombat: {
    nameFr: 'Apogée de Combat',
    nameEn: 'Combat Apex',
    descriptionFr: "Relève la rareté des pièces d'équipement gagnées en combat",
    descriptionEn: 'Raises the rarity of equipment won in battle',
  },
  forgeron: {
    nameFr: 'Forgeron',
    nameEn: 'Blacksmith',
    descriptionFr: "Réduit le coût en or d'amélioration des équipements",
    descriptionEn: 'Reduces the gold cost of equipment upgrades',
  },
  ferrailleur: {
    nameFr: 'Ferrailleur',
    nameEn: 'Scrapper',
    descriptionFr: "Plus d'or au recyclage des équipements",
    descriptionEn: 'More gold when salvaging equipment',
  },
  carnet: {
    nameFr: 'Carnet de commandes',
    nameEn: 'Order Book',
    descriptionFr: 'Débloque les commandes',
    descriptionEn: 'Unlocks orders',
  },
  laboratoire: {
    nameFr: 'Laboratoire',
    nameEn: 'Laboratory',
    descriptionFr: "Débloque l'alchimie",
    descriptionEn: 'Unlocks alchemy',
  },
  comptoir: {
    nameFr: 'Comptoir',
    nameEn: 'Counter',
    descriptionFr: 'Emplacements de commande supplémentaires',
    descriptionEn: 'Extra order slots',
  },
  commis: {
    nameFr: 'Commis',
    nameEn: 'Clerk',
    descriptionFr: "Réduit le délai d'arrivée des nouvelles commandes",
    descriptionEn: 'Reduces the wait before new orders arrive',
  },
  diplomate: {
    nameFr: 'Diplomate',
    nameEn: 'Diplomat',
    descriptionFr: 'Renvois de commande gratuits supplémentaires par jour',
    descriptionEn: 'Extra free order dismissals per day',
  },
  education: {
    nameFr: 'Éducation',
    nameEn: 'Tutoring',
    descriptionFr: 'Réduit le coût en or des niveaux de carte',
    descriptionEn: 'Reduces the gold cost of card levels',
  },
  traque: {
    nameFr: 'Traque',
    nameEn: 'Hunt',
    descriptionFr: 'Débloque le monstre errant',
    descriptionEn: 'Unlocks the wandering monster',
  },
  pisteur: {
    nameFr: 'Pisteur',
    nameEn: 'Tracker',
    descriptionFr: 'Le monstre errant reste plus longtemps',
    descriptionEn: 'The wandering monster stays longer',
  },
  prospection: {
    nameFr: 'Prospection',
    nameEn: 'Prospecting',
    descriptionFr: 'Plus de poussière au farm (campagne et tours)',
    descriptionEn: 'More dust from farming (campaign and towers)',
  },
  brocanteur: {
    nameFr: 'Brocanteur',
    nameEn: 'Junk Dealer',
    descriptionFr:
      "Plus d'or au recyclage des équipements, mais leur amélioration coûte plus cher",
    descriptionEn:
      'More gold when salvaging equipment, but upgrading it costs more',
  },
  maitreForgeron: {
    nameFr: 'Maître forgeron',
    nameEn: 'Master Smith',
    descriptionFr:
      "Améliorer les équipements coûte moins cher, mais leur recyclage rend moins d'or",
    descriptionEn:
      'Equipment upgrades cost less, but salvaging gives less gold',
  },
  pillard: {
    nameFr: 'Pillard',
    nameEn: 'Raider',
    descriptionFr:
      "Pièces d'équipement plus rares en combat, mais moins d'or et de poussière au farm",
    descriptionEn:
      'Rarer equipment from battles, but less gold and dust from farming',
  },
  endurant: {
    nameFr: 'Endurant',
    nameEn: 'Enduring',
    descriptionFr:
      "Chance qu'un combat de farm ne coûte pas d'énergie, mais moins d'or et de poussière au farm",
    descriptionEn:
      'Chance for a farming battle to cost no energy, but less gold and dust from farming',
  },
  constance: {
    nameFr: 'Constance',
    nameEn: 'Steadiness',
    descriptionFr: 'Un jour manqué de temps en temps ne casse pas ta série',
    descriptionEn: 'Missing a day now and then does not break your streak',
  },
  pourboire: {
    nameFr: 'Pourboire',
    nameEn: 'Tip',
    descriptionFr: "Plus d'or sur les commandes",
    descriptionEn: 'More gold from orders',
  },
  prime: {
    nameFr: 'Prime',
    nameEn: 'Bounty',
    descriptionFr: 'Plus de butin sur le monstre errant',
    descriptionEn: 'More loot from the wandering monster',
  },
  assidu: {
    nameFr: 'Assidu',
    nameEn: 'Diligent',
    descriptionFr: "Plus d'or, de poussière et de jetons sur les quêtes hebdo",
    descriptionEn: 'More gold, dust and tokens from weekly quests',
  },
} as const satisfies Record<string, SkillTextDefinition>
