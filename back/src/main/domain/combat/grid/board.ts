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

export const DEFAULT_BOARD: Board = hexBoard(3)
