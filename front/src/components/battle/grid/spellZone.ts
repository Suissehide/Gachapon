import type { GridCell } from '../../../api/combat.api.ts'
import {
  type Cell,
  cellId,
  hexDist,
  type Side,
  toAxial,
  toOffset,
} from './replay.ts'

/** La forme d'un sort, telle que le moteur la lit (`back/…/grid/spell.ts`). */
export type SpellShape =
  | { type: 'LINE' | 'CONE'; length: number }
  | { type: 'RING'; radius: number }
  | { type: string }

type Piece = Cell & { id: string; side: Side; boss?: boolean }

/** Arrondit des coordonnées axiales fractionnaires à la case la plus proche. */
function roundCell(q: number, r: number): GridCell {
  const y = -q - r
  let rq = Math.round(q)
  let rr = Math.round(r)
  const ry = Math.round(y)
  const dq = Math.abs(rq - q)
  const dr = Math.abs(rr - r)
  if (dq > dr && dq > Math.abs(ry - y)) {
    rq = -rr - ry
  } else if (dr > Math.abs(ry - y)) {
    rr = -rq - ry
  }
  return { q: rq + 0, r: rr + 0 }
}

const axialDist = (a: GridCell, b: GridCell) =>
  (Math.abs(a.q - b.q) +
    Math.abs(a.r - b.r) +
    Math.abs(a.q - b.q + a.r - b.r)) /
  2

/** Copie de `hexLine` du moteur, côté fixé (le moteur le tire au sort). */
export function hexLine(from: GridCell, toward: GridCell, length: number) {
  const distance = axialDist(from, toward)
  const nudge = 1e-6
  return Array.from({ length }, (_, i) => {
    const t = (i + 1) / distance
    return roundCell(
      from.q + (toward.q - from.q) * t + nudge,
      from.r + (toward.r - from.r) * t + 2 * nudge,
    )
  })
}

const center = (c: GridCell) => ({
  x: c.q + c.r / 2,
  y: (c.r * Math.sqrt(3)) / 2,
})

/** Copie de `hexCone` du moteur : un cône de 60° vers `toward`. */
export function hexCone(from: GridCell, toward: GridCell, length: number) {
  const origin = center(from)
  const aim = center(toward)
  const ax = aim.x - origin.x
  const ay = aim.y - origin.y
  const cone: GridCell[] = []
  for (let dq = -length; dq <= length; dq++) {
    for (let dr = -length; dr <= length; dr++) {
      const cell = { q: from.q + dq, r: from.r + dr }
      const distance = axialDist(from, cell)
      if (distance < 1 || distance > length) {
        continue
      }
      const at = center(cell)
      const cx = at.x - origin.x
      const cy = at.y - origin.y
      const cos =
        (ax * cx + ay * cy) / (Math.hypot(ax, ay) * Math.hypot(cx, cy))
      if (cos >= Math.sqrt(3) / 2 - 1e-9) {
        cone.push(cell)
      }
    }
  }
  return cone
}

/**
 * Ce que le sort de `caster` couvrirait depuis sa case : `reach`, les cases à
 * portée d'attaque ; `zone`, celles du sort. Une forme visée part de
 * l'ennemi le plus proche, celui qu'il irait chercher.
 */
export function spellZone(
  caster: Piece,
  range: number,
  shape: SpellShape,
  pieces: Piece[],
  board: Cell[],
): { reach: Set<string>; zone: Set<string> } {
  const onBoard = new Set(board.map(cellId))
  const ids = (cells: Cell[]) =>
    new Set(cells.map(cellId).filter((id) => onBoard.has(id)))
  const enemies = pieces.filter((p) => p.side !== caster.side)
  const allies = pieces.filter((p) => p.side === caster.side)
  const byDist = (list: Piece[]) =>
    [...list].sort((a, b) => hexDist(caster, a) - hexDist(caster, b))
  const target = byDist(enemies)[0]
  const from = toAxial(caster)
  const aim = target && toAxial(target)

  const zoneCells = (): Cell[] => {
    switch (shape.type) {
      case 'TARGET':
        return target ? [target] : []
      case 'TARGET_ADJACENT':
        return target ? board.filter((c) => hexDist(c, target) <= 1) : []
      case 'LINE':
        return aim && 'length' in shape
          ? hexLine(from, aim, shape.length).map(toOffset)
          : []
      case 'CONE':
        return aim && 'length' in shape
          ? hexCone(from, aim, shape.length).map(toOffset)
          : []
      case 'RING':
        return 'radius' in shape
          ? board.filter((c) => {
              const d = hexDist(c, caster)
              return d > 0 && d <= shape.radius
            })
          : []
      case 'FARTHEST_ENEMY':
        return byDist(enemies).slice(-1)
      case 'WEAKEST_ENEMY':
      case 'ALL_ENEMIES':
        return enemies
      case 'LOWEST_ALLY':
      case 'ALL_ALLIES':
        return allies
      case 'SELF':
        return [caster]
      case 'ALLY_BOSS':
        return allies.filter((p) => p.boss && p.id !== caster.id)
      default:
        return []
    }
  }

  return {
    reach: ids(board.filter((c) => hexDist(c, caster) <= range)),
    zone: ids(zoneCells()),
  }
}
