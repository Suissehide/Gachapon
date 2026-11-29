import { describe, expect, it } from '@jest/globals'

import { raidBossAppearance } from '../../../main/domain/raid/raid-boss-appearance'

describe('apparence du boss de raid', () => {
  it('se lit sur une fiche complète comme sur une fiche réduite', () => {
    expect(
      raidBossAppearance({
        baseHp: 100,
        baseAtk: 1,
        baseDef: 0,
        baseSpd: 50,
        level: 1,
        palier: 1,
        appearance: 'monsters/bosses/BOSS-010',
      }),
    ).toBe('monsters/bosses/BOSS-010')
    expect(raidBossAppearance({ appearance: 'monsters/bosses/BOSS-004' })).toBe(
      'monsters/bosses/BOSS-004',
    )
  })

  it('vaut null sans apparence ou sur une fiche mal formée', () => {
    expect(raidBossAppearance({})).toBeNull()
    expect(raidBossAppearance({ appearance: null })).toBeNull()
    expect(raidBossAppearance({ appearance: 12 })).toBeNull()
    expect(raidBossAppearance(null)).toBeNull()
    expect(raidBossAppearance('BOSS')).toBeNull()
  })
})
