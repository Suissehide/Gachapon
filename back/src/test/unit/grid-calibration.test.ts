import { describe, expect, it } from '@jest/globals'

import { campaignProfile } from '../../../prisma/seed/balance-calibration'
import { BOARDS, DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import { campaignEncounter } from '../../main/domain/content/monsters/encounters'
import {
  campaignWinRateOnGrid,
  counterElementOf,
  fitScale,
  gridReferenceTeam,
  gridOutcome,
  gridWinRate,
  raidAttackOnGrid,
  spread,
  campaignOutcomeOnGrid,
} from '../helpers/grid-calibration'
import { dummy, unit } from './grid-fixtures'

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

describe('mesure et recherche d’échelle', () => {
  const profile = campaignProfile(8, 5)
  const player = (seed: number) =>
    gridReferenceTeam(profile, { size: 5, element: null, seed })

  it('trouve l’échelle qui donne le taux voulu', () => {
    const fit = fitScale({
      target: 0.7,
      winRateAt: (s) => Math.max(0, Math.min(1, 1 - s / 10)),
    })
    expect(fit.reached).toBe(true)
    expect(Math.abs(fit.scale - 3)).toBeLessThan(0.1)
    expect(Math.abs(fit.winRate - 0.7)).toBeLessThan(0.02)
  })

  it('signale une cible hors d’atteinte au lieu de rendre une borne en silence', () => {
    const always = fitScale({ target: 0.7, winRateAt: () => 1 })
    expect(always).toMatchObject({ reached: false, scale: 5000 })
    const never = fitScale({ target: 0.7, winRateAt: () => 0 })
    expect(never).toMatchObject({ reached: false, scale: 0.05 })
  })

  it('ne dit pas « atteint » quand le taux saute par-dessus la cible', () => {
    const cliff = fitScale({
      target: 0.88,
      winRateAt: (s) => (s < 3 ? 1 : 0),
    })
    expect(cliff.reached).toBe(false)
    expect(Math.abs(cliff.scale - 3)).toBeLessThan(0.1)
  })

  it('cherche sur les valeurs qu’on lui dit d’arrondir', () => {
    const seen: number[] = []
    const fit = fitScale({
      target: 0.7,
      round: (s) => Number(s.toPrecision(2)),
      winRateAt: (s) => {
        seen.push(s)
        return Math.max(0, Math.min(1, 1 - s / 10))
      },
    })
    expect(seen.every((s) => s === Number(s.toPrecision(2)))).toBe(true)
    expect(fit.scale).toBe(Number(fit.scale.toPrecision(2)))
  })

  it('distingue la défaite du combat fini au temps', () => {
    const run = (enemies: Parameters<typeof gridOutcome>[0]['enemies']) =>
      gridOutcome({ player, enemies, runs: 4, tag: 't' })
    expect(run([dummy('B0', 1, 0, { hp: 100 })])).toEqual({ win: 1, loss: 0, timeout: 0 })
    expect(run([unit('B0', 1, 0, { hp: 1e9, atk: 1e6, range: 6 })])).toEqual({ win: 0, loss: 1, timeout: 0 })
    expect(run([dummy('B0', 1, 0, { hp: 1e9 })])).toEqual({ win: 0, loss: 0, timeout: 1 })
  })

  it('compte une victoire, une défaite, et un combat fini au temps comme une défaite', () => {
    const run = (enemies: Parameters<typeof gridWinRate>[0]['enemies']) =>
      gridWinRate({ player, enemies, runs: 4, tag: 't' })
    expect(run([dummy('B0', 1, 0, { hp: 100 })])).toBe(1)
    expect(run([unit('B0', 1, 0, { hp: 1e9, atk: 1e6, range: 6 })])).toBe(0)
    expect(run([dummy('B0', 1, 0, { hp: 1e9 })])).toBe(0)
  })

  it('un niveau plus dur se gagne moins souvent', () => {
    expect(campaignWinRateOnGrid(8, 5, 0.3, 12)).toBeGreaterThan(
      campaignWinRateOnGrid(8, 5, 300, 12),
    )
  })

  it('choisit l’élément qui contre celui d’en face', () => {
    const foes = (element: string | null) => [dummy('B0', 1, 0, { element })]
    expect(counterElementOf(foes('FIRE'))).toBe('WATER')
    expect(counterElementOf(foes(null))).toBeNull()
    // Majorité, puis lumière et ténèbres qui se contrent l'une l'autre.
    expect(
      counterElementOf([...foes('EARTH'), ...foes('FIRE'), ...foes('FIRE')]),
    ).toBe('WATER')
    expect(counterElementOf(foes('DARK'))).toBe('LIGHT')
    expect(counterElementOf(foes('LIGHT'))).toBe('DARK')
  })
})

describe('attaque de raid', () => {
  it('inflige des dégâts au boss, dans la limite de temps', () => {
    const attack = raidAttackOnGrid('FIRE', 20, 6)
    expect(attack.damage).toBeGreaterThan(0)
    expect(attack.durationMs).toBeLessThanOrEqual(90_000)
  })

  it('un boss plus fort abat l’équipe plus vite, qui lui fait moins mal', () => {
    const weak = raidAttackOnGrid('FIRE', 5, 6)
    const strong = raidAttackOnGrid('FIRE', 200, 6)
    expect(strong.durationMs).toBeLessThan(weak.durationMs)
    expect(strong.damage).toBeLessThan(weak.damage)
  })

  it('mesure chaque combat sur le plateau de son chapitre', () => {
    // Chapitre 8 : les deux passes. La mesure du harnais doit être celle du
    // même combat joué sur ce plateau, pas sur la plaine.
    const enemies = campaignEncounter(8, 5)
    const element = counterElementOf(enemies)
    const direct = (board: 'passes' | 'plain') =>
      gridOutcome({
        player: (seed) =>
          gridReferenceTeam(campaignProfile(8, 5), { size: 5, element, seed }),
        enemies,
        runs: 60,
        tag: 'campagne-8-5',
        board: BOARDS[board],
      })
    const measured = campaignOutcomeOnGrid(8, 5, undefined, { runs: 60 })
    expect(measured).toEqual(direct('passes'))
    expect(direct('passes')).not.toEqual(direct('plain'))
  })
})
