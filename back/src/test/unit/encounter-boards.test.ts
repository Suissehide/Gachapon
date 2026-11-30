import { describe, expect, it } from '@jest/globals'

import { towerFloorProfile } from '../../../prisma/seed/balance-calibration'
import { type BoardId, BOARDS } from '../../main/domain/combat/grid/board'
import {
  type GridLogEntry,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { seatUnits } from '../../main/domain/combat/grid/formation'
import { cellKey } from '../../main/domain/combat/grid/hex'
import {
  campaignBoard,
  campaignBoardId,
  towerBoard,
  towerBoardId,
} from '../../main/domain/content/monsters/encounter-boards'
import { campaignEncounter } from '../../main/domain/content/monsters/encounters'
import { gridReferenceTeam } from '../helpers/grid-calibration'

/** Les cases où une unité se pose pendant le combat. */
const landings = (log: readonly GridLogEntry[]) =>
  log.flatMap((e) => {
    if (e.type === 'MOVE' || e.type === 'DISPLACE') {
      return [e.to]
    }
    return e.type === 'SUMMON' || e.type === 'REVIVE' ? [e.cell] : []
  })

describe('plateau d’un combat', () => {
  it('le premier chapitre reste en plaine', () => {
    for (let index = 1; index <= 10; index++) {
      expect(campaignBoardId(1, index)).toBe('plain')
    }
  })

  it('les dix niveaux d’un chapitre ont dix plateaux différents', () => {
    for (let chapter = 2; chapter <= 20; chapter++) {
      const ids = Array.from({ length: 10 }, (_, i) => campaignBoardId(chapter, i + 1))
      expect(new Set(ids).size).toBe(10)
      expect(campaignBoard(chapter, 3)).toBe(BOARDS[ids[2] as BoardId])
    }
  })

  it('la campagne et les tours passent par toute la bibliothèque', () => {
    const campaign = new Set<string>()
    for (let chapter = 1; chapter <= 20; chapter++) {
      for (let index = 1; index <= 10; index++) {
        campaign.add(campaignBoardId(chapter, index))
      }
    }
    expect(campaign.size).toBe(12)
    for (const element of ['EARTH', 'FIRE', 'WATER', 'NATURE'] as const) {
      const ids = Array.from({ length: 20 }, (_, i) => towerBoardId(element, i + 1))
      expect(new Set(ids).size).toBe(12)
      expect(towerBoard(element, 1)).toBe(BOARDS[ids[0] as BoardId])
    }
  })

  it('deux tours n’ont pas le même plateau au même étage', () => {
    expect(towerBoardId('EARTH', 1)).not.toBe(towerBoardId('FIRE', 1))
  })

  it('refuse un niveau que le jeu ne décrit pas', () => {
    expect(() => campaignBoardId(0, 1)).toThrow()
    expect(() => campaignBoardId(21, 1)).toThrow()
    expect(() => campaignBoardId(3, 11)).toThrow()
  })

  it('chaque combat de campagne et de tour tient sur son plateau', () => {
    for (let chapter = 1; chapter <= 20; chapter++) {
      for (let index = 1; index <= 10; index++) {
        const board = campaignBoard(chapter, index)
        const seated = seatUnits(campaignEncounter(chapter, index), board.deployB)
        const deploy = new Set(board.deployB.map(cellKey))
        expect(seated.every((u) => deploy.has(cellKey(u.cell)))).toBe(true)
        expect(new Set(seated.map((u) => cellKey(u.cell))).size).toBe(seated.length)
      }
    }
  })

  it.each(Object.keys(BOARDS) as BoardId[])('sur %s, personne ne se pose hors des cases et le combat traverse', (id) => {
    const board = BOARDS[id]
    const { log } = simulateGridBattle({
      board,
      teamA: seatUnits(
        gridReferenceTeam(towerFloorProfile(10), { size: 5, element: null, seed: 1 }),
        board.deployA,
      ),
      teamB: seatUnits(campaignEncounter(6, 5), board.deployB),
      seed: `plateau-${id}`,
    })
    const blocked = new Set(
      [...(board.obstacles ?? []), ...(board.holes ?? [])].map(cellKey),
    )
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
