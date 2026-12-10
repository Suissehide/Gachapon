import { describe, expect, it } from '@jest/globals'
import {
  applyPercentDiscount,
  applyShopDiscount,
} from '../../main/domain/shared/discount'

describe('applyPercentDiscount', () => {
  it('applique le pourcentage avec arrondi', () => {
    expect(applyPercentDiscount(1000, 15)).toBe(850)
    expect(applyPercentDiscount(4500, 10)).toBe(4050)
    expect(applyPercentDiscount(333, 5)).toBe(316)
  })
  it('0 % = prix inchangé', () => {
    expect(applyPercentDiscount(810, 0)).toBe(810)
  })
  it('ne descend jamais sous zéro et clampe les % hors bornes', () => {
    expect(applyPercentDiscount(100, 150)).toBe(0)
    expect(applyPercentDiscount(100, -10)).toBe(100)
  })
})

describe('applyShopDiscount', () => {
  it('arrondit le prix remisé à un pas lisible', () => {
    // Boosts à 18 % de remise : 328 et 1 312 avant arrondi.
    expect(applyShopDiscount(400, 18)).toBe(330)
    expect(applyShopDiscount(1600, 18)).toBe(1300)
    expect(applyShopDiscount(45000, 18)).toBe(36900)
    expect(applyShopDiscount(80, 18)).toBe(65)
  })
  it('sans remise, garde le prix de base tel quel', () => {
    expect(applyShopDiscount(1450, 0)).toBe(1450)
  })
  it("ne dépasse jamais le prix de base", () => {
    expect(applyShopDiscount(1005, 0.4)).toBeLessThanOrEqual(1005)
  })
})
