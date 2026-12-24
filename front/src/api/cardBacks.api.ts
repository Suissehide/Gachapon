import {
  CARD_BACK_ROUTES,
  type CardBacksState,
} from '../constants/cardBacks.constant.ts'
import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import {
  handleHttpError,
  handleHttpErrorFromServer,
} from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export const CardBacksApi = {
  get: async (): Promise<CardBacksState> => {
    const res = await fetchWithAuth(`${apiUrl}${CARD_BACK_ROUTES.list}`)
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('cardBacks:apiTitles.load'))
    }
    return res.json()
  },

  select: async (code: string | null): Promise<{ selected: string | null }> => {
    const res = await fetchWithAuth(`${apiUrl}${CARD_BACK_ROUTES.selected}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    if (!res.ok) {
      // 403 (dos verrouillé) : message du catalogue serveur.
      const title = i18n.t('cardBacks:apiTitles.select')
      await handleHttpErrorFromServer(res, { 403: title }, title)
    }
    return res.json()
  },

  markSeen: async (): Promise<void> => {
    const res = await fetchWithAuth(`${apiUrl}${CARD_BACK_ROUTES.seen}`, {
      method: 'POST',
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('cardBacks:apiTitles.load'))
    }
  },
}
