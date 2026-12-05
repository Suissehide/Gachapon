import {
  Droplet,
  Flame,
  Leaf,
  type LucideIcon,
  Moon,
  Mountain,
  Sun,
} from 'lucide-react'

import i18n from '../i18n/index.ts'

/**
 * Options de rareté des `<Select>` d'administration. Les libellés étaient
 * restés en ANGLAIS (« Common », « Uncommon »…) et s'affichaient tels quels
 * dans l'interface française, sur six écrans — un défaut que le garde-fou ne
 * pouvait structurellement pas voir : ce sont des libellés d'UN SEUL MOT,
 * anglais, donc rien à détecter (voir la limite documentée dans
 * `scripts/check-i18n-hardcoded.mjs`).
 *
 * Branché sur `common:rarity.*` (accord au FÉMININ — « Commune », « Peu
 * commune ») et non sur `common:cardRarity.*` (masculin — « Commun »), parce
 * que ces options qualifient une « rareté ». Les deux jeux coexistent
 * volontairement, voir la note du rapport de tâche 6.
 */
export const RARITY_OPTIONS = [
  { value: 'COMMON', label: i18n.t('common:rarity.common') },
  { value: 'UNCOMMON', label: i18n.t('common:rarity.uncommon') },
  { value: 'RARE', label: i18n.t('common:rarity.rare') },
  { value: 'EPIC', label: i18n.t('common:rarity.epic') },
  { value: 'LEGENDARY', label: i18n.t('common:rarity.legendary') },
]

export const RARITY_COLORS: Record<string, string> = {
  COMMON: 'bg-gray-500/20 text-gray-400',
  UNCOMMON: 'bg-green-500/20 text-green-400',
  RARE: 'bg-blue-500/20 text-blue-400',
  EPIC: 'bg-violet-500/20 text-violet-400',
  LEGENDARY: 'bg-amber-500/20 text-amber-400',
}

export const RARITY_TEXT_COLORS: Record<string, string> = {
  COMMON: 'text-gray-400',
  UNCOMMON: 'text-green-400',
  RARE: 'text-blue-400',
  EPIC: 'text-violet-400',
  LEGENDARY: 'text-amber-400',
}

// Utilisé par CardVariantPanel pour itérer les 3 champs
export const HOLO_ELIGIBLE_RARITIES = ['RARE', 'EPIC', 'LEGENDARY'] as const

// Types
export type CardVariant = 'NORMAL' | 'BRILLIANT' | 'HOLOGRAPHIC'

export type CardRarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'

export type CardElement =
  | 'FIRE'
  | 'WATER'
  | 'NATURE'
  | 'EARTH'
  | 'LIGHT'
  | 'DARK'

export const ELEMENT_ORDER: CardElement[] = [
  'FIRE',
  'WATER',
  'NATURE',
  'EARTH',
  'LIGHT',
  'DARK',
]

/** L'élément que chacun bat — miroir de `BEATS` dans back/src/main/domain/combat/element.ts. */
export const ELEMENT_BEATS: Record<CardElement, CardElement> = {
  FIRE: 'NATURE',
  NATURE: 'EARTH',
  EARTH: 'WATER',
  WATER: 'FIRE',
  LIGHT: 'DARK',
  DARK: 'LIGHT',
}

/** Éléments réservés à la capsule astrale — même liste que
 * `back/src/main/domain/gacha/card-pools.ts`. */
const ASTRAL_ELEMENTS: readonly string[] = ['LIGHT', 'DARK']

export function isAstralElement(element: string | null | undefined): boolean {
  return ASTRAL_ELEMENTS.includes(element ?? '')
}

// Résolu une fois au chargement du module — sûr ici parce que
// `useLocale().switchTo` fait toujours un rechargement dur de la page (voir
// `i18n/useLocale.ts`).
export const ELEMENT_LABELS: Record<CardElement, string> = {
  FIRE: i18n.t('common:elements.fire'),
  WATER: i18n.t('common:elements.water'),
  NATURE: i18n.t('common:elements.nature'),
  EARTH: i18n.t('common:elements.earth'),
  LIGHT: i18n.t('common:elements.light'),
  DARK: i18n.t('common:elements.dark'),
}

/** Couleur d'accent (hex) par élément — pastilles et badges. */
export const ELEMENT_COLOR: Record<CardElement, string> = {
  FIRE: '#E8552D',
  WATER: '#2D8FE8',
  NATURE: '#3FA34D',
  EARTH: '#A6772F',
  LIGHT: '#E8C23D',
  DARK: '#7A4FB5',
}

/**
 * Pictogramme par élément. `ElementBadge` remplit la pastille avec
 * `ELEMENT_COLOR[element]` (pas un fond sombre fixe) et rend l'icône en
 * blanc par-dessus : les silhouettes doivent donc rester lisibles en aplat
 * blanc sur chacune des six couleurs d'accent, d'où des formes franches et
 * bien distinctes.
 */
export const ELEMENT_ICON: Record<CardElement, LucideIcon> = {
  FIRE: Flame,
  WATER: Droplet,
  NATURE: Leaf,
  EARTH: Mountain,
  LIGHT: Sun,
  DARK: Moon,
}

export type CardSet = {
  id: string
  name: string
  description: string | null
  coverImage: string | null
  isActive: boolean
}

export const CARD_ARCHETYPES = [
  'TANK',
  'SUPPORT',
  'FIGHTER',
  'BALANCED',
  'RANGER',
  'ASSASSIN',
  'MAGE',
] as const
export type CardArchetype = (typeof CARD_ARCHETYPES)[number]

export type Card = {
  id: string
  /** Clé du roster et du catalogue de sorts ; absente pour une carte hors roster. */
  code: string | null
  name: string
  imageUrl: string | null
  rarity: CardRarity
  element: CardElement | null
  set: { id: string; name: string }
  baseHp: number
  baseAtk: number
  baseDef: number
  baseSpd: number
  archetype: CardArchetype
}

export type UserCard = {
  id: string
  card: Card
  /** Vernis débloqués en plus du NORMAL, toujours implicite. */
  finishes: CardVariant[]
  /** Vernis affiché, choisi par le joueur ; les stats suivent `finishes`. */
  displayedFinish: CardVariant
  quantity: number
  level: number
  palier: number
  /** Réserve d'ascension : doublons gardés hors du chaudron et du recyclage. */
  alchemyReserve: boolean
  obtainedAt: string
}

export type AdminCardSet = {
  id: string
  name: string
  nameFr: string
  nameEn: string
  description?: string
  descriptionFr: string | null
  descriptionEn: string | null
  isActive: boolean
  createdAt: string
  _count: { cards: number }
}

export type AdminCard = {
  id: string
  name: string
  nameFr: string
  nameEn: string
  imageUrl: string | null
  rarity: string
  variant?: string
  dropWeight: number
  baseHp: number
  baseAtk: number
  baseDef: number
  baseSpd: number
  /** Au roster : élément, archétype et rareté viennent de lui, pas du formulaire. */
  inRoster: boolean
  element: CardElement | null
  archetype: CardArchetype
  set: { id: string; name: string }
}

// Routes
export const CARD_ROUTES = {
  sets: '/sets',
  cards: '/cards',
  collection: (userId: string) => `/users/${userId}/collection`,
  recycle: '/collection/recycle',
  recycleAll: '/collection/recycle-all',
  admin: {
    sets: '/admin/sets',
    set: (id: string) => `/admin/sets/${id}`,
    cards: '/admin/cards',
    card: (id: string) => `/admin/cards/${id}`,
    cardImage: (id: string) => `/admin/cards/${id}/image`,
  },
} as const
