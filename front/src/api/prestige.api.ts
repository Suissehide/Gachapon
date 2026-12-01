import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpErrorFromServer } from '../libs/httpErrorHandler.ts'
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
  freeTokens: number
  tokenBlocker: PrestigeBlocker | null
}

export async function getPrestigeStatus(): Promise<PrestigeStatus> {
  const res = await fetchWithAuth(`${apiUrl}/prestige`)
  if (!res.ok) {
    await handleHttpErrorFromServer(res, {}, i18n.t('prestige:apiTitle'))
  }
  return res.json()
}

export async function prestige(body: {
  username: string
  useFreeToken: boolean
}): Promise<PrestigeStatus> {
  const res = await fetchWithAuth(`${apiUrl}/prestige`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (!res.ok) {
    // 400 (pseudo) et 409 (blocage) : messages du catalogue serveur.
    const title = i18n.t('prestige:apiTitle')
    await handleHttpErrorFromServer(res, { 400: title, 409: title }, title)
  }
  return res.json()
}

export async function ackPrestigeGiftNotice(): Promise<void> {
  const res = await fetchWithAuth(`${apiUrl}/prestige/gift-notice/ack`, {
    method: 'POST',
  })
  if (!res.ok) {
    await handleHttpErrorFromServer(res, {}, i18n.t('prestige:apiTitle'))
  }
}

export const getPrestigeLeaderboard = LeaderboardApi.getPrestige
