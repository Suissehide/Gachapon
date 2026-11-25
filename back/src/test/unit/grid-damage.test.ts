import { describe, expect, it } from '@jest/globals'

import { basicHit } from '../../main/domain/combat/grid/grid-damage'
import { DEFAULT_GRID_RULES as R } from '../../main/domain/combat/grid/grid-rules'

const atk = (over = {}) => ({
  atk: 100,
  critRate: 0,
  critDmg: 150,
  armorPen: 0,
  lifesteal: 0,
  element: null,
  ...over,
})
const def = (over = {}) => ({ def: 0, element: null, ...over })

describe('dégâts d’une attaque de base', () => {
  it('sans défense, inflige l’attaque', () => {
    expect(basicHit(atk(), def(), R, 0.5)).toEqual({
      damage: 100,
      crit: false,
      elementMult: 1,
      lifesteal: 0,
    })
  })
  it('critique selon le tirage', () => {
    expect(basicHit(atk({ critRate: 50 }), def(), R, 0.49).damage).toBe(150)
    expect(basicHit(atk({ critRate: 50 }), def(), R, 0.5).crit).toBe(false)
  })
  it('applique la roue élémentaire', () => {
    expect(
      basicHit(atk({ element: 'FIRE' }), def({ element: 'NATURE' }), R, 0.9)
        .damage,
    ).toBe(130)
    expect(
      basicHit(atk({ element: 'FIRE' }), def({ element: 'WATER' }), R, 0.9)
        .damage,
    ).toBe(75)
  })
  it('la défense réduit, la pénétration l’ignore en partie', () => {
    expect(basicHit(atk(), def({ def: 1000 }), R, 0.9).damage).toBe(50)
    // DEF effective 500 → réduction 500 / 1500
    expect(
      basicHit(atk({ armorPen: 50 }), def({ def: 1000 }), R, 0.9).damage,
    ).toBe(67)
  })
  it('rend le vol de vie sur les dégâts infligés', () => {
    expect(basicHit(atk({ lifesteal: 20 }), def(), R, 0.9).lifesteal).toBe(20)
  })
  it('inflige au moins 1', () => {
    expect(
      basicHit(atk({ atk: 1 }), def({ def: 999_999 }), R, 0.9).damage,
    ).toBe(1)
  })
  it('borne les stats hors limites', () => {
    expect(
      basicHit(atk({ armorPen: 180 }), def({ def: 1000 }), R, 0.9).damage,
    ).toBe(100)
    expect(
      basicHit(atk({ armorPen: -50 }), def({ def: 1000 }), R, 0.9).damage,
    ).toBe(50)
    expect(basicHit(atk({ critRate: 250 }), def(), R, 0.999).crit).toBe(true)
    expect(basicHit(atk({ lifesteal: 300 }), def(), R, 0.9).lifesteal).toBe(100)
    expect(basicHit(atk({ lifesteal: -10 }), def(), R, 0.9).lifesteal).toBe(0)
  })
})
