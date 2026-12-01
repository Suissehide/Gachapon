import { describe, expect, it } from '@jest/globals'

import {
  gridTeamPower,
  gridUnitPower,
} from '../../main/domain/combat/grid/grid-power'

describe('puissance sur la grille', () => {
  it('vaut (PV/2 + ATQ×1,5 + DEF) × VIT/100, arrondi', () => {
    expect(gridUnitPower({ hp: 560, atk: 66, def: 36, spd: 100 })).toBe(415)
    expect(gridUnitPower({ hp: 560, atk: 66, def: 36, spd: 115 })).toBe(477)
  })

  it('somme les unités d’une équipe, zéro pour une équipe vide', () => {
    const u = { hp: 560, atk: 66, def: 36, spd: 100 }
    expect(gridTeamPower([u, u])).toBe(830)
    expect(gridTeamPower([])).toBe(0)
  })
})
