import { type Cell, cellKey, hexDistance } from './hex'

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
  /** Cases retirées de l'hexagone : du vide, que l'écran ne dessine pas. */
  holes?: Cell[]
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

export type BoardId =
  | 'plain'
  | 'gorge'
  | 'passes'
  | 'pillar'
  | 'crescent'
  | 'ledge'
  | 'scree'
  | 'wall'
  | 'narrows'
  | 'terrace'
  | 'ruins'
  | 'chasm'
  | 'arena'
  | 'field'
  | 'grove'
  | 'corridor'
  | 'colonnade'
  | 'isles'
  | 'horseshoe'
  | 'lake'

type Pair = readonly [q: number, r: number]

/**
 * Un plateau taillé dans l'hexagone de rayon 3 : des cases retirées (`holes`)
 * et des rochers (`rocks`). Chaque camp garde ce qu'il reste de son côté.
 */
function carve(
  id: BoardId,
  { holes = [], rocks = [] }: { holes?: Pair[]; rocks?: Pair[] },
): Board {
  const toCells = (pairs: Pair[]) => pairs.map(([q, r]) => ({ q, r }))
  const gone = new Set([...holes, ...rocks].map(([q, r]) => cellKey({ q, r })))
  const cells = hexBoard(3).cells.filter((c) => !gone.has(cellKey(c)))
  return {
    id,
    cells,
    deployA: cells.filter((c) => c.q < 0),
    deployB: cells.filter((c) => c.q > 0),
    ...(rocks.length > 0 && { obstacles: toCells(rocks) }),
    ...(holes.length > 0 && { holes: toCells(holes) }),
  }
}

type Shape = {
  /** Toutes les cases de la silhouette, rochers compris. */
  cells: Cell[]
  rocks?: Pair[]
  /** Cases vides que l'écran laisse sans terre : un lac, un bras d'eau. */
  holes?: Pair[]
  /** Colonne la plus avancée de chaque camp : A sur `q <= -front`. */
  front?: number
}

/** Un plateau d'une autre silhouette que l'hexagone de rayon 3. */
function shape(
  id: BoardId,
  { cells: all, rocks = [], holes = [], front = 1 }: Shape,
): Board {
  const toCells = (pairs: Pair[]) => pairs.map(([q, r]) => ({ q, r }))
  const gone = new Set([...holes, ...rocks].map(([q, r]) => cellKey({ q, r })))
  const cells = all.filter((c) => !gone.has(cellKey(c)))
  return {
    id,
    cells,
    deployA: cells.filter((c) => c.q <= -front),
    deployB: cells.filter((c) => c.q >= front),
    ...(rocks.length > 0 && { obstacles: toCells(rocks) }),
    ...(holes.length > 0 && { holes: toCells(holes) }),
  }
}

const around = (center: Cell, radius: number): Cell[] =>
  hexBoard(radius).cells.map((c) => ({ q: c.q + center.q, r: c.r + center.r }))

/** Une bande de trois rangées, de la colonne `-half` à la colonne `half`. */
function band(half: number): Cell[] {
  const cells: Cell[] = []
  for (let q = -half; q <= half; q++) {
    // Rangée en coordonnées d'écran : la bande reste droite d'une colonne à
    // l'autre.
    const shift = (q - (q & 1)) / 2
    for (let row = -1; row <= 1; row++) {
      cells.push({ q, r: row - shift })
    }
  }
  return cells
}

const ISLES: Cell[] = [
  ...around({ q: -3, r: 1 }, 2),
  ...around({ q: 3, r: -2 }, 2),
  { q: 0, r: 0 },
  { q: 0, r: -1 },
]

/** Le centre d'un grand hexagone, pris par un lac. */
const LAKE: Pair[] = hexBoard(1).cells.map((c): Pair => [c.q, c.r])

export const BOARDS: Record<BoardId, Board> = {
  /** Sans obstacle. */
  plain: carve('plain', {}),
  /** Un seul couloir de trois cases, au centre. */
  gorge: carve('gorge', {
    rocks: [
      [0, -3],
      [0, -2],
      [0, 2],
      [0, 3],
    ],
  }),
  /** Le centre est bouché : on passe par les bords. */
  passes: carve('passes', {
    rocks: [
      [0, -1],
      [0, 0],
      [0, 1],
    ],
  }),
  /** Une case bloquée au centre. */
  pillar: carve('pillar', { rocks: [[0, 0]] }),
  /** Le haut du plateau manque : le camp B est à l'étroit. */
  crescent: carve('crescent', {
    holes: [
      [0, -3],
      [1, -3],
      [2, -3],
      [3, -3],
      [-1, -2],
    ],
  }),
  /** Le bas du camp A est tombé. */
  ledge: carve('ledge', {
    holes: [
      [-3, 3],
      [-2, 3],
      [-1, 3],
      [0, 3],
      [-3, 2],
    ],
  }),
  /** Des rochers épars, jusque dans les zones de départ. */
  scree: carve('scree', {
    rocks: [
      [-2, 1],
      [1, -2],
      [0, 2],
      [2, 0],
      [-1, -1],
    ],
  }),
  /** Un mur en biais : on le contourne par ses deux bouts. */
  wall: carve('wall', {
    rocks: [
      [-2, 2],
      [-1, 1],
      [0, 0],
      [1, -1],
    ],
  }),
  /** Un sablier : le milieu se resserre à trois cases. */
  narrows: carve('narrows', {
    holes: [
      [0, -3],
      [0, -2],
      [0, 2],
      [0, 3],
      [-1, -2],
      [-1, 3],
      [1, -3],
      [1, 2],
    ],
  }),
  /** Le camp B est perché sur un rebord rogné, derrière un rocher. */
  terrace: carve('terrace', {
    holes: [
      [3, -3],
      [3, 0],
      [2, 1],
      [2, -3],
      [1, 2],
    ],
    rocks: [[1, -1]],
  }),
  /** Des pans de mur qui dessinent deux allées. */
  ruins: carve('ruins', {
    rocks: [
      [0, -2],
      [0, -1],
      [1, 1],
      [-1, 2],
      [-2, 0],
    ],
  }),
  /** Un trou au milieu, décalé vers le bas. */
  chasm: carve('chasm', {
    holes: [
      [0, 0],
      [0, 1],
      [1, 0],
      [-1, 1],
    ],
  }),

  /** Petit hexagone : le contact est immédiat. */
  arena: shape('arena', { cells: hexBoard(2).cells }),
  /** Grand hexagone : les camps partent loin l'un de l'autre. */
  field: shape('field', { cells: hexBoard(4).cells, front: 2 }),
  /** Le grand hexagone, semé de rochers. */
  grove: shape('grove', {
    cells: hexBoard(4).cells,
    front: 2,
    rocks: [
      [-1, -1],
      [1, 1],
      [0, 3],
      [0, -3],
      [-1, 2],
      [1, -3],
    ],
  }),
  /** Une bande de trois rangées : le front est étroit. */
  corridor: shape('corridor', { cells: band(5), front: 2 }),
  /** La bande, coupée par deux piliers. */
  colonnade: shape('colonnade', {
    cells: band(5),
    front: 2,
    rocks: [
      [-1, 1],
      [1, -1],
    ],
  }),
  /** Deux îles et un pont de deux cases de large. */
  isles: shape('isles', {
    cells: ISLES,
    front: 2,
    holes: [
      [0, -3],
      [0, -2],
      [0, 1],
      [0, 2],
    ],
  }),
  /** Un lac au centre, fermé en haut : on le contourne par le bas. */
  horseshoe: shape('horseshoe', {
    cells: hexBoard(4).cells,
    front: 2,
    holes: [
      ...LAKE,
      [0, -2],
      [0, -3],
      [0, -4],
      [-1, -1],
      [1, -2],
      [-1, -2],
      [1, -3],
    ],
  }),
  /** Un lac au centre : deux chemins, par le haut et par le bas. */
  lake: shape('lake', { cells: hexBoard(4).cells, front: 2, holes: LAKE }),
}

export const DEFAULT_BOARD: Board = BOARDS.plain
