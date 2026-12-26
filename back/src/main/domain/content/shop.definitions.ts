/**
 * Définitions de la boutique.
 *
 * Vit sous `src/main/` et non dans `prisma/seed/` parce que du code de
 * PRODUCTION la consomme : le backfill de traductions au démarrage doit lire
 * ces libellés, et `npm run build` ne transpile que `src/main/`.
 * `prisma/seed/shop.ts` n'y garde que l'écriture en base.
 */

export const SHOP_ITEMS = [
  // Packs de jetons — achetés avec l'or gagné en campagne
  {
    nameFr: 'Pack Starter',
    nameEn: 'Starter Pack',
    descriptionFr: '10 jetons pour démarrer ton aventure. Deux fois par jour.',
    descriptionEn: '10 tokens to kick off your adventure. Twice a day.',
    type: 'TOKEN_PACK' as const,
    // Le meilleur prix au jeton, pour le début de partie : le plafond
    // journalier l'empêche de remplacer les gros packs en fin de partie.
    cost: 5000,
    currency: 'GOLD' as const,
    value: { tokens: 10, dailyCap: 2 },
  },
  {
    nameFr: 'Pack Aventurier',
    nameEn: 'Adventurer Pack',
    descriptionFr: '50 jetons — le bon compromis.',
    descriptionEn: '50 tokens — the solid middle ground.',
    type: 'TOKEN_PACK' as const,
    cost: 45000,
    currency: 'GOLD' as const,
    value: { tokens: 50 },
  },
  {
    nameFr: 'Pack Légende',
    nameEn: 'Legend Pack',
    descriptionFr: '150 jetons — le meilleur rapport or/jeton.',
    descriptionEn: '150 tokens — the best gold-per-token value.',
    type: 'TOKEN_PACK' as const,
    cost: 120000,
    currency: 'GOLD' as const,
    value: { tokens: 150 },
  },
  // Packs d'énergie — points de combat achetés avec la poussière.
  // L'énergie achetée peut dépasser le plafond (overcap) ; la regen naturelle
  // reste en pause tant qu'on est au-dessus.
  //
  // Le prix au point vise plus de 1,4× la poussière que ce point rapporte au
  // meilleur étage de farm, tours comprises (×2 avant que les tours ne paient
  // plus que la campagne ; prix +30 % le 2026-12-15) : en dessous, acheter de l'énergie
  // rendrait plus de poussière qu'il n'en coûte, et `shop.energyDailyCap` resterait le seul frein du jeu.
  // Gardé par `src/test/unit/energy-pack-pricing.test.ts`, qui relit la courbe
  // de butin réelle — rebuffer le farm sans retoucher ces prix le fera échouer.
  {
    nameFr: 'Petite recharge',
    nameEn: 'Small Refill',
    descriptionFr: '+20 points de combat, même au-delà du plafond.',
    descriptionEn: '+20 combat points, even above the cap.',
    type: 'ENERGY_PACK' as const,
    cost: 1900,
    currency: 'DUST' as const,
    value: { combatPoints: 20 },
  },
  {
    nameFr: 'Recharge',
    nameEn: 'Refill',
    descriptionFr: '+60 points de combat — le bon compromis.',
    descriptionEn: '+60 combat points — the solid middle ground.',
    type: 'ENERGY_PACK' as const,
    cost: 5300,
    currency: 'DUST' as const,
    value: { combatPoints: 60 },
  },
  {
    nameFr: 'Grande recharge',
    nameEn: 'Large Refill',
    descriptionFr: '+150 points de combat pour enchaîner les batailles.',
    descriptionEn: '+150 combat points to chain battles back-to-back.',
    type: 'ENERGY_PACK' as const,
    cost: 12500,
    currency: 'DUST' as const,
    value: { combatPoints: 150 },
  },
  // Boosts — ×3 sur le poids d'une rareté pendant 30 tirages (taux de base :
  // rare 5,1 %, épique 0,71 %). Longs et visibles, là où l'ancien ×2 sur 10
  // tirages rapportait en moyenne +0,46 rare ou +0,07 épique, imperceptible.
  //   Rare+ : 5,1 % → 13,9 %, +2,6 rares sur 30 tirages, ~380 poussière la
  //   rare en plus.
  //   Épique : 0,71 % → 2,1 %, +0,42 épique sur 30 tirages, ~6 000 poussière
  //   l'épique en plus (5 250 au Marché pour une épique choisie).
  {
    nameFr: 'Boost Rare+',
    nameEn: 'Rare+ Boost',
    descriptionFr:
      "Multiplie par 3 les chances d'obtenir des cartes RARES pendant 30 tirages.",
    descriptionEn: 'Triples your odds of pulling RARE cards for 30 pulls.',
    type: 'BOOST' as const,
    cost: 1000,
    currency: 'DUST' as const,
    value: { multiplier: 3, rarity: 'RARE', pulls: 30 },
  },
  {
    nameFr: 'Boost Épique',
    nameEn: 'Epic Boost',
    descriptionFr:
      "Multiplie par 3 les chances d'obtenir des cartes ÉPIQUES pendant 30 tirages.",
    descriptionEn: 'Triples your odds of pulling EPIC cards for 30 pulls.',
    type: 'BOOST' as const,
    cost: 2500,
    currency: 'DUST' as const,
    value: { multiplier: 3, rarity: 'EPIC', pulls: 30 },
  },
  // Jetons astraux — seule voie d'accès aux cartes LUMIÈRE/TÉNÈBRES,
  // exclues du tirage normal (card-pools.ts#ASTRAL_ELEMENTS).
  {
    nameFr: 'Jeton astral',
    nameEn: 'Astral token',
    descriptionFr:
      'Une carte Lumière ou Ténèbres. Rareté tirée comme un tirage normal.',
    descriptionEn: 'One Light or Dark card. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 800,
    currency: 'DUST' as const,
    value: { capsuleType: 'ASTRAL', quantity: 1 },
  },
  {
    nameFr: '10 jetons astraux',
    nameEn: '10 astral tokens',
    descriptionFr:
      'Dix cartes Lumière ou Ténèbres. Rareté tirée comme un tirage normal.',
    descriptionEn: 'Ten Light or Dark cards. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 8000,
    currency: 'DUST' as const,
    value: { capsuleType: 'ASTRAL', quantity: 10 },
  },
  // Jetons élémentaires — une carte de l'élément acheté, au même tirage de
  // rareté que le gacha normal.
  {
    nameFr: 'Jeton Feu',
    nameEn: 'Fire token',
    descriptionFr: 'Une carte Feu. Rareté tirée comme un tirage normal.',
    descriptionEn: 'One Fire card. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 300,
    currency: 'DUST' as const,
    value: { capsuleType: 'FIRE', quantity: 1 },
  },
  {
    nameFr: '10 jetons Feu',
    nameEn: '10 Fire tokens',
    descriptionFr: 'Dix cartes Feu. Rareté tirée comme un tirage normal.',
    descriptionEn: 'Ten Fire cards. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 3000,
    currency: 'DUST' as const,
    value: { capsuleType: 'FIRE', quantity: 10 },
  },
  {
    nameFr: 'Jeton Eau',
    nameEn: 'Water token',
    descriptionFr: 'Une carte Eau. Rareté tirée comme un tirage normal.',
    descriptionEn: 'One Water card. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 300,
    currency: 'DUST' as const,
    value: { capsuleType: 'WATER', quantity: 1 },
  },
  {
    nameFr: '10 jetons Eau',
    nameEn: '10 Water tokens',
    descriptionFr: 'Dix cartes Eau. Rareté tirée comme un tirage normal.',
    descriptionEn: 'Ten Water cards. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 3000,
    currency: 'DUST' as const,
    value: { capsuleType: 'WATER', quantity: 10 },
  },
  {
    nameFr: 'Jeton Nature',
    nameEn: 'Nature token',
    descriptionFr: 'Une carte Nature. Rareté tirée comme un tirage normal.',
    descriptionEn: 'One Nature card. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 300,
    currency: 'DUST' as const,
    value: { capsuleType: 'NATURE', quantity: 1 },
  },
  {
    nameFr: '10 jetons Nature',
    nameEn: '10 Nature tokens',
    descriptionFr: 'Dix cartes Nature. Rareté tirée comme un tirage normal.',
    descriptionEn: 'Ten Nature cards. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 3000,
    currency: 'DUST' as const,
    value: { capsuleType: 'NATURE', quantity: 10 },
  },
  {
    nameFr: 'Jeton Terre',
    nameEn: 'Earth token',
    descriptionFr: 'Une carte Terre. Rareté tirée comme un tirage normal.',
    descriptionEn: 'One Earth card. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 300,
    currency: 'DUST' as const,
    value: { capsuleType: 'EARTH', quantity: 1 },
  },
  {
    nameFr: '10 jetons Terre',
    nameEn: '10 Earth tokens',
    descriptionFr: 'Dix cartes Terre. Rareté tirée comme un tirage normal.',
    descriptionEn: 'Ten Earth cards. Rarity rolled like a normal pull.',
    type: 'CAPSULE' as const,
    cost: 3000,
    currency: 'DUST' as const,
    value: { capsuleType: 'EARTH', quantity: 10 },
  },
  // Jeton Constellation (type COMET) — une carte parmi 15 (3 par rareté), liste commune
  // à tous les joueurs, renouvelée chaque lundi (card-pools.ts#cometCapsuleCards).
  {
    nameFr: 'Jeton Constellation',
    nameEn: 'Constellation token',
    descriptionFr:
      'Une carte parmi les 15 de la sélection de la semaine. Rareté tirée comme un tirage normal.',
    descriptionEn:
      "One card from this week's 15-card selection. Rarity rolled like a normal pull.",
    type: 'CAPSULE' as const,
    cost: 500,
    currency: 'DUST' as const,
    value: { capsuleType: 'COMET', quantity: 1 },
  },
  {
    nameFr: '10 jetons Constellation',
    nameEn: '10 Constellation tokens',
    descriptionFr:
      'Dix cartes parmi les 15 de la sélection de la semaine. Rareté tirée comme un tirage normal.',
    descriptionEn:
      "Ten cards from this week's 15-card selection. Rarity rolled like a normal pull.",
    type: 'CAPSULE' as const,
    cost: 5000,
    currency: 'DUST' as const,
    value: { capsuleType: 'COMET', quantity: 10 },
  },
  // Machines de tirage : `machineId` = code de content/machines.definitions.ts
  {
    nameFr: 'Machine Station',
    nameEn: 'Station machine',
    descriptionFr: 'Une colonne japonaise à vitrine carrée, pour tes tirages.',
    descriptionEn: 'A Japanese column with a square window, for your pulls.',
    type: 'MACHINE' as const,
    cost: 60000,
    currency: 'GOLD' as const,
    value: { machineId: 'station' },
  },
  {
    nameFr: 'Machine Diner',
    nameEn: 'Diner machine',
    descriptionFr: 'Menthe, chrome et néons des années 50, pour tes tirages.',
    descriptionEn: 'Mint, chrome and 1950s neon, for your pulls.',
    type: 'MACHINE' as const,
    cost: 8000,
    currency: 'DUST' as const,
    value: { machineId: 'diner' },
  },
  {
    nameFr: 'Machine Pince',
    nameEn: 'Claw machine',
    descriptionFr: 'Elle vise, plonge et remonte ta capsule.',
    descriptionEn: 'It aims, dives and lifts your capsule.',
    type: 'MACHINE' as const,
    cost: 120000,
    currency: 'GOLD' as const,
    value: { machineId: 'claw' },
  },
  {
    nameFr: 'Machine Serre',
    nameEn: 'Greenhouse machine',
    descriptionFr: 'Ta capsule se cueille sur un arbre.',
    descriptionEn: 'Your capsule is picked from a tree.',
    type: 'MACHINE' as const,
    cost: 15000,
    currency: 'DUST' as const,
    value: { machineId: 'greenhouse' },
  },
  {
    nameFr: 'Machine Noël',
    nameEn: 'Christmas machine',
    descriptionFr:
      'Une boule à neige posée sur un cadeau. En vente jusqu’au 6 janvier.',
    descriptionEn: 'A snow globe sitting on a gift. On sale until January 6.',
    type: 'MACHINE' as const,
    cost: 30000,
    currency: 'GOLD' as const,
    value: { machineId: 'christmas' },
  },
  // Cosmétiques
  {
    nameFr: 'Cadre Doré',
    nameEn: 'Golden Frame',
    descriptionFr: 'Un cadre doré pour mettre en valeur ta carte préférée.',
    descriptionEn: 'A golden frame to showcase your favorite card.',
    type: 'COSMETIC' as const,
    cost: 600,
    currency: 'DUST' as const,
    value: { frame: 'golden' },
  },
  {
    nameFr: 'Fond Étoilé',
    nameEn: 'Starry Background',
    descriptionFr: 'Un fond étoilé pour personnaliser ton profil.',
    descriptionEn: 'A starry background to customize your profile.',
    type: 'COSMETIC' as const,
    cost: 300,
    currency: 'DUST' as const,
    value: { background: 'starfield' },
  },
  // Dos de carte : `cardBack` = code de content/card-backs.definitions.ts
  {
    nameFr: 'Dos Aurore',
    nameEn: 'Daybreak card back',
    descriptionFr: 'Un soleil brodé d’or et d’azur, au dos de tes cartes.',
    descriptionEn:
      'A sun embroidered in gold and azure, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 4000,
    currency: 'DUST' as const,
    value: { cardBack: 'aurore' },
  },
  {
    nameFr: 'Dos Éclipse',
    nameEn: 'Eclipse card back',
    descriptionFr: 'Une lune violette cernée de flammes, au dos de tes cartes.',
    descriptionEn:
      'A violet moon ringed with flames, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 4000,
    currency: 'DUST' as const,
    value: { cardBack: 'eclipse' },
  },
  {
    nameFr: 'Dos Rosace',
    nameEn: 'Rose Window card back',
    descriptionFr: 'Une fleur de vitrail brodée, au dos de tes cartes.',
    descriptionEn:
      'An embroidered stained-glass flower, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 2500,
    currency: 'DUST' as const,
    value: { cardBack: 'rosace' },
  },
  {
    nameFr: 'Dos Grand rouage',
    nameEn: 'Great Cog card back',
    descriptionFr:
      'Un engrenage de laiton et de turquoise, au dos de tes cartes.',
    descriptionEn: 'A cog of brass and turquoise, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 60000,
    currency: 'GOLD' as const,
    value: { cardBack: 'grand-rouage' },
  },
  // Dos rares : des semaines de revenus d'un joueur régulier.
  {
    nameFr: 'Dos Papillon',
    nameEn: 'Butterfly card back',
    descriptionFr: 'Un monarque aux ailes ocellées, au dos de tes cartes.',
    descriptionEn: 'A monarch with jewelled wings, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 75000,
    currency: 'DUST' as const,
    value: { cardBack: 'papillon' },
  },
  {
    nameFr: 'Dos Koï',
    nameEn: 'Koi card back',
    descriptionFr:
      'Deux carpes qui tournent autour d’un lotus, au dos de tes cartes.',
    descriptionEn: 'Two koi circling a lotus, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 150000,
    currency: 'DUST' as const,
    value: { cardBack: 'koi' },
  },
  {
    nameFr: 'Dos Galaxie',
    nameEn: 'Galaxy card back',
    descriptionFr:
      'Une spirale d’étoiles et ses planètes, au dos de tes cartes.',
    descriptionEn:
      'A spiral of stars and its planets, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 300000,
    currency: 'DUST' as const,
    value: { cardBack: 'galaxie' },
  },
  {
    nameFr: 'Dos Scarabée',
    nameEn: 'Scarab card back',
    descriptionFr:
      'Un scarabée d’or et de turquoise sous son soleil, au dos de tes cartes.',
    descriptionEn:
      'A scarab of gold and turquoise under its sun, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 1500000,
    currency: 'GOLD' as const,
    value: { cardBack: 'scarabee' },
  },
  {
    nameFr: 'Dos Coffre royal',
    nameEn: 'Royal Chest card back',
    descriptionFr:
      'Un coffre qui déborde d’or et de gemmes, au dos de tes cartes.',
    descriptionEn:
      'A chest brimming with gold and gems, on the back of your cards.',
    type: 'COSMETIC' as const,
    cost: 5000000,
    currency: 'GOLD' as const,
    value: { cardBack: 'coffre-royal' },
  },
] as const
