import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type { Element } from '../../combat/element'
import { FAMILY_ELEMENTS, type FamilySlug } from '../bestiary.definitions'
import type { MonsterVariant } from './monster'

/**
 * Le bestiaire : chaque famille à deux ou trois éléments, chacun avec son rôle
 * et son sort. La première variante d'une famille est celle de son élément
 * d'origine ; les autres la jouent à contre-emploi, avec un sort plus modeste.
 * Fiches écrites à la main, vérifiées par `monsterProblem`.
 */
export const MONSTERS: readonly MonsterVariant[] = [
  // Slime Eau — TANK
  {
    family: 'slimes',
    element: 'WATER',
    archetype: 'TANK',
    nameFr: 'Carapace gluante',
    nameEn: 'Sticky Shell',
    spell: {
      id: 'mon-slimes-water',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
        { type: 'SHIELD', defPct: 90, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Slime Nature — SUPPORT
  {
    family: 'slimes',
    element: 'NATURE',
    archetype: 'SUPPORT',
    nameFr: 'Sève réparatrice',
    nameEn: 'Mending Sap',
    spell: {
      id: 'mon-slimes-nature',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 21 },
        { type: 'STATUS', status: 'REGEN', pct: 3, durationMs: 4000 },
      ],
    },
  },
  // Slime Terre — BALANCED
  {
    family: 'slimes',
    element: 'EARTH',
    archetype: 'BALANCED',
    nameFr: 'Boue lourde',
    nameEn: 'Heavy Mud',
    spell: {
      id: 'mon-slimes-earth',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 210 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Champignon Nature — SUPPORT
  {
    family: 'mushrooms',
    element: 'NATURE',
    archetype: 'SUPPORT',
    nameFr: 'Spores bienfaisantes',
    nameEn: 'Kindly Spores',
    spell: {
      id: 'mon-mushrooms-nature',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [{ type: 'HEAL', atkPct: 175 }, { type: 'CLEANSE' }],
    },
  },
  // Champignon Terre — TANK
  {
    family: 'mushrooms',
    element: 'EARTH',
    archetype: 'TANK',
    nameFr: 'Chapeau de pierre',
    nameEn: 'Stone Cap',
    spell: {
      id: 'mon-mushrooms-earth',
      cost: 100,
      shape: { type: 'SELF' },
      effects: [
        { type: 'SHIELD', defPct: 135, durationMs: 4000 },
        { type: 'STATUS', status: 'REFLECT', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Champignon Ténèbres — MAGE
  {
    family: 'mushrooms',
    element: 'DARK',
    archetype: 'MAGE',
    nameFr: 'Spores noires',
    nameEn: 'Black Spores',
    spell: {
      id: 'mon-mushrooms-dark',
      cost: 100,
      shape: { type: 'CONE', length: 3 },
      effects: [
        { type: 'DOT', atkPct: 25, durationMs: 4000 },
        { type: 'STATUS', status: 'ANTI_HEAL', pct: 30, durationMs: 4000 },
      ],
    },
  },
  // Kobold Feu — FIGHTER
  {
    family: 'kobolds',
    element: 'FIRE',
    archetype: 'FIGHTER',
    nameFr: 'Torche et pioche',
    nameEn: 'Torch and Pick',
    spell: {
      id: 'mon-kobolds-fire',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 80, hits: 2 },
        { type: 'DOT', atkPct: 80, durationMs: 3000 },
      ],
    },
  },
  // Kobold Terre — RANGER
  {
    family: 'kobolds',
    element: 'EARTH',
    archetype: 'RANGER',
    nameFr: 'Fronde à gravats',
    nameEn: 'Rubble Sling',
    spell: {
      id: 'mon-kobolds-earth',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 120 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Feu follet Lumière — SUPPORT
  {
    family: 'wisps',
    element: 'LIGHT',
    archetype: 'SUPPORT',
    nameFr: 'Lueur apaisante',
    nameEn: 'Soothing Glow',
    spell: {
      id: 'mon-wisps-light',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', maxHpPct: 17 },
        { type: 'SHIELD', maxHpPct: 17, durationMs: 3000 },
      ],
    },
  },
  // Feu follet Feu — MAGE
  {
    family: 'wisps',
    element: 'FIRE',
    archetype: 'MAGE',
    nameFr: 'Flammèche',
    nameEn: 'Flicker',
    spell: {
      id: 'mon-wisps-fire',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'DOT', atkPct: 35, durationMs: 3000 },
      ],
    },
  },
  // Feu follet Eau — RANGER
  {
    family: 'wisps',
    element: 'WATER',
    archetype: 'RANGER',
    nameFr: 'Trait de brume',
    nameEn: 'Mist Bolt',
    spell: {
      id: 'mon-wisps-water',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 175 },
        { type: 'ENERGY_DRAIN', pct: 20 },
      ],
    },
  },
  // Gnoll Ténèbres — FIGHTER
  {
    family: 'gnolls',
    element: 'DARK',
    archetype: 'FIGHTER',
    nameFr: 'Curée',
    nameEn: 'Feeding Frenzy',
    spell: {
      id: 'mon-gnolls-dark',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 205 },
        {
          type: 'DAMAGE',
          atkPct: 205,
          when: { if: 'TARGET_HP_BELOW', pct: 50 },
        },
      ],
    },
  },
  // Gnoll Feu — ASSASSIN
  {
    family: 'gnolls',
    element: 'FIRE',
    archetype: 'ASSASSIN',
    nameFr: 'Embuscade ardente',
    nameEn: 'Burning Ambush',
    spell: {
      id: 'mon-gnolls-fire',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [{ type: 'LEAP' }, { type: 'DAMAGE', atkPct: 115 }],
    },
  },
  // Gnoll Nature — RANGER
  {
    family: 'gnolls',
    element: 'NATURE',
    archetype: 'RANGER',
    nameFr: 'Flèche barbelée',
    nameEn: 'Barbed Arrow',
    spell: {
      id: 'mon-gnolls-nature',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 160 },
        { type: 'STATUS', status: 'MARK', pct: 20, durationMs: 4000 },
      ],
    },
  },
  // Loup Nature — ASSASSIN
  {
    family: 'wolves',
    element: 'NATURE',
    archetype: 'ASSASSIN',
    nameFr: 'Chasse en meute',
    nameEn: 'Pack Hunt',
    spell: {
      id: 'mon-wolves-nature',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 180 },
        {
          type: 'STATUS',
          status: 'ATK_UP',
          pct: 20,
          durationMs: 3000,
          to: 'SELF',
        },
      ],
    },
  },
  // Loup Eau — FIGHTER
  {
    family: 'wolves',
    element: 'WATER',
    archetype: 'FIGHTER',
    nameFr: 'Morsure de givre',
    nameEn: 'Frost Bite',
    spell: {
      id: 'mon-wolves-water',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', atkPct: 95 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Loup Ténèbres — BALANCED
  {
    family: 'wolves',
    element: 'DARK',
    archetype: 'BALANCED',
    nameFr: 'Hurlement',
    nameEn: 'Howl',
    spell: {
      id: 'mon-wolves-dark',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Mimic Nature — TANK
  {
    family: 'mimics',
    element: 'NATURE',
    archetype: 'TANK',
    nameFr: 'Couvercle claqué',
    nameEn: 'Slammed Lid',
    spell: {
      id: 'mon-mimics-nature',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', defPct: 110 },
        { type: 'STATUS', status: 'STUN', durationMs: 1000 },
      ],
    },
  },
  // Mimic Lumière — BALANCED
  {
    family: 'mimics',
    element: 'LIGHT',
    archetype: 'BALANCED',
    nameFr: 'Trésor aveuglant',
    nameEn: 'Blinding Treasure',
    spell: {
      id: 'mon-mimics-light',
      cost: 100,
      shape: { type: 'CONE', length: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 45 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 1500 },
      ],
    },
  },
  // Spectre Ténèbres — MAGE
  {
    family: 'specters',
    element: 'DARK',
    archetype: 'MAGE',
    nameFr: 'Plainte funèbre',
    nameEn: 'Dirge',
    spell: {
      id: 'mon-specters-dark',
      cost: 100,
      shape: { type: 'ALL_ENEMIES' },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'ENERGY_DRAIN', pct: 10 },
      ],
    },
  },
  // Spectre Lumière — SUPPORT
  {
    family: 'specters',
    element: 'LIGHT',
    archetype: 'SUPPORT',
    nameFr: 'Voile d’outre-monde',
    nameEn: 'Otherworld Veil',
    spell: {
      id: 'mon-specters-light',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'SHIELD', atkPct: 155, durationMs: 3000 },
        { type: 'STATUS', status: 'DEF_UP', pct: 15, durationMs: 3000 },
      ],
    },
  },
  // Spectre Eau — ASSASSIN
  {
    family: 'specters',
    element: 'WATER',
    archetype: 'ASSASSIN',
    nameFr: 'Étreinte glacée',
    nameEn: 'Chilling Grasp',
    spell: {
      id: 'mon-specters-water',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'LEAP' },
        { type: 'DAMAGE', atkPct: 35 },
        { type: 'STATUS', status: 'SILENCE', durationMs: 2000 },
      ],
    },
  },
  // Élémentaire Feu — MAGE
  {
    family: 'elementals',
    element: 'FIRE',
    archetype: 'MAGE',
    nameFr: 'Déflagration',
    nameEn: 'Blast',
    spell: {
      id: 'mon-elementals-fire',
      cost: 100,
      shape: { type: 'RING', radius: 2 },
      effects: [
        { type: 'DAMAGE', atkPct: 110 },
        { type: 'PUSH', cells: 1 },
      ],
    },
  },
  // Élémentaire Eau — SUPPORT
  {
    family: 'elementals',
    element: 'WATER',
    archetype: 'SUPPORT',
    nameFr: 'Source vive',
    nameEn: 'Living Spring',
    spell: {
      id: 'mon-elementals-water',
      cost: 100,
      shape: { type: 'ALL_ALLIES' },
      effects: [
        { type: 'HEAL', maxHpPct: 13 },
        { type: 'ENERGY_GIVE', pct: 10 },
      ],
    },
  },
  // Élémentaire Terre — MAGE
  {
    family: 'elementals',
    element: 'EARTH',
    archetype: 'MAGE',
    nameFr: 'Éclats de roche',
    nameEn: 'Rock Shards',
    spell: {
      id: 'mon-elementals-earth',
      cost: 100,
      shape: { type: 'LINE', length: 3 },
      effects: [{ type: 'DAMAGE', atkPct: 50, hits: 3 }],
    },
  },
  // Minotaure Feu — TANK
  {
    family: 'minotaurs',
    element: 'FIRE',
    archetype: 'TANK',
    nameFr: 'Charge furieuse',
    nameEn: 'Furious Charge',
    spell: {
      id: 'mon-minotaurs-fire',
      cost: 100,
      shape: { type: 'TARGET_ADJACENT' },
      effects: [
        { type: 'DAMAGE', defPct: 35 },
        { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
      ],
    },
  },
  // Minotaure Eau — SUPPORT
  {
    family: 'minotaurs',
    element: 'WATER',
    archetype: 'SUPPORT',
    nameFr: 'Mugissement des eaux',
    nameEn: 'Bellow of the Tides',
    spell: {
      id: 'mon-minotaurs-water',
      cost: 100,
      shape: { type: 'LOWEST_ALLY' },
      effects: [
        { type: 'HEAL', casterHpPct: 24 },
        { type: 'STATUS', status: 'DEF_UP', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Minotaure Terre — FIGHTER
  {
    family: 'minotaurs',
    element: 'EARTH',
    archetype: 'FIGHTER',
    nameFr: 'Coup de corne',
    nameEn: 'Horn Strike',
    spell: {
      id: 'mon-minotaurs-earth',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 245 },
        { type: 'PUSH', cells: 2 },
      ],
    },
  },
  // Basilic Terre — TANK
  {
    family: 'basilisks',
    element: 'EARTH',
    archetype: 'TANK',
    nameFr: 'Regard pétrifiant',
    nameEn: 'Petrifying Gaze',
    spell: {
      id: 'mon-basilisks-earth',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'STATUS', status: 'STUN', durationMs: 1500 },
        { type: 'SHIELD', defPct: 95, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Basilic Nature — MAGE
  {
    family: 'basilisks',
    element: 'NATURE',
    archetype: 'MAGE',
    nameFr: 'Venin lent',
    nameEn: 'Slow Venom',
    spell: {
      id: 'mon-basilisks-nature',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DOT', atkPct: 50, durationMs: 5000 },
        { type: 'STATUS', status: 'SPD_DOWN', pct: 20, durationMs: 3000 },
      ],
    },
  },
  // Basilic Ténèbres — RANGER
  {
    family: 'basilisks',
    element: 'DARK',
    archetype: 'RANGER',
    nameFr: 'Crachat corrosif',
    nameEn: 'Corrosive Spit',
    spell: {
      id: 'mon-basilisks-dark',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 185 },
        { type: 'STATUS', status: 'DEF_DOWN', pct: 25, durationMs: 3000 },
      ],
    },
  },
  // Hydre Eau — FIGHTER
  {
    family: 'hydras',
    element: 'WATER',
    archetype: 'FIGHTER',
    nameFr: 'Têtes en furie',
    nameEn: 'Raging Heads',
    spell: {
      id: 'mon-hydras-water',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 80, hits: 3 },
        { type: 'HEAL', casterHpPct: 8, to: 'SELF' },
      ],
    },
  },
  // Hydre Nature — BALANCED
  {
    family: 'hydras',
    element: 'NATURE',
    archetype: 'BALANCED',
    nameFr: 'Repousse',
    nameEn: 'Regrowth',
    spell: {
      id: 'mon-hydras-nature',
      cost: 100,
      shape: { type: 'TARGET' },
      effects: [
        { type: 'DAMAGE', atkPct: 185 },
        {
          type: 'STATUS',
          status: 'REGEN',
          pct: 4,
          durationMs: 4000,
          to: 'SELF',
        },
      ],
    },
  },
  // Hydre Feu — RANGER
  {
    family: 'hydras',
    element: 'FIRE',
    archetype: 'RANGER',
    nameFr: 'Souffle triple',
    nameEn: 'Triple Breath',
    spell: {
      id: 'mon-hydras-fire',
      cost: 100,
      shape: { type: 'CONE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 30 },
        { type: 'DOT', atkPct: 30, durationMs: 3000 },
      ],
    },
  },
  // Kraken Eau — BALANCED
  {
    family: 'krakens',
    element: 'WATER',
    archetype: 'BALANCED',
    nameFr: 'Tentacules',
    nameEn: 'Tentacles',
    spell: {
      id: 'mon-krakens-water',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [
        { type: 'PULL', cells: 2 },
        { type: 'DAMAGE', atkPct: 315 },
      ],
    },
  },
  // Kraken Ténèbres — TANK
  {
    family: 'krakens',
    element: 'DARK',
    archetype: 'TANK',
    nameFr: 'Nuage d’encre',
    nameEn: 'Ink Cloud',
    spell: {
      id: 'mon-krakens-dark',
      cost: 100,
      shape: { type: 'RING', radius: 1 },
      effects: [
        { type: 'STATUS', status: 'ATK_DOWN', pct: 20, durationMs: 3000 },
        { type: 'SHIELD', casterHpPct: 11, durationMs: 3000, to: 'SELF' },
      ],
    },
  },
  // Wyverne Feu — RANGER
  {
    family: 'wyverns',
    element: 'FIRE',
    archetype: 'RANGER',
    nameFr: 'Piqué enflammé',
    nameEn: 'Flaming Dive',
    spell: {
      id: 'mon-wyverns-fire',
      cost: 100,
      shape: { type: 'LINE', length: 4 },
      effects: [
        { type: 'DAMAGE', atkPct: 60 },
        { type: 'DOT', atkPct: 60, durationMs: 3000 },
      ],
    },
  },
  // Wyverne Terre — ASSASSIN
  {
    family: 'wyverns',
    element: 'EARTH',
    archetype: 'ASSASSIN',
    nameFr: 'Serres',
    nameEn: 'Talons',
    spell: {
      id: 'mon-wyverns-earth',
      cost: 100,
      shape: { type: 'FARTHEST_ENEMY' },
      effects: [{ type: 'LEAP' }, { type: 'DAMAGE', atkPct: 90, hits: 2 }],
    },
  },
  // Wyverne Lumière — MAGE
  {
    family: 'wyverns',
    element: 'LIGHT',
    archetype: 'MAGE',
    nameFr: 'Éclair solaire',
    nameEn: 'Sunflash',
    spell: {
      id: 'mon-wyverns-light',
      cost: 100,
      shape: { type: 'WEAKEST_ENEMY' },
      effects: [
        { type: 'DAMAGE', atkPct: 100 },
        { type: 'DAMAGE', atkPct: 100, when: { if: 'TARGET_HAS_DEBUFF' } },
      ],
    },
  },
]

export const monsterKey = (variant: MonsterVariant): string =>
  `${variant.family}:${variant.element}`

export const monstersOf = (element: Element): MonsterVariant[] =>
  MONSTERS.filter((variant) => variant.element === element)

export const monstersOfFamily = (family: FamilySlug): MonsterVariant[] =>
  MONSTERS.filter((variant) => variant.family === family)

/** Le rôle d'origine d'une famille : celui de sa variante à son élément. */
export function homeArchetype(family: FamilySlug): CardArchetype {
  const home = MONSTERS.find(
    (variant) =>
      variant.family === family && variant.element === FAMILY_ELEMENTS[family],
  )
  if (!home) {
    throw new Error(`Famille sans variante d'origine : ${family}`)
  }
  return home.archetype
}
