import { describe, expect, it } from '@jest/globals'

import { campaignProfile } from '../../../prisma/seed/balance-calibration'
import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import { gridReferenceTeam, spread } from '../helpers/grid-calibration'
import { dummy } from './grid-fixtures'

describe('joueur de référence sur la grille', () => {
  const profile = campaignProfile(8, 5)

  it('étale trois cartes sur une équipe plus grande', () => {
    expect(spread(['EPIC', 'RARE', 'RARE'], 5)).toEqual([
      'EPIC',
      'EPIC',
      'RARE',
      'RARE',
      'RARE',
    ])
    expect(spread(['a', 'b', 'c'], 3)).toEqual(['a', 'b', 'c'])
    expect(spread(['a', 'b', 'c'], 4)).toEqual(['a', 'a', 'b', 'c'])
  })

  it('aligne cinq vraies cartes, placées, à l’élément demandé', () => {
    const team = gridReferenceTeam(profile, { size: 5, element: 'WATER', seed: 1 })
    expect(team.map((u) => u.id)).toEqual(['A0', 'A1', 'A2', 'A3', 'A4'])
    expect(team.map((u) => u.archetype)).toEqual([
      'FIGHTER',
      'MAGE',
      'SUPPORT',
      'TANK',
      'RANGER',
    ])
    const deploy = new Set(DEFAULT_BOARD.deployA.map(cellKey))
    expect(new Set(team.map((u) => cellKey(u.cell))).size).toBe(5)
    expect(team.every((u) => deploy.has(cellKey(u.cell)))).toBe(true)
    expect(team.every((u) => u.element === 'WATER' && u.spell)).toBe(true)
  })

  it('joue à trois ou quatre cartes aux premiers chapitres', () => {
    expect(
      gridReferenceTeam(profile, { size: 3, element: null, seed: 1 }).map(
        (u) => u.archetype,
      ),
    ).toEqual(['FIGHTER', 'MAGE', 'SUPPORT'])
    expect(
      gridReferenceTeam(profile, { size: 4, element: null, seed: 1 }),
    ).toHaveLength(4)
  })

  it('porte son équipement', () => {
    const bare = gridReferenceTeam(
      { ...profile, pieces: [], gearCount: 0 },
      { size: 5, element: null, seed: 1 },
    )
    const geared = gridReferenceTeam(profile, { size: 5, element: null, seed: 1 })
    expect(geared[0]?.hp).toBeGreaterThan(bare[0]?.hp ?? 0)
    expect(geared[0]?.atk).toBeGreaterThan(bare[0]?.atk ?? 0)
  })

  it('reste jouable sans élément, et déterministe', () => {
    const team = gridReferenceTeam(profile, { size: 5, element: null, seed: 7 })
    expect(team.every((u) => u.element === null)).toBe(true)
    expect(team).toEqual(
      gridReferenceTeam(profile, { size: 5, element: null, seed: 7 }),
    )
    expect(() =>
      simulateGridBattle({
        board: DEFAULT_BOARD,
        teamA: team,
        teamB: [dummy('B0', 1, 0)],
        seed: 'x',
      }),
    ).not.toThrow()
  })
})
