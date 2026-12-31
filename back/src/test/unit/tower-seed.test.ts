import { describe, expect, it } from '@jest/globals'

import { lootTableNormal } from '../../main/domain/content/campaign.definitions'
import {
  ENDGAME_TOWER_FLOORS,
  endgameProfileAt,
  endgameSteps,
  towerFloorProfile,
} from '../../../prisma/seed/balance-calibration'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
  buildTowerFloors,
  towerFloorLoot,
} from '../../main/domain/content/tower.definitions'
import { EquipmentSlot } from '../../generated/client'
import {
  CAMPAIGN_EQUIPMENT_SLOTS,
  TOWER_EQUIPMENT_SLOTS,
  TOWER_SLOT_BY_ELEMENT,
} from '../../main/domain/tower/tower-slots'

describe('seed des tours', () => {
  const etages = buildTowerFloors()

  it('produit 100 étages (4 tours x 25)', () => {
    expect(TOWER_FLOOR_COUNT).toBe(25)
    expect(etages).toHaveLength(100)
  })

  it('les ordres des étages 1 à 10 sont ceux d’avant, les ajouts viennent après', () => {
    const anciens = etages.filter((e) => e.index <= 10)
    expect(anciens.map((e) => e.order)).toEqual(
      Array.from({ length: 40 }, (_, i) => i),
    )
    const ordres = (min: number, max: number) =>
      etages.filter((e) => e.index >= min && e.index <= max).map((e) => e.order)
    expect(ordres(11, 20)).toEqual(Array.from({ length: 40 }, (_, i) => 40 + i))
    expect(ordres(21, 25)).toEqual(Array.from({ length: 20 }, (_, i) => 80 + i))
  })

  it('les étages 11 à 25 farment comme le 10, sauf la poussière qui monte, et garantissent une épique', () => {
    const dix = towerFloorLoot(10)
    for (let f = 11; f <= TOWER_FLOOR_COUNT; f++) {
      const loot = towerFloorLoot(f)
      expect([loot.farm.gold, loot.farm.xp]).toEqual([
        dix.farm.gold,
        dix.farm.xp,
      ])
      expect(loot.farm.dust).toBeGreaterThan(towerFloorLoot(f - 1).farm.dust)
      expect([loot.firstClear.gold, loot.firstClear.dust, loot.firstClear.xp]).toEqual([
        dix.firstClear.gold,
        dix.firstClear.dust,
        dix.firstClear.xp,
      ])
      expect(loot.firstClear.guaranteedEquipment).toEqual({ minRarity: 'EPIC' })
    }
  })

  it('la part de légendaire monte de 1 à 3,3 % sur les étages 11 à 25, rien avant', () => {
    expect(
      [11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25].map(
        (f) => (towerFloorLoot(f).farm.equipmentWeights as Record<string, number>).LEGENDARY,
      ),
    ).toEqual([1, 1.2, 1.3, 1.5, 1.7, 1.8, 2, 2.2, 2.3, 2.5, 2.7, 2.8, 3, 3.2, 3.3])
    for (let f = 1; f <= 10; f++) {
      expect(towerFloorLoot(f).farm.equipmentWeights).not.toHaveProperty('LEGENDARY')
    }
  })

  it('de 11 à 20, le joueur de référence avance d’au moins une étape par étage', () => {
    // Départ : le grimpeur de l'étage 10 (épiques n70, 7 pièces épiques
    // n12) ; ses 13 étapes (6 cartes, 7 pièces) se répartissent sur 10
    // étages, toutes faites au 20.
    const depart = towerFloorProfile(10)
    const etapes = endgameSteps(depart)
    expect(etapes).toHaveLength(13)
    let avant = 0
    for (let f = 11; f <= ENDGAME_TOWER_FLOORS; f++) {
      const n = Math.round(((f - 10) * etapes.length) / (ENDGAME_TOWER_FLOORS - 10))
      expect(n).toBeGreaterThan(avant)
      expect(towerFloorProfile(f)).toEqual(
        endgameProfileAt(depart, n, towerFloorProfile(f).target),
      )
      avant = n
    }
  })

  it('le joueur de référence de l’étage 20 est la cible : 3 légendaires n70, 7 pièces légendaires n12', () => {
    const p = towerFloorProfile(ENDGAME_TOWER_FLOORS)
    expect(p.cards).toEqual([0, 1, 2].map(() => ({ rarity: 'LEGENDARY', level: 70 })))
    expect(p.pieces).toEqual(
      Array.from({ length: 7 }, () => ({ rarity: 'LEGENDARY', level: 12 })),
    )
  })

  it('de 21 à 25, l’équipe gagne en rareté à chaque étage, au niveau 70', () => {
    const equipes = [21, 22, 23, 24, 25].map((f) => {
      const p = towerFloorProfile(f)
      expect(p.reinforced).toBe(true)
      expect(p.cards?.every((c) => c.level === 70)).toBe(true)
      return p.cards?.map((c) => c.rarity[0]).join('')
    })
    expect(equipes).toEqual(['EERRR', 'EEERR', 'EEEER', 'EEEEE', 'LLEEE'])
  })

  it('ne couvre que les 4 éléments du cycle, jamais LIGHT ni DARK', () => {
    expect([...TOWER_ELEMENTS].sort()).toEqual(['EARTH', 'FIRE', 'NATURE', 'WATER'])
    for (const e of etages) {
      expect(TOWER_ELEMENTS).toContain(e.element)
    }
  })

  it('associe chaque tour à un slot distinct', () => {
    const slots = Object.values(TOWER_SLOT_BY_ELEMENT)
    expect(new Set(slots).size).toBe(4)
    expect(slots).not.toContain('WEAPON')
    expect(slots).not.toContain('ARMOR')
    expect(slots).not.toContain('RING')
  })

  it('les poids de rareté somment à 100 à chaque étage', () => {
    for (let f = 1; f <= TOWER_FLOOR_COUNT; f++) {
      const total = Object.values(towerFloorLoot(f).farm.equipmentWeights).reduce(
        (a, b) => a + (b as number),
        0,
      )
      expect(total).toBeCloseTo(100, 6)
    }
  })

  it('droppe une pièce garantie à chaque étage', () => {
    for (let f = 1; f <= TOWER_FLOOR_COUNT; f++) {
      expect(towerFloorLoot(f).farm.equipmentDropChance).toBe(1)
    }
  })

  it('la part d EPIC+ croît strictement avec l étage', () => {
    const partEpicPlus = (f: number) => {
      const w = towerFloorLoot(f).farm.equipmentWeights as Record<string, number>
      return (w.EPIC ?? 0) + (w.LEGENDARY ?? 0)
    }
    for (let f = 2; f <= TOWER_FLOOR_COUNT; f++) {
      expect(partEpicPlus(f)).toBeGreaterThanOrEqual(partEpicPlus(f - 1))
    }
    expect(partEpicPlus(10)).toBeGreaterThan(partEpicPlus(1))
  })

  it('le profil de référence exige de plus en plus, étage après étage', () => {
    // La cible n'a de sens que si les profils montent : niveau de carte
    // jamais décroissant, nombre de pièces jamais décroissant, et taux visé
    // jamais croissant (le bas est une porte, le haut un contrôle de build).
    for (let f = 2; f <= TOWER_FLOOR_COUNT; f++) {
      const avant = towerFloorProfile(f - 1)
      const apres = towerFloorProfile(f)
      expect(apres.level).toBeGreaterThanOrEqual(avant.level)
      expect(apres.gearCount).toBeGreaterThanOrEqual(avant.gearCount)
      expect(apres.target).toBeLessThanOrEqual(avant.target)
    }
    // Au-delà de l'étage 6 le joueur est au plafond de niveau : la tour ne
    // demande plus que de l'ÉQUIPEMENT, comme la phase 2 de la campagne.
    expect(towerFloorProfile(TOWER_FLOOR_COUNT).level).toBe(70)
  })

  it('le butin suit sa propre échelle, indépendante de la difficulté', () => {
    const attendu: Record<number, [number, number, number, number]> = {
      1: [200, 120, 40, 10],
      5: [1720, 1032, 344, 51],
      10: [3380, 2028, 676, 145],
    }
    for (const [floor, [fcGold, fcDust, farmGold, farmDust]] of Object.entries(
      attendu,
    )) {
      const loot = towerFloorLoot(Number(floor))
      expect(loot.firstClear.gold).toBe(fcGold)
      expect(loot.firstClear.dust).toBe(fcDust)
      expect(loot.farm.gold).toBe(farmGold)
      expect(loot.farm.dust).toBe(farmDust)
    }
  })

  it('la tour farme moins d’XP mais plus de poussière que la fin de campagne', () => {
    // La campagne garde l'XP ; la tour, qui demande une équipe spécialisée
    // par élément, paie plus de poussière, sinon personne ne la farme.
    const tour = towerFloorLoot(TOWER_FLOOR_COUNT).farm
    const campagne = lootTableNormal(20, 9).farm
    expect(tour.xp).toBeLessThan(campagne.xp)
    expect(tour.dust).toBeGreaterThan(campagne.dust)
  })

  it('chaque étage a ses propres taux de rareté', () => {
    // Monter est récompensé par le BUTIN : deux étages voisins ne doivent jamais partager la même table de raretés,
    // sinon l'étage supérieur n'apporte rien.
    const table = (f: number) =>
      JSON.stringify(towerFloorLoot(f).farm.equipmentWeights)
    for (let f = 2; f <= TOWER_FLOOR_COUNT; f++) {
      expect(table(f)).not.toBe(table(f - 1))
    }
  })
})

describe('CAMPAIGN_EQUIPMENT_SLOTS — pool de drop campagne (G1)', () => {
  it('aucun slot de tour ne peut sortir d\'un drop de campagne', () => {
    for (const slot of TOWER_EQUIPMENT_SLOTS) {
      expect(CAMPAIGN_EQUIPMENT_SLOTS).not.toContain(slot)
    }
  })

  it('tour + campagne recouvrent exactement tout l\'enum EquipmentSlot, sans trou ni doublon', () => {
    const combined = [...TOWER_EQUIPMENT_SLOTS, ...CAMPAIGN_EQUIPMENT_SLOTS].sort()
    expect(combined).toEqual([...Object.values(EquipmentSlot)].sort())
    // Pas de doublon : les deux ensembles partitionnent l'enum.
    expect(new Set(combined).size).toBe(combined.length)
  })

  it('les 3 slots classiques (WEAPON/ARMOR/RING) sont les seuls slots de campagne actuels', () => {
    expect([...CAMPAIGN_EQUIPMENT_SLOTS].sort()).toEqual(
      ['RING', 'ARMOR', 'WEAPON'].sort(),
    )
  })
})
