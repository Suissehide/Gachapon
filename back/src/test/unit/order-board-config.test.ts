import { effectiveBoardConfig } from '../../main/domain/orders/order-board-config'
import { applyPercentDiscount } from '../../main/domain/shared/discount'

describe('effectiveBoardConfig', () => {
  it('Comptoir, Commis et Diplomate s’ajoutent à la config', () => {
    expect(
      effectiveBoardConfig(
        { slots: 3, cooldownMinutes: 240, freeDismissPerDay: 1 },
        { orderSlots: 2, orderCooldownReduction: 60, orderFreeDismiss: 2 },
      ),
    ).toEqual({ slots: 5, cooldownMinutes: 180, freeDismissPerDay: 3 })
    expect(
      effectiveBoardConfig(
        { slots: 3, cooldownMinutes: 30, freeDismissPerDay: 1 },
        { orderSlots: 0, orderCooldownReduction: 60, orderFreeDismiss: 0 },
      ).cooldownMinutes,
    ).toBe(0)
  })
})

describe('remise d’or des niveaux de carte', () => {
  it('30 % sur 1000 donne 700', () => {
    expect(applyPercentDiscount(1000, 30)).toBe(700)
  })
})
