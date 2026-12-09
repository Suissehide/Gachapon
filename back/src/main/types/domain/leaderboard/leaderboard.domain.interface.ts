// Leaderboard domain — shapes the 3 ranking endpoints (collectors, teams, combat).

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
  legendaries: number
}

export type TeamEntry = {
  rank: number
  team: { id: string; name: string; slug: string; memberCount: number }
  cardPercentage: number
  variantPercentage: number
  pullsTotal: number
}

export type CombatEntry = {
  rank: number
  user: LeaderboardUserMini
  palier: number
  /** Dernier étage franchi, « 6-7 » ; null sans progression. */
  stage: string | null
  maxPalier: number
  combatPower: number
}

export type PrestigeEntry = {
  rank: number
  user: LeaderboardUserMini
  prestigeRank: number
}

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
  getCollectorsLeaderboard(
    currentUserId: string,
    page: number,
    sort?: LeaderboardSort,
  ): Promise<LeaderboardResponse<CollectorEntry>>
  getTeamsLeaderboard(
    currentUserId: string,
    page: number,
  ): Promise<LeaderboardResponse<TeamEntry>>
  getCombatLeaderboard(
    currentUserId: string,
    page: number,
    sort?: LeaderboardSort,
  ): Promise<LeaderboardResponse<CombatEntry>>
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
