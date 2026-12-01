// L'équipe en cours d'édition : ses cartes, dans l'ordre, et la case de
// chacune. Toutes les fonctions rendent un nouveau brouillon.
import type { GridCell } from '../../api/combat.api.ts'
import type { CardArchetype } from '../../constants/card.constant.ts'
import {
  cellKey,
  DEPLOY_CELLS,
  defaultCellFor,
  defaultFormation,
} from './formation.ts'

/** Taille maximale d'une équipe : celle du serveur (`MAX_TEAM_SIZE`). */
export const MAX_TEAM_SIZE = 5

const DEPLOY_KEYS = new Set(DEPLOY_CELLS.map(cellKey))

export type TeamDraft = {
  ids: string[]
  /** Une case par identifiant de `ids`. */
  cells: Record<string, GridCell>
}

export function draftFromTeam(
  team: readonly { userCardId: string; cell: GridCell }[],
): TeamDraft {
  return {
    ids: team.map((u) => u.userCardId),
    cells: Object.fromEntries(team.map((u) => [u.userCardId, u.cell])),
  }
}

const cellsOf = (draft: TeamDraft): GridCell[] =>
  draft.ids.flatMap((id) => (draft.cells[id] ? [draft.cells[id]] : []))

/** Sans effet si l'équipe est pleine, si la carte y est déjà ou si le camp est plein. */
export function addCard(
  draft: TeamDraft,
  id: string,
  archetype: CardArchetype,
): TeamDraft {
  if (draft.ids.length >= MAX_TEAM_SIZE || draft.ids.includes(id)) {
    return draft
  }
  const cell = defaultCellFor(archetype, cellsOf(draft))
  return cell
    ? { ids: [...draft.ids, id], cells: { ...draft.cells, [id]: cell } }
    : draft
}

export function removeCard(draft: TeamDraft, id: string): TeamDraft {
  const { [id]: _removed, ...cells } = draft.cells
  return { ids: draft.ids.filter((other) => other !== id), cells }
}

/**
 * Pose la carte sur `to` : une case libre la reçoit, une case occupée échange
 * sa carte avec elle. Une case hors du camp du joueur ne change rien ;
 * `deploy` : les cases du camp sur un plateau qui n'est pas la plaine.
 */
export function moveCard(
  draft: TeamDraft,
  id: string,
  to: GridCell,
  deploy: ReadonlySet<string> = DEPLOY_KEYS,
): TeamDraft {
  const from = draft.cells[id]
  if (!(from && deploy.has(cellKey(to)))) {
    return draft
  }
  const occupant = draft.ids.find(
    (other) =>
      other !== id && cellKey(draft.cells[other] as GridCell) === cellKey(to),
  )
  return {
    ids: draft.ids,
    cells: {
      ...draft.cells,
      ...(occupant && { [occupant]: from }),
      [id]: { q: to.q, r: to.r },
    },
  }
}

/** Les cartes données, dans l'ordre, au placement par défaut. */
export function autoDraft(
  cards: readonly { id: string; archetype: CardArchetype }[],
): TeamDraft {
  const kept = cards.slice(0, MAX_TEAM_SIZE)
  const cells = defaultFormation(kept.map((c) => c.archetype))
  return {
    ids: kept.map((c) => c.id),
    cells: Object.fromEntries(kept.map((c, i) => [c.id, cells[i] as GridCell])),
  }
}

export function sameDraft(a: TeamDraft, b: TeamDraft): boolean {
  return (
    a.ids.length === b.ids.length &&
    a.ids.every(
      (id, i) =>
        id === b.ids[i] &&
        a.cells[id] !== undefined &&
        b.cells[id] !== undefined &&
        cellKey(a.cells[id]) === cellKey(b.cells[id]),
    )
  )
}

/** Le corps de l'enregistrement : `cells[i]` est la case de `userCardIds[i]`. */
export function draftPayload(draft: TeamDraft): {
  userCardIds: string[]
  cells: GridCell[]
} {
  return { userCardIds: draft.ids, cells: cellsOf(draft) }
}
