import { ELEMENTS } from '../../main/domain/combat/element'
import { ACHIEVEMENT_DEFINITIONS } from '../../main/domain/content/achievements.definitions'
import {
  FAMILY_ELEMENTS,
  type FamilySlug,
} from '../../main/domain/content/bestiary.definitions'
import {
  CAMPAIGN_TARGETS,
  campaignProfile,
} from '../../../prisma/seed/balance-calibration'
import {
  BOSS_ELEMENT_BY_CHAPTER,
  BOSS_SPRITE_BY_CHAPTER,
  bossLoot,
  CHAPTER_COUNT,
  CHAPTER_FAMILIES,
  curvePosition,
  difficultyMult,
  LEGACY_CHAPTERS,
  lootTableNormal,
  PRESTIGE_CHAPTER,
  STAGES_PER_CHAPTER,
} from '../../main/domain/content/campaign.definitions'

const TOTAL_STAGES = CHAPTER_COUNT * STAGES_PER_CHAPTER

const chapitres = Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1)
/** La campagne d'origine, avant les chapitres de fin de jeu. */
const chapitresOrigine = chapitres.filter((c) => c <= LEGACY_CHAPTERS)
const LEGACY_STAGES = LEGACY_CHAPTERS * STAGES_PER_CHAPTER
const etagesNormaux = [1, 2, 3, 4, 5, 6, 7, 8, 9]
/** Chapitre et étage d'un numéro d'étage global. */
const coord = (n: number) =>
  [
    Math.ceil(n / STAGES_PER_CHAPTER),
    ((n - 1) % STAGES_PER_CHAPTER) + 1,
  ] as const

describe('lootTableNormal — butin lissé sur la difficulté', () => {
  it('premier passage = barème × difficulté^0,75 × 81/135 (total de référence)', () => {
    // Les 135 étages normaux paient ce que payaient les 81 de la campagne de
    // référence : chaque premier passage en touche la part 81/135.
    for (const [c, i] of [[1, 1], [4, 6], [LEGACY_CHAPTERS, 9]] as const) {
      const fc = lootTableNormal(c, i).firstClear
      const echelle = difficultyMult(c, i) ** 0.75 * (81 / 135)
      expect(fc.gold).toBe(Math.round(120 * echelle))
      expect(fc.dust).toBe(Math.round(30 * echelle))
      expect(fc.xp).toBe(Math.round(7 * echelle))
    }
  })

  it('pas d’équipement garanti avant la position 3 de la courbe', () => {
    for (let n = 1; curvePosition(n) < 3; n++) {
      expect(lootTableNormal(...coord(n)).firstClear.guaranteedEquipment).toBe(
        undefined,
      )
    }
    expect(lootTableNormal(1, 5).firstClear.guaranteedEquipment).toEqual({
      minRarity: 'COMMON',
    })
  })

  it('autant de pièces garanties que la campagne de référence (88)', () => {
    // 79 étages normaux (3 à 89) + 9 boss dans la campagne de référence.
    let pieces = 0
    for (let n = 1; n <= LEGACY_STAGES; n++) {
      const [c, i] = coord(n)
      const fc =
        i === STAGES_PER_CHAPTER
          ? bossLoot(c).firstClear
          : lootTableNormal(c, i).firstClear
      if (fc.guaranteedEquipment) {
        pieces++
      }
    }
    expect(pieces).toBe(88)
  })

  // Le défaut que la linéarisation corrige : tout dépendait de `stageIndex`,
  // donc se réinitialisait à chaque chapitre — 9-3 lâchait le même butin que
  // 1-3, et le plancher COMMON ne tombait que sur l'index 3.
  it('le plancher de premier passage progresse sur la campagne entière', () => {
    const ordre = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC']
    const planchers: number[] = []
    for (let n = 1; n <= TOTAL_STAGES; n++) {
      const [c, i] = coord(n)
      const plancher =
        i === STAGES_PER_CHAPTER
          ? undefined
          : lootTableNormal(c, i).firstClear.guaranteedEquipment?.minRarity
      if (plancher) {
        planchers.push(ordre.indexOf(plancher))
      }
    }
    expect(planchers[0]).toBe(0)
    expect(planchers[planchers.length - 1]).toBe(3)
    for (let k = 1; k < planchers.length; k++) {
      expect(planchers[k]).toBeGreaterThanOrEqual(planchers[k - 1] ?? 0)
    }
  })

  it('les communes décroissent strictement du début à la fin de la campagne', () => {
    const communes: number[] = []
    for (const c of chapitresOrigine) {
      for (const i of etagesNormaux) {
        communes.push(lootTableNormal(c, i).farm.equipmentWeights.COMMON ?? 0)
      }
    }
    for (let n = 1; n < communes.length; n++) {
      expect(communes[n]).toBeLessThan(communes[n - 1])
    }
    expect(communes[0]).toBe(90)
    // Les communes s'éteignent au bout de la campagne au lieu de se réarmer
    // à chaque chapitre.
    expect(communes[communes.length - 1]).toBeLessThanOrEqual(1)
    expect(
      lootTableNormal(LEGACY_CHAPTERS, 10).farm.equipmentWeights.COMMON ?? 0,
    ).toBe(0)
  })

  it('le farm 1-1 reste au plancher historique (50 gold / 4 dust / 6 xp)', () => {
    const farm = lootTableNormal(1, 1).farm
    expect(farm.gold).toBe(50)
    expect(farm.dust).toBe(4)
    expect(farm.xp).toBe(6)
  })

  it('le farm est CONTINU au changement de chapitre (3-1 > 2-9)', () => {
    // Ancienne courbe : 3-1 rapportait 9 dust contre 18 pour 2-9.
    expect(lootTableNormal(3, 1).farm.dust).toBeGreaterThan(
      lootTableNormal(2, 9).farm.dust,
    )
  })
})

describe('bossLoot — farm du boss calé sur le chapitre suivant', () => {
  it('farm boss N-10 = farm de l’étage (N+1)-2', () => {
    for (let chapter = 1; chapter < CHAPTER_COUNT; chapter++) {
      expect(bossLoot(chapter).farm).toEqual(lootTableNormal(chapter + 1, 2).farm)
    }
  })

  it('le boss ne farme pas mieux que les étages plus durs du chapitre suivant', () => {
    // Ce qui rapporte, par combat : or, poussière, XP, et l'espérance de
    // pièces épiques ou mieux.
    const valeur = (farm: ReturnType<typeof bossLoot>['farm']) => {
      const w = farm.equipmentWeights as Record<string, number>
      return [
        farm.gold,
        farm.dust,
        farm.xp,
        farm.equipmentDropChance * ((w.EPIC ?? 0) + (w.LEGENDARY ?? 0)),
        farm.cardChance,
      ]
    }
    for (let chapter = 1; chapter < CHAPTER_COUNT; chapter++) {
      const boss = valeur(bossLoot(chapter).farm)
      const avant = valeur(lootTableNormal(chapter, 9).farm)
      const apres = valeur(lootTableNormal(chapter + 1, 3).farm)
      boss.forEach((v, k) => {
        expect(v).toBeGreaterThanOrEqual(avant[k] ?? 0)
        expect(v).toBeLessThanOrEqual(apres[k] ?? 0)
      })
    }
  })

  it('les chances de drop ne retombent jamais d’un étage au suivant', () => {
    let drop = 0
    let card = 0
    for (const c of chapitres) {
      for (const i of etagesNormaux) {
        const farm = lootTableNormal(c, i).farm
        expect(farm.equipmentDropChance).toBeGreaterThanOrEqual(drop)
        expect(farm.cardChance).toBeGreaterThanOrEqual(card)
        drop = farm.equipmentDropChance
        card = farm.cardChance
      }
    }
  })

  it('les 15 boss rapportent ce que rapportaient les 9 de référence', () => {
    // Référence : 1650 or × 1,5^(k-1), k = 1..9.
    let reference = 0
    for (let k = 1; k <= 9; k++) {
      reference += 1650 * 1.5 ** (k - 1)
    }
    const total = chapitresOrigine.reduce((s, c) => s + bossLoot(c).firstClear.gold, 0)
    expect(total / reference).toBeCloseTo(1, 2)
  })

  it('cartes garanties : 3 rares, 5 épiques, 1 légendaire au boss final', () => {
    const cartes = chapitresOrigine
      .map((c) => bossLoot(c).firstClear.guaranteedCard?.minRarity)
      .filter((r) => r !== undefined)
    expect(cartes).toEqual([
      'RARE',
      'RARE',
      'RARE',
      'EPIC',
      'EPIC',
      'EPIC',
      'EPIC',
      'EPIC',
      'LEGENDARY',
    ])
    expect(bossLoot(LEGACY_CHAPTERS).firstClear.guaranteedCard).toEqual({
      minRarity: 'LEGENDARY',
    })
    expect(bossLoot(1).firstClear.guaranteedEquipment).toEqual({
      minRarity: 'RARE',
    })
  })
})

describe('éléments des monstres — un élément par famille de bestiaire', () => {
  it('chaque famille du bestiaire a un élément valide', () => {
    const families = Object.keys(FAMILY_ELEMENTS) as FamilySlug[]
    expect(families.length).toBe(14)
    for (const fam of families) {
      expect(ELEMENTS).toContain(FAMILY_ELEMENTS[fam])
    }
  })
})

describe('boss de chapitre', () => {
  it('chaque boss a un élément absent des mobs de son chapitre', () => {
    expect(BOSS_ELEMENT_BY_CHAPTER).toHaveLength(CHAPTER_COUNT)
    for (const chapter of chapitres) {
      const bossElement = BOSS_ELEMENT_BY_CHAPTER[chapter - 1]
      if (!bossElement) {
        throw new Error(`Pas d'élément de boss pour le chapitre ${chapter}`)
      }
      expect(ELEMENTS).toContain(bossElement)
      const mobElements = new Set(
        (CHAPTER_FAMILIES[chapter - 1] ?? []).map((f) => FAMILY_ELEMENTS[f]),
      )
      expect(mobElements.size).toBeGreaterThan(0)
      expect(mobElements.has(bossElement)).toBe(false)
    }
  })

  it('sprites de boss existants, jamais ceux du raid (BOSS-010..013)', () => {
    const sprites = [...BOSS_SPRITE_BY_CHAPTER]
    expect(sprites).toHaveLength(CHAPTER_COUNT)
    // Distincts sur la campagne d'origine ; les chapitres de fin de jeu
    // reprennent les boss des dix premiers.
    expect(new Set(sprites.slice(0, LEGACY_CHAPTERS)).size).toBe(LEGACY_CHAPTERS)
    expect(sprites.slice(LEGACY_CHAPTERS)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 14, 15])
    for (const numero of sprites) {
      expect(numero).toBeGreaterThanOrEqual(1)
      expect(numero).toBeLessThanOrEqual(19)
      expect(numero >= 10 && numero <= 13).toBe(false)
    }
  })
})

describe('joueur de référence et butin de la campagne', () => {
  it('le joueur de référence de 1-1 et 1-2 ne porte aucune pièce', () => {
    // Un nouveau joueur n'a aucune pièce avant le premier passage de l'étage 3.
    expect(campaignProfile(1, 1).pieces).toEqual([])
    expect(campaignProfile(1, 2).pieces).toEqual([])
  })

  it('le farm suit la position sur la courbe, pas l’étage', () => {
    // Le butin de campagne passe par `difficultyMult` (CURVE_A/CURVE_B) : le
    // boss final est à la position 90, comme le 9-10 de la campagne de
    // référence.
    expect(lootTableNormal(1, 1).farm.gold).toBe(50)
    expect(lootTableNormal(LEGACY_CHAPTERS, 10).farm.gold).toBe(
      Math.round(50 * ((1 + 0.08 * 89) ** 2.5) ** 0.585),
    )
  })
})

describe('fin de jeu — chapitres 16 à 25', () => {
  const nouveaux = Array.from(
    { length: (CHAPTER_COUNT - LEGACY_CHAPTERS) * STAGES_PER_CHAPTER },
    (_, k) => LEGACY_STAGES + 1 + k,
  )
  const loot = (n: number) => {
    const [c, i] = coord(n)
    return i === STAGES_PER_CHAPTER ? bossLoot(c) : lootTableNormal(c, i)
  }

  it('vingt-cinq chapitres, prestige au 20, la courbe d’origine finit toujours à 15-10', () => {
    expect(CHAPTER_COUNT).toBe(25)
    expect(PRESTIGE_CHAPTER).toBe(20)
    expect(LEGACY_CHAPTERS).toBe(15)
    expect(curvePosition(LEGACY_STAGES)).toBe(90)
    expect(curvePosition(LEGACY_STAGES + 1)).toBeGreaterThan(90)
  })

  it('le farm des étages 151-250 est celui du boss 15-10, sauf la poussière qui monte', () => {
    // Le boss 15-10 farme comme l'étage 152 : 151 est un cran en dessous,
    // tout ce qui suit est au plafond — sauf la poussière, qui suit la courbe.
    const plafond = bossLoot(LEGACY_CHAPTERS).farm
    for (const n of nouveaux) {
      const farm = loot(n).farm
      if (n >= LEGACY_STAGES + 2) {
        expect({ ...farm, dust: plafond.dust }).toEqual(plafond)
        expect(farm.dust).toBeGreaterThanOrEqual(plafond.dust)
      } else {
        expect(farm.gold).toBeLessThanOrEqual(plafond.gold)
        expect(farm.dust).toBeLessThanOrEqual(plafond.dust)
        expect(farm.xp).toBeLessThanOrEqual(plafond.xp)
      }
    }
  })

  it('le premier passage des étages normaux ne dépasse pas celui de 16-2', () => {
    const plafond = lootTableNormal(LEGACY_CHAPTERS + 1, 2).firstClear
    for (const n of nouveaux.filter((n) => n % STAGES_PER_CHAPTER !== 0)) {
      const fc = loot(n).firstClear
      expect(fc.gold).toBeLessThanOrEqual(plafond.gold)
      expect(fc.dust).toBeLessThanOrEqual(plafond.dust)
      expect(fc.xp).toBeLessThanOrEqual(plafond.xp)
    }
  })

  it('les boss 16-25 paient comme le 15, plus une carte et une pièce légendaires', () => {
    const quinze = bossLoot(LEGACY_CHAPTERS).firstClear
    for (let c = LEGACY_CHAPTERS + 1; c <= CHAPTER_COUNT; c++) {
      const fc = bossLoot(c).firstClear
      expect([fc.gold, fc.dust, fc.xp]).toEqual([
        quinze.gold,
        quinze.dust,
        quinze.xp,
      ])
      expect(fc.guaranteedEquipment).toEqual({ minRarity: 'LEGENDARY' })
      expect(fc.guaranteedCard).toEqual({ minRarity: 'LEGENDARY' })
    }
  })

  it('le joueur de référence de 20-10 est la cible : 3 légendaires n70, 7 pièces légendaires n12', () => {
    const p = campaignProfile(PRESTIGE_CHAPTER, STAGES_PER_CHAPTER)
    expect(p.cards).toEqual(
      [0, 1, 2].map(() => ({ rarity: 'LEGENDARY', level: 70 })),
    )
    expect(p.pieces).toEqual(
      Array.from({ length: 7 }, () => ({ rarity: 'LEGENDARY', level: 12 })),
    )
    expect(p.target).toBe(CAMPAIGN_TARGETS.boss)
  })

  it('les chapitres 21 à 25 visent une équipe d’épiques, puis de légendaires', () => {
    const equipe = (c: number, i: number) =>
      campaignProfile(c, i).cards?.map((card) => card.rarity[0]).join('')
    expect(equipe(PRESTIGE_CHAPTER + 1, 1)).toBe('ERRRR')
    expect(equipe(CHAPTER_COUNT, STAGES_PER_CHAPTER)).toBe('LLEEE')
  })

  it('des succès marquent l’entrée aux chapitres 17, 20 et 25', () => {
    const seuils = ACHIEVEMENT_DEFINITIONS.filter(
      (a) => a.criterion.type === 'CAMPAIGN_CHAPTER_REACHED',
    ).map((a) => (a.criterion as { threshold: number }).threshold)
    expect(seuils).toEqual(expect.arrayContaining([17, PRESTIGE_CHAPTER, CHAPTER_COUNT]))
  })
})
