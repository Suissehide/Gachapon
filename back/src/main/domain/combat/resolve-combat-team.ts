import { CAMPAIGN_TEAM_KEY, type CombatTeamKey } from './combat-team-keys'

/** `cells` est la valeur brute de la colonne : jamais validée ici. */
export type CombatTeamRow = { userCardIds: string[]; cells?: unknown } | null

export type ResolvedTeamIds = {
  userCardIds: string[]
  /** Placement brut de la ligne retenue, `null` si elle n'en porte pas. */
  cells: unknown
  /** Vrai quand le mode n'a pas d'équipe à lui et joue celle de la campagne. */
  inherited: boolean
}

/**
 * La règle de repli, isolée de toute base de données pour être testable seule.
 *
 * Un mode n'existe qu'à partir du moment où on y a édité une équipe ; tant
 * qu'il n'en a pas, il joue celle de la campagne. La campagne, elle, est la
 * racine : elle n'hérite de personne, et une campagne vide reste vide plutôt
 * que de se déclarer héritée.
 */
export function pickTeam(
  key: CombatTeamKey,
  modeRow: CombatTeamRow,
  campaignRow: CombatTeamRow,
): ResolvedTeamIds {
  if (modeRow && modeRow.userCardIds.length > 0) {
    return {
      userCardIds: modeRow.userCardIds,
      cells: modeRow.cells ?? null,
      inherited: false,
    }
  }
  if (key === CAMPAIGN_TEAM_KEY) {
    return { userCardIds: [], cells: null, inherited: false }
  }
  return {
    userCardIds: campaignRow?.userCardIds ?? [],
    cells: campaignRow?.cells ?? null,
    inherited: true,
  }
}

/**
 * L'équipe sans une de ses cartes, sa case partie avec elle. `null` si la
 * carte n'en faisait pas partie. Un placement qui ne comptait pas une case
 * par carte est annulé plutôt que décalé au hasard.
 */
export function withoutCard(
  row: { userCardIds: string[]; cells?: unknown },
  userCardId: string,
): { userCardIds: string[]; cells: unknown[] | null } | null {
  const at = row.userCardIds.indexOf(userCardId)
  if (at === -1) {
    return null
  }
  const aligned =
    Array.isArray(row.cells) && row.cells.length === row.userCardIds.length
  return {
    userCardIds: row.userCardIds.filter((_, i) => i !== at),
    cells: aligned ? (row.cells as unknown[]).filter((_, i) => i !== at) : null,
  }
}
