/**
 * Définitions du set « Humains » — 38 cartes.
 *
 * Vit sous `src/main/` et non dans `prisma/seed/` parce que du code de
 * PRODUCTION la consomme : le backfill de traductions au démarrage doit lire
 * ces noms, et `npm run build` ne transpile que `src/main/`.
 * `prisma/seed/cards.ts` n'y garde que l'écriture en base.
 */

import type { CardArchetype } from '../../types/domain/combat/archetype.types'

/**
 * Préfixe de stockage des images de cartes selon l'environnement.
 * - Prod  : `cards/humans/…`          (bucket gachapon → gachapon/cards/humans)
 * - Dev   : `staging/cards/humans/…`  (bucket gachapon → gachapon/staging/cards/humans)
 */
export const IMAGE_PREFIX =
  process.env.NODE_ENV === 'production'
    ? 'cards/humans'
    : 'staging/cards/humans'

/**
 * Set « Humains ». L'élément, l'archétype et la rareté de chaque carte sont
 * ceux du roster, qui fait foi ; ses stats de combat en découlent.
 */
export const CARDS = [
  // COMMON — dropWeight 85 chacune
  {
    id: 'HUM-001',
    nameFr: 'Aurore la Paysanne',
    nameEn: 'Aurore the Peasant',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'EARTH',
    archetype: 'SUPPORT',
  },
  {
    id: 'HUM-002',
    nameFr: 'Roland le Garde',
    nameEn: 'Roland the Guard',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'TANK',
  },
  {
    id: 'HUM-003',
    nameFr: 'Mira la Voleuse',
    nameEn: 'Mira the Thief',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'ASSASSIN',
  },
  {
    id: 'HUM-004',
    nameFr: 'Frère Anselme',
    nameEn: 'Brother Anselme',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'NATURE',
    archetype: 'MAGE',
  },
  {
    id: 'HUM-005',
    nameFr: 'Gauthier le Forgeron',
    nameEn: 'Gauthier the Blacksmith',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'EARTH',
    archetype: 'TANK',
  },
  {
    id: 'HUM-006',
    nameFr: "Léna l'Archère",
    nameEn: 'Lena the Archer',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'RANGER',
  },
  {
    id: 'HUM-007',
    nameFr: 'Aldric',
    nameEn: 'Aldric',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'TANK',
  },
  {
    id: 'HUM-008',
    nameFr: 'Aveline',
    nameEn: 'Aveline',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-009',
    nameFr: 'Gauvain',
    nameEn: 'Gauvain',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'EARTH',
    archetype: 'SUPPORT',
  },
  {
    id: 'HUM-010',
    nameFr: 'Tristan',
    nameEn: 'Tristan',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'RANGER',
  },
  {
    id: 'HUM-011',
    nameFr: 'Mahaut',
    nameEn: 'Mahaut',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'RANGER',
  },
  {
    id: 'HUM-012',
    nameFr: 'Lucien',
    nameEn: 'Lucien',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'NATURE',
    archetype: 'TANK',
  },
  {
    id: 'HUM-013',
    nameFr: 'Alix',
    nameEn: 'Alix',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-014',
    nameFr: 'Thibault',
    nameEn: 'Thibault',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-015',
    nameFr: 'Enguerrand',
    nameEn: 'Enguerrand',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'EARTH',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-016',
    nameFr: 'Yseult',
    nameEn: 'Yseult',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'NATURE',
    archetype: 'ASSASSIN',
  },
  {
    id: 'HUM-017',
    nameFr: 'Constant',
    nameEn: 'Constant',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'WATER',
    archetype: 'TANK',
  },
  {
    id: 'HUM-018',
    nameFr: 'Blanche',
    nameEn: 'Blanche',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-019',
    nameFr: 'Lyra la Vive',
    nameEn: 'Lyra the Lively',
    rarity: 'COMMON',
    dropWeight: 85,
    element: 'FIRE',
    archetype: 'BALANCED',
  },
  // UNCOMMON — dropWeight 38 chacune
  {
    id: 'HUM-020',
    nameFr: 'Baudouin',
    nameEn: 'Baudouin',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'EARTH',
    archetype: 'TANK',
  },
  {
    id: 'HUM-021',
    nameFr: 'Aymeric',
    nameEn: 'Aymeric',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'DARK',
    archetype: 'RANGER',
  },
  {
    id: 'HUM-022',
    nameFr: 'Eleonore',
    nameEn: 'Eleonore',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'DARK',
    archetype: 'RANGER',
  },
  {
    id: 'HUM-023',
    nameFr: 'Foulques',
    nameEn: 'Foulques',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'NATURE',
    archetype: 'TANK',
  },
  {
    id: 'HUM-024',
    nameFr: 'Mélisande',
    nameEn: 'Melisande',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'NATURE',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-025',
    nameFr: 'Perceval',
    nameEn: 'Perceval',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'EARTH',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-026',
    nameFr: 'Kenji le Ronin',
    nameEn: 'Kenji the Ronin',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'EARTH',
    archetype: 'ASSASSIN',
  },
  {
    id: 'HUM-027',
    nameFr: 'Dame Coralie',
    nameEn: 'Lady Coralie',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'WATER',
    archetype: 'FIGHTER',
  },
  {
    id: 'HUM-028',
    nameFr: 'Séléné au Fouet',
    nameEn: 'Selene of the Whip',
    rarity: 'UNCOMMON',
    dropWeight: 38,
    element: 'WATER',
    archetype: 'ASSASSIN',
  },
  // RARE — dropWeight 16 chacune
  {
    id: 'HUM-029',
    nameFr: 'Capitaine Hélène',
    nameEn: 'Captain Helene',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'EARTH',
    archetype: 'TANK',
  },
  {
    id: 'HUM-030',
    nameFr: 'Dame Ysolde la Paladine',
    nameEn: 'Lady Ysolde the Paladin',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'LIGHT',
    archetype: 'TANK',
  },
  {
    id: 'HUM-031',
    nameFr: 'Séraphine la Magicienne',
    nameEn: 'Seraphine the Sorceress',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'LIGHT',
    archetype: 'MAGE',
  },
  {
    id: 'HUM-032',
    nameFr: 'Josselin',
    nameEn: 'Josselin',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'FIRE',
    archetype: 'BALANCED',
  },
  {
    id: 'HUM-033',
    nameFr: 'Oriane',
    nameEn: 'Oriane',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'NATURE',
    archetype: 'ASSASSIN',
  },
  {
    id: 'HUM-034',
    nameFr: 'Akira Double-Lame',
    nameEn: 'Akira Double-Blade',
    rarity: 'RARE',
    dropWeight: 16,
    element: 'FIRE',
    archetype: 'ASSASSIN',
  },
  // EPIC — dropWeight 4 chacune
  {
    id: 'HUM-035',
    nameFr: 'Archimage Cael',
    nameEn: 'Archmage Cael',
    rarity: 'EPIC',
    dropWeight: 4,
    element: 'FIRE',
    archetype: 'MAGE',
  },
  {
    id: 'HUM-036',
    nameFr: 'Garnier',
    nameEn: 'Garnier',
    rarity: 'EPIC',
    dropWeight: 4,
    element: 'NATURE',
    archetype: 'TANK',
  },
  // LEGENDARY — dropWeight 1 chacune
  {
    id: 'HUM-037',
    nameFr: 'Roi Aldric',
    nameEn: 'King Aldric',
    rarity: 'LEGENDARY',
    dropWeight: 1,
    element: 'EARTH',
    archetype: 'FIGHTER',
  },
  {
    id: 'HUM-038',
    nameFr: 'Reine Isaure',
    nameEn: 'Queen Isaure',
    rarity: 'LEGENDARY',
    dropWeight: 1,
    element: 'WATER',
    archetype: 'FIGHTER',
  },
] as const satisfies readonly {
  readonly archetype: CardArchetype
  readonly [key: string]: unknown
}[]

/**
 * Le set qui contient les 38 cartes ci-dessus.
 */
export const HUMAN_CARD_SET = {
  nameFr: 'Humains',
  nameEn: 'Humans',
  descriptionFr:
    'Le set des Humains du Gachapon. 38 combattants à collectionner, de la paysanne au roi.',
  descriptionEn:
    'The Gachapon Humans set. 38 collectible fighters, from peasant to king.',
}
