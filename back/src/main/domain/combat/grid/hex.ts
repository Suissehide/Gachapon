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

/** Case visitée : sa distance au départ et les premiers pas qui y mènent. */
type Visit = { at: Cell; dist: number; firsts: Set<number> }

function expand(
  node: Visit,
  visits: Map<string, Visit>,
  queue: Visit[],
  isWalkable: (c: Cell) => boolean,
): void {
  for (const n of hexNeighbors(node.at)) {
    const key = cellKey(n)
    const known = visits.get(key)
    if (known) {
      // Autre plus court chemin vers la même case : on cumule ses premiers pas.
      if (known.dist === node.dist + 1) {
        for (const first of node.firsts) {
          known.firsts.add(first)
        }
      }
    } else if (isWalkable(n)) {
      const next = { at: n, dist: node.dist + 1, firsts: new Set(node.firsts) }
      visits.set(key, next)
      queue.push(next)
    }
  }
}

/**
 * Tous les premiers pas possibles depuis `from` sur un plus court chemin vers
 * une case-but la plus proche, dans l'ordre de `hexNeighbors`. Vide si `from`
 * est déjà un but ou si aucun but n'est atteignable. `from` n'a pas à être
 * praticable ; toutes les autres cases traversées, but compris, doivent l'être.
 *
 * C'est à l'appelant de départager : choisir toujours le premier favoriserait
 * une direction du plateau.
 */
export function firstStepsToward(
  from: Cell,
  isGoal: (c: Cell) => boolean,
  isWalkable: (c: Cell) => boolean,
): Cell[] {
  if (isGoal(from)) {
    return []
  }
  const neighbors = hexNeighbors(from)
  const visits = new Map<string, Visit>([
    [cellKey(from), { at: from, dist: 0, firsts: new Set() }],
  ])
  const queue: Visit[] = []
  neighbors.forEach((n, i) => {
    if (isWalkable(n)) {
      const visit = { at: n, dist: 1, firsts: new Set([i]) }
      visits.set(cellKey(n), visit)
      queue.push(visit)
    }
  })
  // Parcours en largeur ; dès qu'un but est trouvé, on finit son niveau sans
  // aller plus loin.
  let goalDist = Number.POSITIVE_INFINITY
  const firsts = new Set<number>()
  for (const node of queue) {
    if (node.dist > goalDist) {
      break
    }
    if (isGoal(node.at)) {
      goalDist = node.dist
      for (const first of node.firsts) {
        firsts.add(first)
      }
    } else if (goalDist === Number.POSITIVE_INFINITY) {
      expand(node, visits, queue, isWalkable)
    }
  }
  return neighbors.filter((_, i) => firsts.has(i))
}

/** Arrondit des coordonnées axiales fractionnaires à la case la plus proche. */
function roundCell(q: number, r: number): Cell {
  const y = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  const ry = Math.round(y)
  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  // La coordonnée la plus éloignée de son arrondi est recalculée des deux
  // autres, pour que la somme cube reste nulle.
  if (dq > dr && dq > Math.abs(ry - y)) {
    rq = -rr - ry
  } else if (dr > Math.abs(ry - y)) {
    rr = -rq - ry
  }
  // `+ 0` : jamais de zéro négatif dans une case.
  return { q: rq + 0, r: rr + 0 }
}

/**
 * Les `length` cases de la droite partant de `from` (exclu) vers `toward`,
 * prolongée au-delà s'il le faut. Quand la droite passe exactement entre deux
 * cases, `sideRoll` (dans [0, 1[) choisit le côté, le même pour tout le tracé.
 */
export function hexLine(
  from: Cell,
  toward: Cell,
  length: number,
  sideRoll: number,
): Cell[] {
  const distance = hexDistance(from, toward)
  const nudge = sideRoll < 0.5 ? 1e-6 : -1e-6
  const line: Cell[] = []
  for (let i = 1; i <= length; i++) {
    const t = i / distance
    line.push(
      roundCell(
        from.q + (toward.q - from.q) * t + nudge,
        from.r + (toward.r - from.r) * t + 2 * nudge,
      ),
    )
  }
  return line
}

/** Centre d'une case dans le plan. */
const center = (c: Cell) => ({ x: c.q + c.r / 2, y: (c.r * Math.sqrt(3)) / 2 })

const COS_30 = Math.sqrt(3) / 2
const ANGLE_TOLERANCE = 1e-9

/**
 * Les cases à `length` ou moins de `from` dont le centre est à 30° ou moins de
 * la direction de `toward` : un cône de 60°.
 */
export function hexCone(from: Cell, toward: Cell, length: number): Cell[] {
  const origin = center(from)
  const aim = center(toward)
  const ax = aim.x - origin.x
  const ay = aim.y - origin.y
  const cone: Cell[] = []
  for (let dq = -length; dq <= length; dq++) {
    for (let dr = -length; dr <= length; dr++) {
      const cell = { q: from.q + dq, r: from.r + dr }
      const distance = hexDistance(from, cell)
      if (distance < 1 || distance > length) {
        continue
      }
      const at = center(cell)
      const cx = at.x - origin.x
      const cy = at.y - origin.y
      const cos =
        (ax * cx + ay * cy) / (Math.hypot(ax, ay) * Math.hypot(cx, cy))
      if (cos >= COS_30 - ANGLE_TOLERANCE) {
        cone.push(cell)
      }
    }
  }
  return cone
}
