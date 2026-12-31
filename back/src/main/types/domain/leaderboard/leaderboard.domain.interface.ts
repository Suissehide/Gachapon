// Leaderboard domain — shapes the 3 ranking endpoints (collectors, teams, combat).

import type { CardRarity, CardVariant } from '../../../../generated/client'
import type { TowerElement } from '../../../domain/tower/tower-slots'

export type LeaderboardUserMini = {
  id: string
  username: string
  level: number
  avatar: string | null
  prestigeRank: number
}

export type CollectorEntry = {
  rank: number
  user: LeaderboardUserMini
  cardPercentage: number // 0..100 integer
  variantPercentage: number // 0..100 integer
  pulls: number
  /** Tirages depuis le dernier prestige ; égal à `pulls` sans prestige. */
  pullsThisPrestige: number
  legendaries: number
}

export type TeamEntry = {
  rank: number
  team: { id: string; name: string; slug: string; memberCount: number }
  cardPercentage: number
  variantPercentage: number
  pullsTotal: number
}

/** Une tour d'un classé : `highestFloor` à 0 quand il n'y est jamais monté. */
export type CombatEntryTower = {
  element: TowerElement
  highestFloor: number
  totalFloors: number
}

/** Une carte de l'équipe de campagne, réduite à ce que la vignette affiche. */
export type CombatEntryCard = {
  userCardId: string
  name: string
  imageUrl: string | null
  rarity: CardRarity
  variant: CardVariant
  level: number
}

export type CombatEntry = {
  rank: number
  user: LeaderboardUserMini
  palier: number
  /** Dernier étage franchi, « 6-7 » ; null sans progression. */
  stage: string | null
  maxPalier: number
  /** Les quatre tours, toujours dans le même ordre. */
  towers: CombatEntryTower[]
  combatPower: number
  /** Équipe de campagne, dans l'ordre où elle est alignée. */
  teamCards: CombatEntryCard[]
}

export type PrestigeEntry = {
  rank: number
  user: LeaderboardUserMini
  prestigeRank: number
}

/** Effectif d'un rang de prestige parmi les classés (0 = sans prestige). */
export type PrestigeTier = { prestigeRank: number; count: number }

export type LeaderboardResponse<E> = {
  entries: E[]
  currentUserEntry: E | null
  /** Nombre total de classés, pas seulement la page renvoyée dans `entries`. */
  totalCount: number
  /** Page renvoyée (base 1) et taille de page — de quoi paginer côté front. */
  page: number
  pageSize: number
  /** Set only by the teams endpoint — lets the front highlight "my team"
   *  even when it's in the top entries (no other way to know). */
  currentUserTeamId?: string | null
  /**
   * Collectionneurs et Combats : combien de classés à chaque rang de prestige,
   * du plus haut au plus bas — sur TOUT le classement, filtre ou pas. De quoi
   * dessiner la répartition et situer un rang filtré dans le classement global.
   */
  prestigeTiers?: PrestigeTier[]
}

/** Collectionneurs et Combats : la répartition par prestige est toujours là. */
export type PrestigeLeaderboardResponse<E> = LeaderboardResponse<E> & {
  prestigeTiers: PrestigeTier[]
}

export const LEADERBOARD_PAGE_SIZE = 10

/**
 * Ordre des classements Collectionneurs et Combats. `progress` : le barème
 * historique (collection, ou palier puis force). `prestige` : le rang de
 * prestige d'abord, le barème historique ensuite — on compare la collection
 * (ou le combat) entre joueurs du même niveau de prestige.
 */
export const LEADERBOARD_SORTS = ['progress', 'prestige'] as const
export type LeaderboardSort = (typeof LEADERBOARD_SORTS)[number]

export interface ILeaderboardDomain {
  /**
   * `prestige` : ne garder que les classés de ce rang de prestige. Le filtre
   * impose l'ordre « prestige d'abord » et les rangs restent ceux du
   * classement complet (le 1er du prestige 1 est 8e s'il y a 7 joueurs
   * au-dessus).
   */
  getCollectorsLeaderboard(
    currentUserId: string,
    page: number,
    sort?: LeaderboardSort,
    prestige?: number,
  ): Promise<PrestigeLeaderboardResponse<CollectorEntry>>
  getTeamsLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<TeamEntry>>
  /** `prestige` : même filtre que pour les Collectionneurs. */
  getCombatLeaderboard(
    currentUserId: string,
    page: number,
    sort?: LeaderboardSort,
    prestige?: number,
  ): Promise<PrestigeLeaderboardResponse<CombatEntry>>
  getPrestigeLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<PrestigeEntry>>
  /**
   * Rang de l'équipe dans le classement d'équipes ci-dessus — même barème,
   * même tri, jamais un second classement. `null` si l'équipe n'existe plus.
   */
  getTeamRank(teamId: string): Promise<number | null>
}
