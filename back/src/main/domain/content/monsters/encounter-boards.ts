import { BOARDS, type Board, type BoardId } from '../../combat/grid/board'
import { TOWER_ELEMENTS, type TowerElement } from '../../tower/tower-slots'
import { CHAPTER_COUNT, STAGES_PER_CHAPTER } from '../campaign.definitions'

/**
 * L'ordre dans lequel les plateaux reviennent. On y avance de sept en sept :
 * les neuf niveaux d'un chapitre voient neuf plateaux différents, et les
 * vingt étages d'une tour passent par toute la bibliothèque.
 */
const ROTATION: readonly BoardId[] = [
  'plain',
  'corridor',
  'scree',
  'gorge',
  'field',
  'ledge',
  'pillar',
  'isles',
  'wall',
  'crescent',
  'arena',
  'passes',
  'chasm',
  'lake',
  'narrows',
  'ruins',
  'colonnade',
  'terrace',
  'grove',
  'horseshoe',
]
const STRIDE = 7

/** Les grands plateaux : un boss de chapitre s'y bat toujours. */
const BOSS_BOARDS: readonly BoardId[] = ['field', 'lake', 'grove', 'horseshoe']

const turn = (start: number, step: number): BoardId =>
  ROTATION[(start + step * STRIDE) % ROTATION.length] as BoardId

/**
 * Le plateau d'un niveau. Le premier chapitre reste en plaine : le joueur y
 * apprend le combat. Ensuite le boss prend un grand plateau.
 */
export function campaignBoardId(chapter: number, index: number): BoardId {
  const known = (n: number, max: number) =>
    Number.isInteger(n) && n >= 1 && n <= max
  if (!(known(chapter, CHAPTER_COUNT) && known(index, STAGES_PER_CHAPTER))) {
    throw new Error(`Niveau ${chapter}-${index} : pas de plateau`)
  }
  if (chapter === 1) {
    return 'plain'
  }
  return index === STAGES_PER_CHAPTER
    ? (BOSS_BOARDS[chapter % BOSS_BOARDS.length] as BoardId)
    : turn(chapter * 3, index)
}

/** Le monstre errant se bat seul : une petite arène, sans recoin où fuir. */
export const WANDERER_BOARD_ID: BoardId = 'arena'

/** Le plateau d'un étage : chaque tour commence la rotation ailleurs. */
export const towerBoardId = (element: TowerElement, floor: number): BoardId =>
  turn(TOWER_ELEMENTS.indexOf(element) * 3, floor)

export const campaignBoard = (chapter: number, index: number): Board =>
  BOARDS[campaignBoardId(chapter, index)]

export const towerBoard = (element: TowerElement, floor: number): Board =>
  BOARDS[towerBoardId(element, floor)]

/** Le décor d'un plateau : ne change aucune règle, seulement ce qu'on voit. */
export type BoardTheme =
  | 'meadow'
  | 'lava'
  | 'water'
  | 'crystal'
  | 'snow'
  | 'sand'
  | 'stone'
  | 'shadow'
  | 'forest'
  | 'swamp'
  | 'abyss'
  | 'storm'
  | 'sanctuary'
  | 'throne'
  | 'forge'
  | 'harbor'
  | 'canopy'
  | 'monolith'

/** Le décor de chaque chapitre, du premier au dernier. */
const CHAPTER_THEMES: readonly BoardTheme[] = [
  'meadow', // 1 Plaines
  'forest', // 2 Forêt des Murmures
  'lava', // 3 Cendres
  'water', // 4 Océan
  'crystal', // 5 Cristaux
  'lava', // 6 Volcan
  'snow', // 7 Toundra
  'abyss', // 8 Abysses
  'swamp', // 9 Marais
  'sand', // 10 Désert
  'stone', // 11 Ruines
  'snow', // 12 Cimes
  'storm', // 13 Tempête
  'stone', // 14 Citadelle
  'crystal', // 15 Faille
  'shadow', // 16 Néant
  'shadow', // 17 Éclipse
  'sanctuary', // 18 Sanctuaire
  'shadow', // 19 Nécropole
  'throne', // 20 Trône
  'forge', // 21 Forge des Titans
  'harbor', // 22 Port englouti
  'canopy', // 23 Haute Canopée
  'monolith', // 24 Colonnes du Monde
  'storm', // 25 Œil du Chaos
]

const TOWER_THEMES: Record<TowerElement, BoardTheme> = {
  FIRE: 'forge',
  WATER: 'harbor',
  NATURE: 'canopy',
  EARTH: 'monolith',
}

export const campaignTheme = (chapter: number): BoardTheme =>
  CHAPTER_THEMES[chapter - 1] ?? 'meadow'

export const towerTheme = (element: TowerElement): BoardTheme =>
  TOWER_THEMES[element]

type CellView = { q: number; r: number }

/** Le plateau tel que l'API l'annonce : de quoi le dessiner et y placer. */
export type BoardView = {
  id: string
  theme: BoardTheme
  cells: CellView[]
  obstacles: CellView[]
  holes: CellView[]
  deployA: CellView[]
  deployB: CellView[]
}

const view = (cells: readonly CellView[] = []): CellView[] =>
  cells.map(({ q, r }) => ({ q, r }))

export const boardView = (
  board: Board,
  theme: BoardTheme = 'meadow',
): BoardView => ({
  id: board.id,
  theme,
  cells: view(board.cells),
  obstacles: view(board.obstacles),
  holes: view(board.holes),
  deployA: view(board.deployA),
  deployB: view(board.deployB),
})
