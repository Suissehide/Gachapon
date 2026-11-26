import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'
import { LeaderboardApi } from './leaderboard.api.ts'

export type PrestigeBlocker =
  | 'LEVEL'
  | 'CAMPAIGN'
  | 'DUEL'
  | 'BET'
  | 'PENDING_REWARDS'

export type PrestigeStatus = {
  rank: number
  points: number
  pointsPerRank: number
  blocker: PrestigeBlocker | null
}

export async function getPrestigeStatus(): Promise<PrestigeStatus> {
  const res = await fetchWithAuth(`${apiUrl}/prestige`)
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('prestige:apiTitle'))
  }
  return res.json()
}

export async function prestige(username: string): Promise<PrestigeStatus> {
  const res = await fetchWithAuth(`${apiUrl}/prestige`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username }),
  })
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('prestige:apiTitle'))
  }
  return res.json()
}

export const getPrestigeLeaderboard = LeaderboardApi.getPrestige
