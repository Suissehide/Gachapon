import { BOARDS, type Board, type BoardId } from '../../combat/grid/board'
import type { TowerElement } from '../../tower/tower-slots'
import { CHAPTER_COUNT } from '../campaign.definitions'

/**
 * Le plateau de chaque chapitre, du premier au dernier. Les deux premiers
 * restent en plaine : le joueur y apprend le combat.
 */
const CHAPTER_BOARDS: readonly BoardId[] = [
  'plain', // 1 Plaines
  'plain', // 2 Forêt des Murmures
  'gorge', // 3 Cendres
  'plain', // 4 Océan
  'pillar', // 5 Cristaux
  'gorge', // 6 Volcan
  'passes', // 7 Toundra
  'passes', // 8 Abysses
  'passes', // 9 Marais
  'plain', // 10 Désert
  'pillar', // 11 Ruines
  'gorge', // 12 Cimes
  'passes', // 13 Tempête
  'gorge', // 14 Citadelle
  'pillar', // 15 Faille
  'plain', // 16 Néant
  'passes', // 17 Éclipse
  'pillar', // 18 Sanctuaire
  'gorge', // 19 Nécropole
  'pillar', // 20 Trône
]

const TOWER_BOARDS: Record<TowerElement, BoardId> = {
  EARTH: 'plain',
  FIRE: 'gorge',
  WATER: 'passes',
  NATURE: 'pillar',
}

/** Le plateau d'un chapitre : ses niveaux, son boss et son monstre errant. */
export function campaignBoardId(chapter: number): BoardId {
  const id = CHAPTER_BOARDS[chapter - 1]
  if (!(Number.isInteger(chapter) && chapter <= CHAPTER_COUNT && id)) {
    throw new Error(`Chapitre ${chapter} : pas de plateau`)
  }
  return id
}

export const towerBoardId = (element: TowerElement): BoardId =>
  TOWER_BOARDS[element]

export const campaignBoard = (chapter: number): Board =>
  BOARDS[campaignBoardId(chapter)]

export const towerBoard = (element: TowerElement): Board =>
  BOARDS[towerBoardId(element)]

/** Le plateau tel que l'API l'annonce : de quoi le dessiner. */
export type BoardView = { id: string; obstacles: { q: number; r: number }[] }

export const boardView = (board: Board): BoardView => ({
  id: board.id,
  obstacles: (board.obstacles ?? []).map(({ q, r }) => ({ q, r })),
})
