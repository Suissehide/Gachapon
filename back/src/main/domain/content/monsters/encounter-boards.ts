import { BOARDS, type Board, type BoardId } from '../../combat/grid/board'
import { TOWER_ELEMENTS, type TowerElement } from '../../tower/tower-slots'
import { CHAPTER_COUNT, STAGES_PER_CHAPTER } from '../campaign.definitions'

/**
 * L'ordre dans lequel les plateaux reviennent. On y avance de cinq en cinq :
 * les dix niveaux d'un chapitre voient dix plateaux différents.
 */
const ROTATION: readonly BoardId[] = [
  'plain',
  'scree',
  'gorge',
  'ledge',
  'pillar',
  'wall',
  'crescent',
  'passes',
  'chasm',
  'narrows',
  'ruins',
  'terrace',
]
const STRIDE = 5

const turn = (start: number, step: number): BoardId =>
  ROTATION[(start + step * STRIDE) % ROTATION.length] as BoardId

/**
 * Le plateau d'un niveau, de son boss et de son monstre errant. Le premier
 * chapitre reste en plaine : le joueur y apprend le combat.
 */
export function campaignBoardId(chapter: number, index: number): BoardId {
  const known = (n: number, max: number) =>
    Number.isInteger(n) && n >= 1 && n <= max
  if (!(known(chapter, CHAPTER_COUNT) && known(index, STAGES_PER_CHAPTER))) {
    throw new Error(`Niveau ${chapter}-${index} : pas de plateau`)
  }
  return chapter === 1 ? 'plain' : turn(chapter * 7, index)
}

/** Le plateau d'un étage : chaque tour commence la rotation ailleurs. */
export const towerBoardId = (element: TowerElement, floor: number): BoardId =>
  turn(TOWER_ELEMENTS.indexOf(element) * 3, floor)

export const campaignBoard = (chapter: number, index: number): Board =>
  BOARDS[campaignBoardId(chapter, index)]

export const towerBoard = (element: TowerElement, floor: number): Board =>
  BOARDS[towerBoardId(element, floor)]

type CellView = { q: number; r: number }

/** Le plateau tel que l'API l'annonce : de quoi le dessiner. */
export type BoardView = { id: string; obstacles: CellView[]; holes: CellView[] }

const view = (cells: readonly CellView[] = []): CellView[] =>
  cells.map(({ q, r }) => ({ q, r }))

export const boardView = (board: Board): BoardView => ({
  id: board.id,
  obstacles: view(board.obstacles),
  holes: view(board.holes),
})
