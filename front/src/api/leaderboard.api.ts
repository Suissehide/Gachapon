import { apiUrl } from '../constants/config.constant.ts'
import type {
  CollectorEntry,
  CombatEntry,
  LeaderboardResponse,
  LeaderboardSort,
  PrestigeEntry,
  PrestigeTier,
  TeamEntry,
} from '../constants/leaderboard.constant.ts'
import { LEADERBOARD_ROUTES } from '../constants/leaderboard.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export type {
  CollectorEntry,
  CombatEntry,
  LeaderboardResponse,
  LeaderboardSort,
  PrestigeEntry,
  PrestigeTier,
  TeamEntry,
}

async function getJson<T>(path: string, errorMsg: string): Promise<T> {
  const res = await fetchWithAuth(`${apiUrl}${path}`)
  if (!res.ok) {
    handleHttpError(res, {}, errorMsg)
  }
  return res.json()
}

/** `&prestige=N` quand un rang de prestige filtre la liste, rien sinon. */
const prestigeParam = (prestige: number | null) =>
  prestige === null ? '' : `&prestige=${prestige}`

export const LeaderboardApi = {
  getCollectors: (
    page: number,
    sort: LeaderboardSort,
    prestige: number | null = null,
  ) =>
    getJson<LeaderboardResponse<CollectorEntry>>(
      `${LEADERBOARD_ROUTES.collectors}?page=${page}&sort=${sort}${prestigeParam(prestige)}`,
      i18n.t('leaderboard:apiTitles.operations.loadCollectors'),
    ),
  getTeams: (page: number) =>
    getJson<LeaderboardResponse<TeamEntry>>(
      `${LEADERBOARD_ROUTES.teams}?page=${page}`,
      i18n.t('leaderboard:apiTitles.operations.loadTeams'),
    ),
  getCombat: (
    page: number,
    sort: LeaderboardSort,
    prestige: number | null = null,
  ) =>
    getJson<LeaderboardResponse<CombatEntry>>(
      `${LEADERBOARD_ROUTES.combat}?page=${page}&sort=${sort}${prestigeParam(prestige)}`,
      i18n.t('leaderboard:apiTitles.operations.loadCombat'),
    ),
  getPrestige: (page: number) =>
    getJson<LeaderboardResponse<PrestigeEntry>>(
      `${LEADERBOARD_ROUTES.prestige}?page=${page}`,
      i18n.t('leaderboard:apiTitles.operations.loadPrestige'),
    ),
}
