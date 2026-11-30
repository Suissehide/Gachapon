import { describe, expect, it } from '@jest/globals'

import { towerFloorProfile } from '../../../prisma/seed/balance-calibration'
import { type BoardId, BOARDS } from '../../main/domain/combat/grid/board'
import {
  type GridLogEntry,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import {
  campaignBoard,
  campaignBoardId,
  towerBoard,
  towerBoardId,
} from '../../main/domain/content/monsters/encounter-boards'
import { campaignEncounter } from '../../main/domain/content/monsters/encounters'
import { gridReferenceTeam } from '../helpers/grid-calibration'

const CHAPTERS: Record<BoardId, number[]> = {
  plain: [1, 2, 4, 10, 16],
  gorge: [3, 6, 12, 14, 19],
  passes: [7, 8, 9, 13, 17],
  pillar: [5, 11, 15, 18, 20],
}
const TOWERS = { EARTH: 'plain', FIRE: 'gorge', WATER: 'passes', NATURE: 'pillar' } as const

/** Les cases où une unité se pose pendant le combat. */
const landings = (log: readonly GridLogEntry[]) =>
  log.flatMap((e) => {
    if (e.type === 'MOVE' || e.type === 'DISPLACE') {
      return [e.to]
    }
    return e.type === 'SUMMON' || e.type === 'REVIVE' ? [e.cell] : []
  })

describe('plateau d’un combat', () => {
  it('chaque chapitre a le plateau de la table', () => {
    for (const [id, chapters] of Object.entries(CHAPTERS)) {
      for (const chapter of chapters) {
        expect({ chapter, id: campaignBoardId(chapter) }).toEqual({ chapter, id })
        expect(campaignBoard(chapter)).toBe(BOARDS[id as BoardId])
      }
    }
    expect(Object.values(CHAPTERS).flat().sort((a, b) => a - b)).toEqual(
      Array.from({ length: 20 }, (_, i) => i + 1),
    )
  })

  it('chaque tour a le plateau de la table', () => {
    for (const [element, id] of Object.entries(TOWERS)) {
      expect(towerBoardId(element as keyof typeof TOWERS)).toBe(id)
      expect(towerBoard(element as keyof typeof TOWERS)).toBe(BOARDS[id])
    }
  })

  it('refuse un chapitre que le jeu ne décrit pas', () => {
    expect(() => campaignBoardId(0)).toThrow()
    expect(() => campaignBoardId(21)).toThrow()
  })

  it.each([
    ['gorge', 6],
    ['passes', 8],
  ] as const)('sur %s, personne ne se pose sur un obstacle et le combat traverse', (id, chapter) => {
    const board = campaignBoard(chapter)
    expect(board.id).toBe(id)
    const { log } = simulateGridBattle({
      board,
      teamA: gridReferenceTeam(towerFloorProfile(10), { size: 5, element: null, seed: 1 }),
      teamB: campaignEncounter(chapter, 5),
      seed: `plateau-${id}`,
    })
    const blocked = new Set((board.obstacles ?? []).map(cellKey))
    const cells = landings(log)
    expect(cells.length).toBeGreaterThan(0)
    for (const cell of cells) {
      expect(blocked.has(cellKey(cell))).toBe(false)
    }
    // Les deux camps se sont rejoints malgré le terrain.
    const crossed = log.some(
      (e) =>
        e.type === 'MOVE' &&
        ((e.unitId.startsWith('A') && e.to.q >= 0) ||
          (e.unitId.startsWith('B') && e.to.q <= 0)),
    )
    expect(crossed).toBe(true)
  })

  it('le bond d’ouverture franchit le défilé', () => {
    const [first, ...rest] = gridReferenceTeam(towerFloorProfile(10), {
      size: 5,
      element: null,
      seed: 1,
    })
    const { log } = simulateGridBattle({
      board: BOARDS.gorge,
      teamA: [{ ...first, openingLeap: true }, ...rest] as never,
      teamB: campaignEncounter(6, 5),
      seed: 'bond',
    })
    const leap = log.find(
      (e) => e.type === 'DISPLACE' && e.kind === 'LEAP' && e.unitId === 'A0',
    )
    expect(leap).toBeDefined()
    expect(leap?.type === 'DISPLACE' && leap.to.q).toBeGreaterThan(0)
  })
})
