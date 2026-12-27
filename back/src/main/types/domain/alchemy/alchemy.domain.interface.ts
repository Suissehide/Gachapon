import type {
  CardArchetype,
  CardElement,
  CardRarity,
  CardVariant,
} from '../../../../generated/client'
import type { UnlockedAchievement } from '../../../domain/achievements/events.types'

/** Rareté de départ d'un cran (LEGENDARY exclue). */
export type AlchemyFromRarity = Exclude<CardRarity, 'LEGENDARY'>

/** Pile de doublons candidate : `available` = exemplaires que le chaudron
 *  peut prendre (usableCopies), selon la protection choisie. */
export type AlchemyStack = {
  userCardId: string
  cardId: string
  name: string
  imageUrl: string | null
  rarity: CardRarity
  element: CardElement | null
  /** Nom localisé du set (client Prisma étendu). */
  setName: string
  archetype: CardArchetype
  palier: number
  reserved: boolean
  /** Doublons qu'il faut encore pour les ascensions restantes. */
  reserve: number
  available: number
}

export type AlchemyPick = { userCardId: string; amount: number }

export type AlchemyTier = {
  fromRarity: AlchemyFromRarity
  toRarity: CardRarity
  cost: number
  candidates: AlchemyStack[]
  maxTransmutations: number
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
  /** Une entrée par transmutation, dans l'ordre du tirage. */
  results: TransmutedCard[]
  unlockedAchievements: UnlockedAchievement[]
}

export interface IAlchemyDomain {
  board(userId: string): Promise<AlchemyBoard>
  transmute(
    userId: string,
    fromRarity: AlchemyFromRarity,
    picks: AlchemyPick[],
    count: number,
  ): Promise<TransmuteResult>
  setReserve(
    userId: string,
    userCardId: string,
    reserved: boolean,
  ): Promise<void>
}
