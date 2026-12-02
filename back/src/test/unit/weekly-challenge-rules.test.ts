import { describe, expect, it } from '@jest/globals'

import {
  applyWeeklyModifiers,
  isFlawless,
  weeklyChallengeStage,
  weeklyModifiers,
  weeklyRules,
} from '../../main/domain/campaign/weekly-challenge-rules'
import type { GridUnit } from '../../main/domain/combat/grid/grid-simulator'

const unit = (id: string): GridUnit => ({
  id,
  cell: { q: 0, r: 0 },
  hp: 1000,
  atk: 100,
  def: 50,
  spd: 100,
  critRate: 5,
  critDmg: 150,
  armorPen: 0,
  lifesteal: 0,
  range: 1,
  mobile: true,
  element: null,
})

describe('weeklyModifiers', () => {
  it('même semaine, même tirage ; un ou deux modificateurs distincts', () => {
    const seen = new Set<number>()
    for (let d = 0; d < 60; d++) {
      const week = new Date(Date.UTC(2026, 0, 5 + 7 * d))
        .toISOString()
        .slice(0, 10)
      const mods = weeklyModifiers(week)
      expect(weeklyModifiers(week)).toEqual(mods)
      expect(new Set(mods).size).toBe(mods.length)
      seen.add(mods.length)
    }
    expect([...seen].sort()).toEqual([1, 2])
  })
})

describe('weeklyChallengeStage', () => {
  it('le niveau le plus avancé battu, un boss cède la place au niveau 9', () => {
    expect(weeklyChallengeStage({ highestChapter: 1, highestIndex: 0 })).toBe(
      null,
    )
    expect(
      weeklyChallengeStage({ highestChapter: 3, highestIndex: 4 }),
    ).toEqual({ chapter: 3, index: 4 })
    expect(
      weeklyChallengeStage({ highestChapter: 3, highestIndex: 10 }),
    ).toEqual({ chapter: 3, index: 9 })
  })
})

describe('applyWeeklyModifiers / weeklyRules', () => {
  it('sans modificateur, rien ne change', () => {
    expect(applyWeeklyModifiers([unit('B0')], [])).toEqual([unit('B0')])
    expect(weeklyRules(['SWIFT'])).toEqual({})
  })

  it('les modificateurs se cumulent', () => {
    const [u] = applyWeeklyModifiers([unit('B0')], ['GIANTS', 'VAMPIRIC'])
    expect(u?.hp).toBe(1600)
    expect(u?.atk).toBe(67)
    expect(u?.lifesteal).toBe(20)
  })

  it('« Élémentaire » double les écarts d’élément', () => {
    expect(weeklyRules(['ELEMENTAL'])).toEqual({
      elementAdvantageMult: 1.3,
      elementAdvantageCritBonus: 30,
      elementDisadvantageMult: 0.7,
    })
  })
})

describe('isFlawless', () => {
  const team = [unit('A0'), unit('A1')]
  it('une invocation ou un ennemi qui tombe ne compte pas', () => {
    expect(
      isFlawless(team, [
        { type: 'DEATH', unitId: 'B0' },
        { type: 'DEATH', unitId: 'A0+1' },
      ]),
    ).toBe(true)
  })
  it('une carte du joueur tombée, si', () => {
    expect(isFlawless(team, [{ type: 'DEATH', unitId: 'A1' }])).toBe(false)
  })
})
