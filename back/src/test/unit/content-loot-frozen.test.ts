import { describe, expect, it } from '@jest/globals'

import {
  bossLoot,
  lootTableNormal,
} from '../../main/domain/content/campaign.definitions'
import { buildTowerFloors } from '../../main/domain/content/tower.definitions'
import frozen from './fixtures/content-loot.json'

/**
 * Le butin déjà livré ne bouge pas : celui des 150 premiers niveaux de
 * campagne et des étages 1 à 10 des tours, avec les libellés de ces étages.
 * Un rééquilibrage voulu de ce butin réécrit le fichier figé, exprès.
 */
describe('butin livré figé', () => {
  it('les 150 premiers niveaux de campagne gardent leur butin', () => {
    const entries = Object.entries(frozen.campaign)
    expect(entries).toHaveLength(150)
    for (const [key, expected] of entries) {
      const [c, i] = key.split('-').map(Number) as [number, number]
      const lootTable = i === 10 ? bossLoot(c) : lootTableNormal(c, i)
      expect({ key, lootTable }).toEqual({ key, ...expected })
    }
  })

  it('les étages 1 à 10 des quatre tours gardent butin et libellés', () => {
    const floors = buildTowerFloors().filter((f) => f.index <= 10)
    expect(floors).toHaveLength(Object.keys(frozen.tower).length)
    for (const f of floors) {
      const key = `${f.element}-${f.index}`
      expect({
        key,
        lootTable: f.lootTable,
        labelFr: f.labelFr,
        labelEn: f.labelEn,
      }).toEqual({ key, ...frozen.tower[key as keyof typeof frozen.tower] })
    }
  })
})
