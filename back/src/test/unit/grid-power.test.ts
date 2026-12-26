import { describe, expect, it } from '@jest/globals'

import {
  gridTeamPower,
  gridUnitPower,
} from '../../main/domain/combat/grid/grid-power'

const unit = {
  hp: 560,
  atk: 66,
  def: 36,
  spd: 100,
  critRate: 5,
  critDmg: 150,
  armorPen: 0,
  lifesteal: 0,
}

describe('puissance sur la grille', () => {
  it('place la carte commune de référence vers 415', () => {
    expect(gridUnitPower(unit)).toBe(416)
  })

  it('double quand les dégâts et la survie doublent', () => {
    const twice = gridUnitPower({ ...unit, hp: 1120, atk: 132 })
    expect(Math.abs(twice - 832)).toBeLessThanOrEqual(1)
  })

  it.each([
    ['hp', 650],
    ['atk', 80],
    ['def', 90],
    ['spd', 115],
    ['critRate', 20],
    ['critDmg', 200],
    ['armorPen', 10],
    ['lifesteal', 6],
  ] as const)('monte quand %s monte', (stat, value) => {
    expect(gridUnitPower({ ...unit, [stat]: value })).toBeGreaterThan(
      gridUnitPower(unit),
    )
  })

  it('ne compte pas le taux critique au-delà de 100 %', () => {
    expect(gridUnitPower({ ...unit, critRate: 130 })).toBe(
      gridUnitPower({ ...unit, critRate: 100 }),
    )
  })

  it('somme les unités d’une équipe, zéro pour une équipe vide', () => {
    expect(gridTeamPower([unit, unit])).toBe(832)
    expect(gridTeamPower([])).toBe(0)
  })
})
