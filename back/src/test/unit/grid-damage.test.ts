import { describe, expect, it } from '@jest/globals'

import { basicHit, lifestealOf } from '../../main/domain/combat/grid/grid-damage'
import { DEFAULT_GRID_RULES as R } from '../../main/domain/combat/grid/grid-rules'

const atk = (over = {}) => ({
  atk: 100,
  critRate: 0,
  critDmg: 150,
  armorPen: 0,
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
    ).toBe(115)
    expect(
      basicHit(atk({ element: 'FIRE' }), def({ element: 'WATER' }), R, 0.9)
        .damage,
    ).toBe(85)
  })
  it('les règles par défaut : ×1,15 et +15 de critique en avantage, ×0,85 en désavantage', () => {
    expect(R).toMatchObject({
      elementAdvantageMult: 1.15,
      elementAdvantageCritBonus: 15,
      elementDisadvantageMult: 0.85,
    })
  })
  it('l’avantage ajoute sa chance de critique à celle de l’attaquant', () => {
    const fire = atk({ element: 'FIRE', critRate: 5 })
    const nature = def({ element: 'NATURE' })
    // 5 + 15 = 20 % : le tirage 0,19 critique, 0,20 non.
    expect(basicHit(fire, nature, R, 0.19).crit).toBe(true)
    expect(basicHit(fire, nature, R, 0.2).crit).toBe(false)
    // Critique et avantage se multiplient : 100 × 1,5 × 1,15.
    expect(basicHit(fire, nature, R, 0.19).damage).toBe(173)
  })
  it('sans avantage, la chance de critique ne bouge pas', () => {
    const fire = atk({ element: 'FIRE', critRate: 5 })
    for (const target of [def({ element: 'WATER' }), def(), def({ element: 'FIRE' })]) {
      expect(basicHit(fire, target, R, 0.04).crit).toBe(true)
      expect(basicHit(fire, target, R, 0.06).crit).toBe(false)
    }
  })
  it('le bonus suit la règle passée, pas une constante', () => {
    const rules = { ...R, elementAdvantageCritBonus: 40 }
    expect(
      basicHit(atk({ element: 'WATER' }), def({ element: 'FIRE' }), rules, 0.39).crit,
    ).toBe(true)
  })
  it('la défense réduit, la pénétration l’ignore en partie', () => {
    expect(basicHit(atk(), def({ def: 1000 }), R, 0.9).damage).toBe(50)
    // DEF effective 500 → réduction 500 / 1500
    expect(
      basicHit(atk({ armorPen: 50 }), def({ def: 1000 }), R, 0.9).damage,
    ).toBe(67)
  })
  it('rend le vol de vie sur les dégâts infligés', () => {
    expect(lifestealOf(100, 20)).toBe(20)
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
    expect(lifestealOf(100, 300)).toBe(100)
    expect(lifestealOf(100, -10)).toBe(0)
  })
})
