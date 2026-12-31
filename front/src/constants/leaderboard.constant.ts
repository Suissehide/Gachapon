import type { TowerElement } from '../api/tower.api.ts'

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
  cardPercentage: number
  variantPercentage: number
  pulls: number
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

export type CombatEntry = {
  rank: number
  user: LeaderboardUserMini
  palier: number
  stage: string | null
  maxPalier: number
  /** Les quatre tours, toujours dans le même ordre. */
  towers: { element: TowerElement; highestFloor: number; totalFloors: number }[]
  combatPower: number
  /** Équipe de campagne, dans l'ordre où elle est alignée. */
  teamCards: {
    userCardId: string
    name: string
    imageUrl: string | null
    rarity: string
    variant: string
    level: number
  }[]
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
  /** Nombre total de classés, au-delà de la page renvoyée dans `entries`. */
  totalCount: number
  /** Page renvoyée (base 1) et taille de page, fixée par le serveur. */
  page: number
  pageSize: number
  /** Set only by the teams endpoint. */
  currentUserTeamId?: string | null
  /**
   * Collectionneurs et Combats : classés par rang de prestige, du plus haut
   * au plus bas, sur tout le classement (filtre ou pas).
   */
  prestigeTiers?: PrestigeTier[]
}

/**
 * Où commence un rang de prestige dans le classement « prestige d'abord » :
 * nombre de classés au-dessus, et effectif du rang (miroir du back).
 */
export function tierWindow(tiers: PrestigeTier[], prestigeRank: number) {
  let above = 0
  for (const t of tiers) {
    if (t.prestigeRank > prestigeRank) {
      above += t.count
    }
  }
  const count = tiers.find((t) => t.prestigeRank === prestigeRank)?.count ?? 0
  return { above, count }
}

/** « 6-7 · 57/150 » : l'étage parle au joueur, le compte situe sur la campagne. */
export function formatCampaignProgress(
  entry: Pick<CombatEntry, 'stage' | 'palier' | 'maxPalier'>,
): string {
  const count = `${entry.palier}/${entry.maxPalier}`
  return entry.stage ? `${entry.stage} · ${count}` : count
}

/**
 * Ordre des classements Collectionneurs et Combats (miroir du back) :
 * `progress` = barème historique, `prestige` = rang de prestige d'abord.
 */
export type LeaderboardSort = 'progress' | 'prestige'

export const LEADERBOARD_ROUTES = {
  collectors: '/leaderboard/collectors',
  teams: '/leaderboard/teams',
  combat: '/leaderboard/combat',
  prestige: '/leaderboard/prestige',
} as const
