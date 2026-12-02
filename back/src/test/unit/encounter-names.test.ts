import { describe, expect, it } from '@jest/globals'

import {
  GENERIC_ENEMY_NAME_EN,
  GENERIC_ENEMY_NAME_FR,
} from '../../main/domain/content/enemies.definitions'
import { CAMPAIGN_BOSSES } from '../../main/domain/content/monsters/bosses.definitions'
import { nameEncounter } from '../../main/domain/content/monsters/encounter-names'
import {
  campaignEncounter,
  towerEncounter,
  wandererEncounter,
} from '../../main/domain/content/monsters/encounters'

const names = (units: { name?: string }[]) => units.map((u) => u.name)

describe('noms des ennemis', () => {
  it('nomme chaque monstre par sa famille, dans la langue demandée', () => {
    const fr = names(nameEncounter(campaignEncounter(1, 1), 'FR'))
    const en = names(nameEncounter(campaignEncounter(1, 1), 'EN'))
    // Un nom de famille, pas le repli « Ennemi N ».
    expect(fr.every((n) => n && !n.startsWith(GENERIC_ENEMY_NAME_FR))).toBe(true)
    expect(en.every((n) => n && !n.startsWith(GENERIC_ENEMY_NAME_EN))).toBe(true)
    expect(fr).not.toEqual(en)
  })

  it('nomme le boss de chapitre et ses totems dans la langue demandée', () => {
    const totems = Object.values(CAMPAIGN_BOSSES).flatMap((b) => b.totems ?? [])
    const bosses = Object.values(CAMPAIGN_BOSSES)
    const fr = names(nameEncounter(campaignEncounter(1, 10), 'FR'))
    const en = names(nameEncounter(campaignEncounter(1, 10), 'EN'))
    expect(fr.length).toBeGreaterThan(1)
    expect(bosses.map((b) => b.nameFr)).toContain(fr[0])
    expect(bosses.map((b) => b.nameEn)).toContain(en[0])
    for (const n of fr.slice(1)) {
      expect(totems.map((t) => t.nameFr)).toContain(n)
    }
    for (const n of en.slice(1)) {
      expect(totems.map((t) => t.nameEn)).toContain(n)
    }
  })

  it('nomme les monstres de tour et le monstre errant', () => {
    for (const units of [towerEncounter('FIRE', 1), wandererEncounter(1, 1)]) {
      for (const n of names(nameEncounter(units, 'FR'))) {
        expect(n).toBeTruthy()
        expect(n?.startsWith(GENERIC_ENEMY_NAME_FR)).toBe(false)
      }
    }
  })

  it('ne laisse pas le nom anglais dans la réponse', () => {
    for (const unit of nameEncounter(campaignEncounter(1, 10), 'EN')) {
      expect(unit).not.toHaveProperty('nameEn')
    }
  })
})

describe('nom du sort', () => {
  it('suit la langue du joueur, sans laisser fuir le nom anglais', () => {
    const boss = (locale: 'FR' | 'EN') =>
      nameEncounter(campaignEncounter(1, 10), locale)[0] as {
        spellName?: string
        spellNameEn?: string
      }
    expect(boss('FR').spellName).toBeTruthy()
    expect(boss('EN').spellName).toBeTruthy()
    expect(boss('FR').spellName).not.toBe(boss('EN').spellName)
    expect(boss('EN').spellNameEn).toBeUndefined()
  })

  it('un monstre porte le nom de son sort, dans la langue du joueur', () => {
    const [fr] = nameEncounter(campaignEncounter(1, 1), 'FR')
    const [en] = nameEncounter(campaignEncounter(1, 1), 'EN')
    expect(fr?.spellName).toBeTruthy()
    expect(en?.spellName).toBeTruthy()
    expect(fr?.spellName).not.toBe(en?.spellName)
    expect(en).not.toHaveProperty('spellNameEn')
  })
})
