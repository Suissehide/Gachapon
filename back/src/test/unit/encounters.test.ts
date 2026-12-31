import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import {
  BOSS_ELEMENT_BY_CHAPTER,
  BOSS_SPRITE_BY_CHAPTER,
  CHAPTER_COUNT,
  CHAPTER_FAMILIES,
  STAGES_PER_CHAPTER,
} from '../../main/domain/content/campaign.definitions'
import { CAMPAIGN_BOSSES } from '../../main/domain/content/monsters/bosses.definitions'
import {
  CAMPAIGN_SCALES,
  TOWER_SCALES,
  WANDERER_SCALES,
} from '../../main/domain/content/monsters/encounter-scales'
import {
  campaignEncounter,
  campaignMonsters,
  encounterCast,
  encounterPower,
  hasCampaignEncounter,
  raidEncounter,
  stageSize,
  towerEncounter,
  towerMonsters,
  WANDERER_HP_MULT,
  wandererEncounter,
} from '../../main/domain/content/monsters/encounters'
import {
  monsterKey,
  monstersOfFamily,
} from '../../main/domain/content/monsters/monsters.definitions'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
} from '../../main/domain/tower/tower-slots'
import { dummy } from './grid-fixtures'

const MELEE = ['TANK', 'FIGHTER', 'BALANCED', 'ASSASSIN']
const chapters = Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1)
const normals = Array.from({ length: STAGES_PER_CHAPTER - 1 }, (_, i) => i + 1)
const floors = Array.from({ length: TOWER_FLOOR_COUNT }, (_, i) => i + 1)
const keys = (variants: { family: string; element: string }[]) =>
  variants.map((v) => monsterKey(v as never))
const deployB = new Set(DEFAULT_BOARD.deployB.map(cellKey))
const wellPlaced = (units: GridUnit[]) =>
  new Set(units.map((u) => cellKey(u.cell))).size === units.length &&
  units.every((u) => deployB.has(cellKey(u.cell)))
const playable = (units: GridUnit[]) =>
  simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA: [dummy('A0', -1, 0)],
    teamB: units,
    seed: 'x',
    rules: { timeoutMs: 2000 },
  })

describe('tables d’échelles', () => {
  it('ont une valeur par combat', () => {
    expect(CAMPAIGN_SCALES).toHaveLength(CHAPTER_COUNT)
    expect(WANDERER_SCALES).toHaveLength(CHAPTER_COUNT)
    expect(CAMPAIGN_SCALES.every((c) => c.length === STAGES_PER_CHAPTER)).toBe(true)
    expect(WANDERER_SCALES.every((c) => c.length === STAGES_PER_CHAPTER - 1)).toBe(true)
    for (const element of TOWER_ELEMENTS) {
      expect(TOWER_SCALES[element]).toHaveLength(TOWER_FLOOR_COUNT)
    }
  })
})

describe('campagne', () => {
  it('sait dire si un niveau existe dans le contenu', () => {
    expect(hasCampaignEncounter(1, 1)).toBe(true)
    expect(hasCampaignEncounter(CHAPTER_COUNT, 10)).toBe(true)
    for (const [chapter, index] of [[0, 1], [CHAPTER_COUNT + 1, 1], [98, 1], [1, 0], [1, 11], [1.5, 1]]) {
      expect(hasCampaignEncounter(chapter as number, index as number)).toBe(false)
    }
  })

  it('monte de 3 à 5 monstres sur les trois premiers chapitres', () => {
    expect(chapters.map(stageSize)).toEqual([3, 4, ...Array(CHAPTER_COUNT - 2).fill(5)])
  })

  it.each(chapters)('chapitre %i : des monstres de ses familles, variés et bien placés', (chapter) => {
    const families = CHAPTER_FAMILIES[chapter - 1] ?? []
    let previous = ''
    for (const index of normals) {
      const monsters = campaignMonsters(chapter, index)
      expect(monsters).toHaveLength(stageSize(chapter))
      expect(monsters.every((m) => families.includes(m.family))).toBe(true)
      if (monsters.length >= 4) {
        expect(new Set(monsters.map((m) => m.archetype)).size).toBeGreaterThanOrEqual(2)
      }
      const composition = keys(monsters).join()
      expect(composition).not.toBe(previous)
      previous = composition
      const units = campaignEncounter(chapter, index)
      expect(units.map((u) => u.id)).toEqual(monsters.map((_m, i) => `B${i}`))
      expect(wellPlaced(units)).toBe(true)
      expect(() => playable(units)).not.toThrow()
    }
  })

  it('ne double une variante que dans un chapitre au bestiaire trop court', () => {
    for (const chapter of chapters) {
      const pool = new Set(
        (CHAPTER_FAMILIES[chapter - 1] ?? []).flatMap((family) =>
          keys(monstersOfFamily(family)),
        ),
      )
      for (const index of normals) {
        const monsters = campaignMonsters(chapter, index)
        const doubles = monsters.length - new Set(keys(monsters)).size
        expect(doubles).toBe(pool.size > stageSize(chapter) ? 0 : 1)
      }
    }
  })

  it.each(chapters)('chapitre %i : son boss, à son élément, entre deux totems', (chapter) => {
    const units = campaignEncounter(chapter, STAGES_PER_CHAPTER)
    const sprite = BOSS_SPRITE_BY_CHAPTER[chapter - 1] as number
    expect(units).toHaveLength(3)
    expect(units[0]).toMatchObject({
      boss: true,
      element: BOSS_ELEMENT_BY_CHAPTER[chapter - 1],
      spell: CAMPAIGN_BOSSES[sprite]?.spell,
    })
    expect(units.slice(1).every((u) => !u.mobile && !u.boss)).toBe(true)
    expect(wellPlaced(units)).toBe(true)
    expect(() => playable(units)).not.toThrow()
  })

  it('l’échelle multiplie PV, ATQ et DEF, rien d’autre', () => {
    const one = campaignEncounter(8, 5, 1)
    const three = campaignEncounter(8, 5, 3)
    one.forEach((u, i) => {
      const v = three[i] as GridUnit
      expect(v.hp / u.hp).toBeCloseTo(3, 1)
      expect(v.atk / u.atk).toBeCloseTo(3, 1)
      expect(v.def / u.def).toBeCloseTo(3, 0)
      expect([v.spd, v.range, v.cell]).toEqual([u.spd, u.range, u.cell])
    })
    expect(campaignEncounter(8, 5)).toEqual(
      campaignEncounter(8, 5, CAMPAIGN_SCALES[7]?.[4]),
    )
  })
})

describe('tours', () => {
  it.each(TOWER_ELEMENTS)('tour %s : cinq monstres de son élément, variés', (element) => {
    let previous = ''
    for (const floor of floors) {
      const monsters = towerMonsters(element, floor)
      const archetypes = new Set(monsters.map((m) => m.archetype))
      expect(monsters).toHaveLength(5)
      expect(monsters.every((m) => m.element === element)).toBe(true)
      expect(new Set(keys(monsters)).size).toBe(5)
      expect(archetypes.size).toBeGreaterThanOrEqual(3)
      expect(monsters.some((m) => MELEE.includes(m.archetype))).toBe(true)
      expect(monsters.some((m) => !MELEE.includes(m.archetype))).toBe(true)
      const composition = keys(monsters).join()
      expect(composition).not.toBe(previous)
      previous = composition
      const units = towerEncounter(element, floor)
      expect(wellPlaced(units)).toBe(true)
      expect(() => playable(units)).not.toThrow()
    }
  })
})

describe('monstre errant et raid', () => {
  it('l’errant est un monstre du niveau capable de tuer, seul, en boss', () => {
    const KILLERS = ['FIGHTER', 'BALANCED', 'ASSASSIN', 'MAGE', 'RANGER']
    for (const chapter of chapters) {
      for (const index of normals) {
        const [solo, ...rest] = wandererEncounter(chapter, index, 1)
        const team = campaignEncounter(chapter, index, 1)
        const first = team.find((u) => u.spell?.id === solo?.spell?.id) as GridUnit
        expect(first).toBeDefined()
        expect(KILLERS).toContain(solo?.archetype)
        expect(rest).toHaveLength(0)
        expect(solo).toMatchObject({ boss: true, spell: first.spell })
        // À l'arrondi près : les PV sont multipliés avant d'être arrondis.
        expect(
          Math.abs((solo?.hp ?? 0) - first.hp * WANDERER_HP_MULT),
        ).toBeLessThanOrEqual(WANDERER_HP_MULT)
        expect(() => playable([solo as GridUnit])).not.toThrow()
      }
    }
  })

  it('un errant tiré sur un niveau de boss prend le monstre du niveau précédent', () => {
    for (const chapter of chapters) {
      expect(wandererEncounter(chapter, STAGES_PER_CHAPTER)).toEqual(
        wandererEncounter(chapter, STAGES_PER_CHAPTER - 1),
      )
    }
  })

  it.each(TOWER_ELEMENTS)('le boss de raid %s est seul, à ses PV imposés', (element) => {
    const units = raidEncounter(element, 123_456)
    expect(units).toHaveLength(1)
    expect(units[0]).toMatchObject({ boss: true, hp: 123_456, element })
    expect(() => playable(units)).not.toThrow()
  })

  it('la puissance recommandée suit l’échelle du combat', () => {
    expect(encounterPower(campaignEncounter(8, 5, 4))).toBeGreaterThan(
      encounterPower(campaignEncounter(8, 5, 2)) * 1.8,
    )
    expect(encounterPower([])).toBe(0)
  })
})

describe('adversaires présentés', () => {
  it('un boss est présenté seul, sans ses totems', () => {
    let withTotems = 0
    for (let chapter = 1; chapter <= CHAPTER_COUNT; chapter++) {
      const units = campaignEncounter(chapter, 10)
      withTotems += units.length > 1 ? 1 : 0
      expect(encounterCast(units).map((u) => u.id)).toEqual(['B0'])
    }
    expect(withTotems).toBeGreaterThan(0)
  })

  it('un niveau normal garde tous ses monstres', () => {
    expect(encounterCast(campaignEncounter(5, 3))).toHaveLength(5)
  })
})
