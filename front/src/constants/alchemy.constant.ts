import type { UnlockedAchievement } from './achievements.constant.ts'
import type {
  CardArchetype,
  CardElement,
  CardRarity,
  CardVariant,
} from './card.constant.ts'

/** Rareté de départ d'un cran (LEGENDARY exclue). */
export type AlchemyFromRarity = Exclude<CardRarity, 'LEGENDARY'>

export const ALCHEMY_FROM_RARITIES: AlchemyFromRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
]

/** Pile de doublons candidate : `available` = quantity − 1, moins la réserve
 *  d'ascension (`reserve` doublons) quand le joueur l'a activée. */
export type AlchemyStack = {
  userCardId: string
  cardId: string
  name: string
  imageUrl: string | null
  rarity: CardRarity
  element: CardElement | null
  setName: string
  archetype: CardArchetype
  palier: number
  reserved: boolean
  reserve: number
  available: number
}

// Littéraux complets : Tailwind ne voit pas les classes construites.
export const ALCHEMY_RARITY_BG: Record<CardRarity, string> = {
  COMMON: 'bg-rarity-common',
  UNCOMMON: 'bg-rarity-uncommon',
  RARE: 'bg-rarity-rare',
  EPIC: 'bg-rarity-epic',
  LEGENDARY: 'bg-rarity-legendary',
}

export type AlchemyPick = { userCardId: string; amount: number }

export type AlchemyTier = {
  fromRarity: AlchemyFromRarity
  toRarity: CardRarity
  cost: number
  candidates: AlchemyStack[]
  maxTransmutations: number
}

/** Plafond d'un appel (miroir du back). */
export const ALCHEMY_MAX_COUNT = 100

/** Au-delà, un récap remplace le reveal carte par carte. */
export const ALCHEMY_REVEAL_LIMIT = 10

/** Sélection gloutonne : piles les plus fournies d'abord ; null si impossible
 *  (miroir de `suggestIngredients` côté back). */
export function suggestPicks(
  stacks: AlchemyStack[],
  need: number,
): AlchemyPick[] | null {
  const picks: AlchemyPick[] = []
  for (const s of [...stacks].sort((a, b) => b.available - a.available)) {
    const take = Math.min(need, s.available)
    if (take > 0) {
      picks.push({ userCardId: s.userCardId, amount: take })
      need -= take
    }
  }
  return need === 0 ? picks : null
}

export type AlchemyBoard = { tiers: AlchemyTier[]; locked: boolean }

export type TransmutedCard = {
  card: {
    id: string
    name: string
    imageUrl: string | null
    rarity: CardRarity
    element: CardElement | null
    archetype: CardArchetype
    variant: CardVariant
    set: { id: string; name: string }
  }
  isNew: boolean
}

export type TransmuteResult = {
  results: TransmutedCard[]
  unlockedAchievements: UnlockedAchievement[]
}

export const ALCHEMY_ROUTES = {
  board: '/alchemy',
  transmute: '/alchemy/transmute',
  reserve: '/alchemy/reserve',
} as const
