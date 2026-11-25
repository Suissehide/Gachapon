/**
 * Géométrie du plateau hexagonal, en coordonnées axiales (q, r).
 * Fonctions pures, sans notion de plateau : c'est l'appelant qui dit quelles
 * cases sont praticables.
 */
export type Cell = { q: number; r: number }

export const cellKey = (c: Cell): string => `${c.q},${c.r}`

export const sameCell = (a: Cell, b: Cell): boolean =>
  a.q === b.q && a.r === b.r

export function hexDistance(a: Cell, b: Cell): number {
  const dq = a.q - b.q
  const dr = a.r - b.r
  return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2
}

/** Ordre fixe : le parcours en largeur s'y appuie pour rester déterministe. */
const NEIGHBOR_OFFSETS: readonly Cell[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

export const hexNeighbors = (c: Cell): Cell[] =>
  NEIGHBOR_OFFSETS.map((o) => ({ q: c.q + o.q, r: c.r + o.r }))

/**
 * Première case d'un plus court chemin de `from` vers la case-but la plus
 * proche. `null` si `from` est déjà un but ou si aucun but n'est atteignable.
 * `from` n'a pas à être praticable ; toutes les autres cases traversées, but
 * compris, doivent l'être.
 */
export function firstStepToward(
  from: Cell,
  isGoal: (c: Cell) => boolean,
  isWalkable: (c: Cell) => boolean,
): Cell | null {
  if (isGoal(from)) {
    return null
  }
  const seen = new Set([cellKey(from)])
  // File du parcours en largeur ; chaque case porte le premier pas qui y a
  // mené (`null` pour la case de départ).
  const queue: { at: Cell; first: Cell | null }[] = [{ at: from, first: null }]
  for (const { at, first } of queue) {
    if (first && isGoal(at)) {
      return first
    }
    const open = hexNeighbors(at).filter(
      (n) => !seen.has(cellKey(n)) && isWalkable(n),
    )
    for (const n of open) {
      seen.add(cellKey(n))
      queue.push({ at: n, first: first ?? n })
    }
  }
  return null
}
