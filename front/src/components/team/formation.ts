// Le placement par défaut d'une équipe, à l'identique du serveur
// (back/src/main/domain/combat/grid/formation.ts). Les cas de
// `__fixtures__/formations.json`, écrits par le serveur, tiennent les deux
// d'accord.
import type { GridCell } from '../../api/combat.api.ts'
import type { CardArchetype } from '../../constants/card.constant.ts'

const RADIUS = 3

export const cellKey = (cell: GridCell): string => `${cell.q},${cell.r}`

const distanceToCenter = ({ q, r }: GridCell): number =>
  (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2

/** Les cases du camp du joueur : la moitié gauche du plateau. */
export const DEPLOY_CELLS: GridCell[] = []
for (let q = -RADIUS; q < 0; q++) {
  for (let r = -RADIUS; r <= RADIUS; r++) {
    if (distanceToCenter({ q, r }) <= RADIUS) {
      DEPLOY_CELLS.push({ q, r })
    }
  }
}

/** Les archétypes qui se battent au contact : ils ouvrent la formation. */
const MELEE: ReadonlySet<CardArchetype> = new Set([
  'TANK',
  'FIGHTER',
  'BALANCED',
  'ASSASSIN',
])

/** Colonnes du camp, du front vers le fond. */
const COLUMNS = [-1, -2, -3]

/** Les cases d'une colonne, les plus centrales d'abord. */
function column(q: number): GridCell[] {
  const cells = DEPLOY_CELLS.filter((c) => c.q === q)
  const middle = cells.reduce((sum, c) => sum + c.r, 0) / cells.length
  return [...cells].sort(
    (a, b) => Math.abs(a.r - middle) - Math.abs(b.r - middle) || a.r - b.r,
  )
}

/**
 * La case d'une carte qui rejoint l'équipe : la mêlée sur la colonne de
 * front, les autres derrière, en partant du centre. Une colonne pleine déborde
 * vers le fond, puis vers l'avant. `null` si le camp est plein.
 */
export function defaultCellFor(
  archetype: CardArchetype,
  taken: readonly GridCell[],
): GridCell | null {
  const occupied = new Set(taken.map(cellKey))
  const from = MELEE.has(archetype) ? 0 : 1
  const order = [...COLUMNS.slice(from), ...COLUMNS.slice(0, from).reverse()]
  return (
    order.flatMap(column).find((cell) => !occupied.has(cellKey(cell))) ?? null
  )
}

/** Le placement d'une équipe qui n'en a pas choisi, carte après carte. */
export function defaultFormation(
  archetypes: readonly CardArchetype[],
): GridCell[] {
  const cells: GridCell[] = []
  for (const archetype of archetypes) {
    const cell = defaultCellFor(archetype, cells)
    if (cell) {
      cells.push(cell)
    }
  }
  return cells
}
