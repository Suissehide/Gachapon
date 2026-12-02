import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export type BulkRewardBody = {
  target: 'ALL' | { userIds: string[] }
  reward: {
    tokens?: number
    dust?: number
    xp?: number
    gold?: number
    energy?: number
    cardRarity?: string
  }
  labelFr?: string
  labelEn?: string
}

export const AdminRewardsApi = {
  sendBulk: async (body: BulkRewardBody): Promise<{ count: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/admin/rewards/bulk`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('admin:apiTitles.rewards.send'))
    }
    return res.json()
  },
}
