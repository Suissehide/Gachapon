import type {
  CardElement,
  CardRarity,
  CardVariant,
} from '../../../../../generated/client'

export type CollectorRankingRowWithLevel = {
  userId: string
  distinctCards: bigint
  totalVariants: bigint
  level: number
  prestigeRank: number
}

export type ActiveCardCounts = {
  total: number
  variantEligible: number
}

export type TeamForRanking = {
  id: string
  name: string
  slug: string
  memberCount: number
  memberIds: string[]
}

/** Le strict nécessaire au score d'équipe : cartes distinctes et vernis. */
export type UserCardForScoring = {
  cardId: string
  userId: string
  finishes: CardVariant[]
}

export type CombatTeamCardForPower = {
  userCardId: string
  level: number
  palier: number
  finishes: CardVariant[]
  /** Code de roster de la carte ; `null` : elle ne combat pas. */
  card: { code: string | null }
  equipmentBonuses: Record<string, number | undefined>[]
  /** Clés de set des pièces portées par cette carte — comptage par carte. */
  setKeys: string[]
}

export type CombatTeamCardForDisplay = {
  userCardId: string
  name: string
  /** Clé de stockage, pas encore une URL. */
  imageKey: string | null
  rarity: CardRarity
  variant: CardVariant
  level: number
}

export type PrestigeRankingRow = {
  id: string
  username: string
  level: number
  avatar: string | null
  prestigeRank: number
}

export interface ILeaderboardRepository {
  getPrestigeRanking(
    limit: number,
    offset: number,
  ): Promise<PrestigeRankingRow[]>
  getPrestigeRow(userId: string): Promise<PrestigeRankingRow | null>
  countPrestiged(): Promise<number>
  countPrestigedAhead(row: PrestigeRankingRow): Promise<number>
  countActiveCards(): Promise<ActiveCardCounts>
  /** `byPrestige` : rang de prestige d'abord, la collection ensuite. */
  /** `prestigeRank` : ne garder que les collectionneurs de ce rang. */
  getCollectorRankingWithLevel(
    limit: number,
    offset: number,
    byPrestige?: boolean,
    prestigeRank?: number,
  ): Promise<CollectorRankingRowWithLevel[]>
  getCurrentUserCollectorRow(
    userId: string,
  ): Promise<CollectorRankingRowWithLevel | null>
  /** Joueurs qui possèdent au moins une carte — ceux que le classement range. */
  /** Collectionneurs par rang de prestige, du plus haut au plus bas. */
  countCollectorsByPrestige(): Promise<
    { prestigeRank: number; count: number }[]
  >
  countCollectorsAhead(
    row: {
      userId: string
      distinctCards: number
      totalVariants: number
      prestigeRank: number
    },
    byPrestige?: boolean,
  ): Promise<number>
  countPullsByUsers(userIds: string[]): Promise<Map<string, number>>
  /** Tirages faits depuis le dernier prestige (tous, sans prestige). */
  countPullsSincePrestigeByUsers(
    userIds: string[],
  ): Promise<Map<string, number>>
  countLegendariesByUsers(userIds: string[]): Promise<Map<string, number>>
  getTeamsForRanking(): Promise<TeamForRanking[]>
  getTeamIdForUser(userId: string): Promise<string | null>
  getUserCardsByUserIds(userIds: string[]): Promise<UserCardForScoring[]>
  countCampaignStages(): Promise<number>
  getCampaignProgressByUsers(
    userIds: string[],
  ): Promise<Map<string, { highestChapter: number; highestIndex: number }>>
  /** Plus haut étage franchi par joueur, tour par tour. */
  getTowerFloorsByUsers(
    userIds: string[],
  ): Promise<Map<string, Map<CardElement, number>>>
  computePalierForProgress(
    progress: { highestChapter: number; highestIndex: number } | null,
    stagesOrdered: { chapter: number; index: number }[],
  ): number
  getActiveUserIds(): Promise<string[]>
  getCombatTeamCardsByUsers(
    userIds: string[],
  ): Promise<Map<string, CombatTeamCardForPower[]>>
  /** L'équipe de campagne telle qu'on l'affiche, dans l'ordre d'alignement. */
  getCampaignTeamsForDisplay(
    userIds: string[],
  ): Promise<Map<string, CombatTeamCardForDisplay[]>>
  getAllCampaignStagesOrdered(): Promise<{ chapter: number; index: number }[]>
}
