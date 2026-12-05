import { describe, expect, it } from '@jest/globals'

import { towerFloorProfile } from '../../../prisma/seed/balance-calibration'
import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { gridDamageTo } from '../../main/domain/combat/grid/grid-damage-log'
import {
  type DummySpec,
  dummyGridUnit,
  simulateDummyFight,
} from '../../main/domain/combat/training-dummy.domain'
import { gridReferenceTeam } from '../helpers/grid-calibration'

const PASSIVE: DummySpec = {
  element: null,
  def: 0,
  atk: 0,
}

const team = () =>
  gridReferenceTeam(towerFloorProfile(10), { size: 5, element: null, seed: 1 })

describe('mannequin sur la grille', () => {
  it('trois mannequins tiennent trois cases distinctes du camp B, immobiles', () => {
    const units = [0, 1, 2].map((i) => dummyGridUnit(PASSIVE, i))
    expect(units.map((u) => u.id)).toEqual(['B0', 'B1', 'B2'])
    expect(new Set(units.map((u) => `${u.cell.q},${u.cell.r}`)).size).toBe(3)
    for (const unit of units) {
      expect(unit.mobile).toBe(false)
      expect(
        DEFAULT_BOARD.deployB.some(
          (c) => c.q === unit.cell.q && c.r === unit.cell.r,
        ),
      ).toBe(true)
    }
  })

  it('un mannequin sans attaque ne frappe jamais et encaisse jusqu’à la fin du temps', () => {
    const sim = simulateDummyFight(team(), [PASSIVE], 'dummy')
    expect(sim.log.some((e) => e.type === 'ATTACK' && e.attackerId === 'B0')).toBe(false)
    expect(sim.log.some((e) => e.type === 'DEATH')).toBe(false)
    expect(sim.log.some((e) => e.type === 'TIMEOUT')).toBe(true)
    expect(sim.damageByDummy[0]).toBeGreaterThan(0)
  })

  it('une équipe placée sur un plateau de campagne plus large est rassise sur la plaine', () => {
    // (-4, 0) existe dans la zone de déploiement de « field », pas en plaine.
    const [first, ...rest] = team()
    const offBoard = [{ ...first!, cell: { q: -4, r: 0 } }, ...rest]
    const sim = simulateDummyFight(offBoard, [PASSIVE], 'dummy')
    expect(sim.damageByDummy[0]).toBeGreaterThan(0)
  })

  it('un mannequin armé frappe l’équipe', () => {
    const sim = simulateDummyFight(team(), [{ ...PASSIVE, atk: 500 }], 'dummy')
    expect(sim.log.some((e) => e.type === 'ATTACK' && e.attackerId === 'B0')).toBe(true)
  })

  it('rend les dégâts reçus par chaque mannequin, lus sur le journal', () => {
    const sim = simulateDummyFight(team(), [PASSIVE, PASSIVE, PASSIVE], 'dummy')
    expect(sim.damageByDummy).toEqual(
      [0, 1, 2].map((i) => gridDamageTo(sim.log, `B${i}`)),
    )
    expect(sim.durationMs).toBeGreaterThan(0)
  })

  it('une défense plus haute fait encaisser moins, à équipe et graine égales', () => {
    const bare = simulateDummyFight(team(), [PASSIVE], 'dummy').damageByDummy[0]
    const armored = simulateDummyFight(
      team(),
      [{ ...PASSIVE, def: 1000 }],
      'dummy',
    ).damageByDummy[0]
    expect(armored).toBeLessThan(bare as number)
  })
})
