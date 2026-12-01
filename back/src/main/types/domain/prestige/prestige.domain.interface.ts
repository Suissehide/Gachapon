import type { PrestigeBlocker } from '../../../domain/prestige/prestige-rules'

/** `points` : points de compétence accordés par le rang actuel. */
export type PrestigeStatus = {
  rank: number
  points: number
  pointsPerRank: number
  blocker: PrestigeBlocker | null
  /** Prestiges offerts encore disponibles. */
  freeTokens: number
  /** Obstacle restant en utilisant un prestige offert. */
  tokenBlocker: PrestigeBlocker | null
}

export interface IPrestigeDomain {
  status(userId: string): Promise<PrestigeStatus>
  /** Archive puis remet la progression à zéro ; 400 si le pseudo diffère, 409 si un obstacle reste. */
  prestige(
    userId: string,
    confirmUsername: string,
    useFreeToken?: boolean,
  ): Promise<PrestigeStatus>
  clearGiftNotice(userId: string): Promise<void>
}
