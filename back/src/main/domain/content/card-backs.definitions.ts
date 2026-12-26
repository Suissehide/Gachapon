import type { CardBackDefinition } from '../../types/domain/card-backs/card-backs.types'
import {
  TOWER_NAME_BY_ELEMENT,
  TOWER_NAME_EN_BY_ELEMENT,
  type TowerElement,
} from '../tower/tower-slots'
import { HUMAN_CARD_SET } from './cards.definitions'
import { IMPORTED_CARD_SETS } from './imported-cards.definitions'

const FAMILY_SETS = new Map<string, { nameFr: string; nameEn: string }>([
  ['humans', HUMAN_CARD_SET],
  ...IMPORTED_CARD_SETS.map((set) => [set.folder, set] as const),
])

/** Dos offert par une famille complète ; textes dérivés du nom de son set. */
const family = (
  code: string,
  nameFr: string,
  nameEn: string,
  folder: string,
): CardBackDefinition => {
  const set = FAMILY_SETS.get(folder)
  if (!set) {
    throw new Error(`Dos « ${code} » : famille inconnue « ${folder} »`)
  }
  return {
    code,
    nameFr,
    nameEn,
    hintFr: `Set ${set.nameFr} complet`,
    hintEn: `Complete ${set.nameEn} set`,
    unlock: { kind: 'FAMILY', family: folder },
  }
}

const tower = (
  code: string,
  nameFr: string,
  nameEn: string,
  element: TowerElement,
): CardBackDefinition => ({
  code,
  nameFr,
  nameEn,
  hintFr: `${TOWER_NAME_BY_ELEMENT[element]}, étage 20`,
  hintEn: `${TOWER_NAME_EN_BY_ELEMENT[element]}, floor 20`,
  unlock: { kind: 'TOWER', element, floor: 20 },
})

const shop = (
  code: string,
  nameFr: string,
  nameEn: string,
): CardBackDefinition => ({
  code,
  nameFr,
  nameEn,
  hintFr: 'En vente en boutique',
  hintEn: 'Sold in the shop',
  unlock: { kind: 'SHOP' },
})

/** Dessinés, pas encore distribués : invisibles tant qu'on ne les possède pas. */
const reserve = (
  code: string,
  nameFr: string,
  nameEn: string,
): CardBackDefinition => ({
  code,
  nameFr,
  nameEn,
  hintFr: '',
  hintEn: '',
  unlock: { kind: 'RESERVE' },
})

/**
 * Dos de carte à collectionner, dans l'ordre d'affichage. `code` est stocké
 * en base (`UserCardBack.code`, `User.cardBack`) et nomme l'image du front
 * (`assets/data/card-back/<code>.webp`) : ne jamais le renommer. Le dos de
 * base (Trèfle, `cardBack` à `null`) n'y figure pas : tout le monde l'a, et
 * c'est le front qui en choisit l'image (`BASE_CARD_BACK`).
 */
export const CARD_BACKS: readonly CardBackDefinition[] = [
  shop('aurore', 'Aurore', 'Daybreak'),
  shop('eclipse', 'Éclipse', 'Eclipse'),
  shop('grand-rouage', 'Grand rouage', 'Great Cog'),
  shop('rosace', 'Rosace', 'Rose Window'),
  shop('papillon', 'Papillon', 'Butterfly'),
  shop('koi', 'Koï', 'Koi'),
  shop('galaxie', 'Galaxie', 'Galaxy'),
  shop('scarabee', 'Scarabée', 'Scarab'),
  shop('coffre-royal', 'Coffre royal', 'Royal Chest'),

  tower('brasier', 'Brasier', 'Blaze', 'FIRE'),
  tower('maelstrom', 'Maelström', 'Maelstrom', 'WATER'),
  tower('sylve', 'Sylve', 'Wildwood', 'NATURE'),
  tower('bastion', 'Bastion', 'Bastion', 'EARTH'),
  {
    code: 'runes',
    nameFr: 'Runes',
    nameEn: 'Runes',
    hintFr: 'Étage 20 des quatre tours',
    hintEn: 'Floor 20 of all four towers',
    unlock: { kind: 'ALL_TOWERS', floor: 20 },
  },
  {
    code: 'brillant-royal',
    nameFr: 'Brillant royal',
    nameEn: 'Royal Brilliant',
    hintFr: 'Posséder 10 cartes légendaires',
    hintEn: 'Own 10 legendary cards',
    unlock: { kind: 'LEGENDARIES', count: 10 },
  },
  {
    code: 'rempart',
    nameFr: 'Rempart',
    nameEn: 'Rampart',
    hintFr: 'Vaincre un boss de raid avec ton équipe',
    hintEn: 'Defeat a raid boss with your team',
    unlock: { kind: 'RAID' },
  },
  {
    code: 'regne',
    nameFr: 'Règne',
    nameEn: 'Reign',
    hintFr: 'Premier prestige',
    hintEn: 'First prestige',
    unlock: { kind: 'PRESTIGE', rank: 1 },
  },
  {
    code: 'sablier',
    nameFr: 'Sablier',
    nameEn: 'Hourglass',
    hintFr: '30 jours de série',
    hintEn: '30-day streak',
    unlock: { kind: 'STREAK', days: 30 },
  },
  {
    code: 'entrelacs',
    nameFr: 'Entrelacs',
    nameEn: 'Interlace',
    hintFr: 'Livrer 25 commandes',
    hintEn: 'Deliver 25 orders',
    unlock: { kind: 'ORDERS', count: 25 },
  },
  {
    code: 'boussole-astrale',
    nameFr: 'Boussole astrale',
    nameEn: 'Astral Compass',
    hintFr: 'Utiliser un jeton astral',
    hintEn: 'Use an astral token',
    unlock: { kind: 'ASTRAL_PULL' },
  },

  family('etoile-heraldique', 'Étoile héraldique', 'Heraldic Star', 'humans'),
  family('oeil-de-dragon', 'Œil de dragon', "Dragon's Eye", 'dragons'),
  family('seraphin', 'Séraphin', 'Seraph', 'angels'),
  family('pacte', 'Pacte', 'Pact', 'demons'),
  family('marteaux', 'Marteaux', 'Hammers', 'dwarfs'),
  family('lune-sylvestre', 'Lune sylvestre', 'Sylvan Moon', 'elves'),
  family('conque', 'Conque', 'Conch', 'mermaids'),
  family('neuf-queues', 'Neuf queues', 'Nine Tails', 'kitsunes'),
  family('ailes-de-fee', 'Ailes de fée', 'Fairy Wings', 'fairies'),
  family('ossuaire', 'Ossuaire', 'Ossuary', 'undeads'),
  family('haches', 'Haches', 'Axes', 'orcs'),
  family('ouroboros', 'Ouroboros', 'Ouroboros', 'lamias'),
  family('magot', 'Magot', 'Hoard', 'goblins'),
  family('griffes', 'Griffes', 'Claws', 'tabaxis'),
  family('carquois', 'Carquois', 'Quiver', 'centaurs'),
  family('cristal', 'Cristal', 'Crystal', 'draenei'),
  family('arbre-monde', 'Arbre-monde', 'World Tree', 'dryads'),
  family('masque-cornu', 'Masque cornu', 'Horned Mask', 'puazis'),

  // Les plus rares : des mois de jeu pour chacun.
  {
    code: 'phenix',
    nameFr: 'Phénix',
    nameEn: 'Phoenix',
    hintFr: 'Atteindre le prestige 3',
    hintEn: 'Reach prestige 3',
    unlock: { kind: 'PRESTIGE', rank: 3 },
  },
  {
    code: 'pantheon',
    nameFr: 'Panthéon',
    nameEn: 'Pantheon',
    hintFr: 'Posséder toutes les cartes du jeu',
    hintEn: 'Own every card in the game',
    unlock: { kind: 'ALL_CARDS' },
  },
  {
    code: 'sommet',
    nameFr: 'Sommet',
    nameEn: 'Summit',
    hintFr: 'Terminer le chapitre 20 de la campagne',
    hintEn: 'Clear campaign chapter 20',
    unlock: { kind: 'CHAPTER', chapter: 20 },
  },
  {
    code: 'flamme-eternelle',
    nameFr: 'Flamme éternelle',
    nameEn: 'Eternal Flame',
    hintFr: '100 jours de série',
    hintEn: '100-day streak',
    unlock: { kind: 'STREAK', days: 100 },
  },
  {
    code: 'lion-couronne',
    nameFr: 'Lion couronné',
    nameEn: 'Crowned Lion',
    hintFr: 'Posséder 25 cartes légendaires',
    hintEn: 'Own 25 legendary cards',
    unlock: { kind: 'LEGENDARIES', count: 25 },
  },
  {
    code: 'prisme',
    nameFr: 'Prisme',
    nameEn: 'Prism',
    hintFr: 'Obtenir une légendaire holographique',
    hintEn: 'Get a holographic legendary',
    unlock: { kind: 'HOLO_LEGENDARY' },
  },
  {
    code: 'galion',
    nameFr: 'Galion',
    nameEn: 'Galleon',
    hintFr: 'Livrer 200 commandes',
    hintEn: 'Deliver 200 orders',
    unlock: { kind: 'ORDERS', count: 200 },
  },
  {
    code: 'egide',
    nameFr: 'Égide',
    nameEn: 'Aegis',
    hintFr: 'Gagner 10 défis de la semaine sans perte',
    hintEn: 'Win 10 weekly challenges without a loss',
    unlock: { kind: 'FLAWLESS_WEEKS', count: 10 },
  },
  {
    code: 'kraken',
    nameFr: 'Kraken',
    nameEn: 'Kraken',
    hintFr: 'Vaincre 10 boss de raid avec ton équipe',
    hintEn: 'Defeat 10 raid bosses with your team',
    unlock: { kind: 'RAID_WINS', count: 10 },
  },
  {
    code: 'gachapon',
    nameFr: 'Gachapon',
    nameEn: 'Gachapon',
    hintFr: 'Tirer 10 000 cartes',
    hintEn: 'Pull 10,000 cards',
    unlock: { kind: 'PULLS', count: 10000 },
  },

  reserve('flocon', 'Flocon', 'Snowflake'),
  reserve('citrouille', 'Citrouille', 'Pumpkin'),
  reserve('quatre-coeurs', 'Quatre cœurs', 'Four Hearts'),
  reserve('feu-d-artifice', "Feu d'artifice", 'Fireworks'),
  reserve('paon', 'Paon', 'Peacock'),
  reserve('de-fatal', 'Dé fatal', 'Fatal Die'),
  reserve('toile', 'Toile', 'Web'),
  reserve('serrure', 'Serrure', 'Keyhole'),
  reserve('foudre', 'Foudre', 'Lightning'),
  reserve('trophee', 'Trophée', 'Trophy'),
  reserve('lotus', 'Lotus', 'Lotus'),
]

const BY_CODE = new Map(CARD_BACKS.map((back) => [back.code, back]))

export const cardBackByCode = (code: string): CardBackDefinition | undefined =>
  BY_CODE.get(code)
