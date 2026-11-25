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

/**
 * `mirrored` parcourt les voisins dans l'ordre symétrique (par rapport au
 * centre) : deux camps qui se font face départagent alors leurs chemins de
 * la même façon, aucun n'est avantagé par l'ordre de parcours.
 */
export function hexNeighbors(c: Cell, mirrored = false): Cell[] {
  const sign = mirrored ? -1 : 1
  return NEIGHBOR_OFFSETS.map((o) => ({
    q: c.q + sign * o.q,
    r: c.r + sign * o.r,
  }))
}

/**
 * Première case d'un plus court chemin de `from` vers la case-but la plus
 * proche. `null` si `from` est déjà un but ou si aucun but n'est atteignable.
 * `from` n'a pas à être praticable ; toutes les autres cases traversées, but
 * compris, doivent l'être. `mirrored` : voir `hexNeighbors`.
 */
export function firstStepToward(
  from: Cell,
  isGoal: (c: Cell) => boolean,
  isWalkable: (c: Cell) => boolean,
  mirrored = false,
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
    const open = hexNeighbors(at, mirrored).filter(
      (n) => !seen.has(cellKey(n)) && isWalkable(n),
    )
    for (const n of open) {
      seen.add(cellKey(n))
      queue.push({ at: n, first: first ?? n })
    }
  }
  return null
}
