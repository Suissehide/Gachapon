import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import { DEFAULT_BOARD } from './board'
import { type Cell, cellKey } from './hex'

/** Les archétypes qui se battent au contact : ils ouvrent la formation. */
const MELEE: ReadonlySet<CardArchetype> = new Set([
  'TANK',
  'FIGHTER',
  'BALANCED',
  'ASSASSIN',
])

/** Colonnes du camp A, du front vers le fond. */
const COLUMNS = [-1, -2, -3]

/** Les cases d'une colonne de déploiement, les plus centrales d'abord. */
function column(q: number): Cell[] {
  const cells = DEFAULT_BOARD.deployA.filter((c) => c.q === q)
  const middle = cells.reduce((sum, c) => sum + c.r, 0) / cells.length
  return [...cells].sort(
    (a, b) => Math.abs(a.r - middle) - Math.abs(b.r - middle) || a.r - b.r,
  )
}

/**
 * Le placement d'une équipe qui n'en a pas choisi : la mêlée sur la colonne
 * de front, les autres derrière, en partant du centre. Une colonne pleine
 * déborde vers le fond, puis vers l'avant.
 */
export function defaultFormation(archetypes: readonly CardArchetype[]): Cell[] {
  const taken = new Set<string>()
  return archetypes.map((archetype) => {
    const from = MELEE.has(archetype) ? 0 : 1
    const order = [...COLUMNS.slice(from), ...COLUMNS.slice(0, from).reverse()]
    const cell = order
      .flatMap(column)
      .find((candidate) => !taken.has(cellKey(candidate)))
    if (!cell) {
      throw new Error('Équipe plus grande que la zone de déploiement')
    }
    taken.add(cellKey(cell))
    return cell
  })
}

const isCell = (value: unknown): value is Cell =>
  typeof value === 'object' &&
  value !== null &&
  Number.isInteger((value as Cell).q) &&
  Number.isInteger((value as Cell).r)

/** Ce qui cloche dans un placement de `size` cartes, ou `null` s'il est bon. */
export function formationProblem(cells: unknown, size: number): string | null {
  if (!Array.isArray(cells) || cells.length !== size) {
    return 'une case par carte attendue'
  }
  if (!cells.every(isCell)) {
    return 'case mal formée'
  }
  const deploy = new Set(DEFAULT_BOARD.deployA.map(cellKey))
  if (!cells.every((c) => deploy.has(cellKey(c)))) {
    return 'case hors de la zone de déploiement'
  }
  return new Set(cells.map(cellKey)).size === size ? null : 'case en double'
}

/** Le placement enregistré s'il tient encore, le placement par défaut sinon. */
export function resolveFormation(
  cells: unknown,
  archetypes: readonly CardArchetype[],
): Cell[] {
  return formationProblem(cells, archetypes.length) === null
    ? (cells as Cell[]).map(({ q, r }) => ({ q, r }))
    : defaultFormation(archetypes)
}

/** La même case vue de l'autre camp : le plateau est symétrique par le centre. */
export const mirror = (cell: Cell): Cell => ({ q: -cell.q, r: -cell.r })
