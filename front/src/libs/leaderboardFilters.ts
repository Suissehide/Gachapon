const KEY = 'gachapon.leaderboardFilters'

export type LeaderboardTab = 'collectors' | 'combat' | 'teams'
/** Onglets dont la liste se filtre par rang de prestige. */
export type TieredTab = Exclude<LeaderboardTab, 'teams'>

export type LeaderboardFilters = {
  tab: LeaderboardTab
  /** Rang de prestige affiché seul, par onglet ; `null` = tout le classement. */
  tiers: Record<TieredTab, number | null>
}

export const DEFAULT_LEADERBOARD_FILTERS: LeaderboardFilters = {
  tab: 'collectors',
  tiers: { collectors: null, combat: null },
}

const TABS: readonly LeaderboardTab[] = ['collectors', 'combat', 'teams']

const asTier = (value: unknown): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0
    ? value
    : null

/**
 * Onglet et filtre de prestige de la page Classement, retrouvés d'une visite
 * à l'autre. Le navigateur suffit : c'est une préférence d'affichage, pas une
 * donnée de jeu — elle ne suit pas le joueur d'un appareil à l'autre.
 *
 * Chaque accès est protégé : `localStorage` lève dans un contexte restreint
 * (navigation privée stricte, stockage bloqué), et la page doit s'afficher
 * quand même, avec les réglages par défaut. Une valeur abîmée ou d'une
 * ancienne forme retombe aussi sur le défaut, champ par champ.
 */
export function readLeaderboardFilters(): LeaderboardFilters {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) {
      return DEFAULT_LEADERBOARD_FILTERS
    }
    const parsed = JSON.parse(raw) as Partial<{
      tab: unknown
      tiers: Partial<Record<TieredTab, unknown>>
    }>
    return {
      tab: TABS.includes(parsed.tab as LeaderboardTab)
        ? (parsed.tab as LeaderboardTab)
        : DEFAULT_LEADERBOARD_FILTERS.tab,
      tiers: {
        collectors: asTier(parsed.tiers?.collectors),
        combat: asTier(parsed.tiers?.combat),
      },
    }
  } catch {
    return DEFAULT_LEADERBOARD_FILTERS
  }
}

export function writeLeaderboardFilters(filters: LeaderboardFilters): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(filters))
  } catch {
    /* stockage indisponible : les filtres reviendront au défaut, rien de grave */
  }
}
