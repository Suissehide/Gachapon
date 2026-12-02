import { describe, expect, it } from '@jest/globals'

import { rollVictoryDrop } from '../../main/domain/combat/equipment-drop.domain'
import { battleRefund, freeRuns, withPct } from '../../main/domain/combat/free-battle'
import {
  discountedUpgradeGoldCost,
  upgradeGoldCost,
} from '../../main/domain/equipment/equipment-progression'
import { salvageGoldWithBonus } from '../../main/domain/equipment/equipment.domain'

describe('effets de farm et nœuds à compromis', () => {
  it('freeRuns compte les tirages sous la chance', () => {
    const seq = [0.05, 0.5, 0.09, 0.99]
    let i = 0
    expect(freeRuns(4, 10, () => seq[i++] as number)).toBe(2)
    expect(freeRuns(4, 0, Math.random)).toBe(0)
  })

  it('withPct ne descend jamais sous 0', () => {
    expect(withPct(100, -15)).toBe(85)
    expect(withPct(100, -150)).toBe(0)
    expect(withPct(100, 30)).toBe(130)
  })

  it('salvageGoldWithBonus borné à 0', () => {
    expect(salvageGoldWithBonus(800, -25)).toBe(600)
    expect(salvageGoldWithBonus(800, -200)).toBe(0)
  })

  it('coût d’amélioration : remise négative = surcoût, bornée à [-100, 90]', () => {
    const base = upgradeGoldCost(5, 100, 1.5, 2)
    expect(discountedUpgradeGoldCost(5, 100, 1.5, 2, -10)).toBe(
      Math.round(base * 1.1),
    )
    expect(discountedUpgradeGoldCost(5, 100, 1.5, 2, -500)).toBe(
      Math.round(base * 2),
    )
    expect(discountedUpgradeGoldCost(5, 100, 1.5, 2, 150)).toBe(
      Math.round(base * 0.1),
    )
  })

  it('rollVictoryDrop applique le % de poussière de farm au lot poussière', () => {
    const cfg = {
      'loot.equipmentPct': 60,
      'loot.dustPct': 30,
      'loot.dustMult': 3,
      'loot.energyAmount': 10,
    }
    expect(rollVictoryDrop(40, cfg, () => 0.6, 30).dust).toBe(156)
    expect(rollVictoryDrop(40, cfg, () => 0.6, -12).dust).toBe(106)
    expect(rollVictoryDrop(40, cfg, () => 0.6).dust).toBe(120)
  })
})

describe('battleRefund', () => {
  it('Endurant rembourse tout, quelle que soit l’issue', () => {
    expect(battleRefund(5, true, true, 75)).toBe(5)
    expect(battleRefund(5, false, true, 75)).toBe(5)
  })

  it('Retraite rend une part d’une défaite, arrondie à l’inférieur', () => {
    expect(battleRefund(5, false, false, 25)).toBe(1)
    expect(battleRefund(5, false, false, 75)).toBe(3)
    expect(battleRefund(5, false, false, 0)).toBe(0)
  })

  it('ne rend rien sur une victoire', () => {
    expect(battleRefund(5, true, false, 75)).toBe(0)
  })
})
