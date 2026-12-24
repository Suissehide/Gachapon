import { apiUrl } from '../constants/config.constant.ts'
import {
  MACHINE_ROUTES,
  type MachinesState,
} from '../constants/machines.constant.ts'
import i18n from '../i18n/index.ts'
import {
  handleHttpError,
  handleHttpErrorFromServer,
} from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export const MachinesApi = {
  get: async (): Promise<MachinesState> => {
    const res = await fetchWithAuth(`${apiUrl}${MACHINE_ROUTES.list}`)
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('machines:apiTitles.load'))
    }
    return res.json()
  },

  select: async (code: string | null): Promise<{ selected: string | null }> => {
    const res = await fetchWithAuth(`${apiUrl}${MACHINE_ROUTES.selected}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    })
    if (!res.ok) {
      // 403 (machine verrouillée) : message du catalogue serveur.
      const title = i18n.t('machines:apiTitles.select')
      await handleHttpErrorFromServer(res, { 403: title }, title)
    }
    return res.json()
  },

  markSeen: async (): Promise<void> => {
    const res = await fetchWithAuth(`${apiUrl}${MACHINE_ROUTES.seen}`, {
      method: 'POST',
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('machines:apiTitles.load'))
    }
  },
}
