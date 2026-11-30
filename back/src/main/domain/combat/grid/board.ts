import { type Cell, hexDistance } from './hex'

/**
 * Un plateau est une donnée passée à chaque combat : un niveau peut avoir le
 * sien. Une case absente de `cells` n'existe pas pour le moteur.
 */
export type Board = {
  id: string
  /** Cases praticables. */
  cells: Cell[]
  /** Cases où chaque camp peut placer ses unités. */
  deployA: Cell[]
  deployB: Cell[]
  /**
   * Cases non praticables mais dessinées par l'écran (rocher, pilier). Le
   * moteur les traite comme des cases absentes ; elles bloquent les
   * déplacements, pas les attaques.
   */
  obstacles?: Cell[]
}

const ORIGIN: Cell = { q: 0, r: 0 }

/** Grand hexagone plein : le camp A à gauche (q < 0), le camp B à droite. */
export function hexBoard(radius: number): Board {
  const cells: Cell[] = []
  for (let q = -radius; q <= radius; q++) {
    for (let r = -radius; r <= radius; r++) {
      if (hexDistance(ORIGIN, { q, r }) <= radius) {
        cells.push({ q, r })
      }
    }
  }
  return {
    id: `hex-${radius}`,
    cells,
    deployA: cells.filter((c) => c.q < 0),
    deployB: cells.filter((c) => c.q > 0),
  }
}

export type BoardId = 'plain' | 'gorge' | 'passes' | 'pillar'

/**
 * Le plateau de rayon 3 avec des obstacles sur sa colonne centrale, donnés
 * par leur rangée. Cette colonne sépare les deux zones de départ : y poser
 * des obstacles crée des goulets sans toucher au placement des équipes.
 */
function centerBoard(id: BoardId, rows: readonly number[]): Board {
  const full = hexBoard(3)
  const obstacles = rows.map((r) => ({ q: 0, r }))
  const blocked = (c: Cell) => obstacles.some((o) => o.q === c.q && o.r === c.r)
  return {
    ...full,
    id,
    cells: full.cells.filter((c) => !blocked(c)),
    ...(obstacles.length > 0 && { obstacles }),
  }
}

export const BOARDS: Record<BoardId, Board> = {
  /** Sans obstacle. */
  plain: centerBoard('plain', []),
  /** Un seul couloir de trois cases, au centre. */
  gorge: centerBoard('gorge', [-3, -2, 2, 3]),
  /** Le centre est bouché : on passe par les bords. */
  passes: centerBoard('passes', [-1, 0, 1]),
  /** Une case bloquée au centre. */
  pillar: centerBoard('pillar', [0]),
}

export const DEFAULT_BOARD: Board = BOARDS.plain
