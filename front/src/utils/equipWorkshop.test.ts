import { describe, expect, it, vi } from 'vitest'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
} from '../api/equipment.api.ts'
import type { Card } from '../constants/card.constant.ts'
import { DEFAULT_ECONOMY } from '../queries/useEconomyConfig.ts'
import {
  adviseLoadout,
  type BuildWeights,
  buildScore,
  buildWeights,
  combatValue,
  type LabContext,
  type LabTotals,
  labBase,
  labTotals,
  toggleTarget,
  usefulStats,
} from './equipWorkshop.ts'

// Les traductions exigent un navigateur ; ces calculs n'en lisent aucune.
vi.mock('../i18n/index.ts', () => ({
  default: { t: (key: string) => key },
  currentLocale: () => 'fr',
}))

const UC = 'uc-1'
const card = {
  id: 'c1',
  code: null,
  name: 'Test',
  imageUrl: null,
  rarity: 'EPIC',
  element: null,
  set: { id: 's', name: 'S' },
  baseHp: 1000,
  baseAtk: 200,
  baseDef: 100,
  baseSpd: 100,
  archetype: 'BALANCED',
} as unknown as Card

const SETS: EquipmentSetDefinition[] = [
  {
    key: 'ASSAUT',
    label: 'Assaut',
    pieces: 2,
    bonus: { label: 'ATQ +50 %', bonuses: { atkPct: 50 } },
  },
]

const ctx: LabContext = {
  card,
  level: 1,
  finishes: [],
  palier: 1,
  userCardId: UC,
  levelScale: 0.1,
  curve: DEFAULT_ECONOMY.card,
  setDefs: SETS,
  baseline: { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 },
}

const DAMAGE: BuildWeights = buildWeights('damage', 'BALANCED', [])

let n = 0
function piece(
  slot: EquipmentInstance['slot'],
  atk: number,
  extra: Partial<EquipmentInstance> = {},
): EquipmentInstance {
  n += 1
  return {
    id: `p${n}`,
    equipmentId: `e${n}`,
    name: `P${n}`,
    slot,
    rarity: 'RARE',
    setKey: 'FUREUR',
    setLabel: 'Fureur',
    imageUrl: null,
    mainStat: 'atkFlat',
    bonuses: { atkFlat: atk },
    equippedOnId: null,
    equippedOnCardName: null,
    obtainedAt: '',
    level: 0,
    substats: [],
    baseBoost: 0,
    nextUpgradeCost: 100,
    ...extra,
  }
}

const ids = (list: EquipmentInstance[]) => list.map((i) => i.id).sort()

describe('équipement conseillé', () => {
  it('pose la meilleure pièce libre de chaque emplacement', () => {
    const weak = piece('WEAPON', 10)
    const strong = piece('WEAPON', 60)
    const ring = piece('RING', 20)
    const plan = adviseLoadout([weak, strong, ring], ctx, DAMAGE, [
      'WEAPON',
      'RING',
    ])
    expect(ids(plan)).toEqual(ids([strong, ring]))
  })

  it('ne prend jamais une pièce portée par une autre carte', () => {
    const other = piece('WEAPON', 99, {
      equippedOnId: 'uc-2',
      equippedOnCardName: 'Autre',
    })
    const free = piece('WEAPON', 10)
    const plan = adviseLoadout([other, free], ctx, DAMAGE, ['WEAPON'])
    expect(ids(plan)).toEqual([free.id])
  })

  it('ne propose rien quand la carte porte déjà le meilleur', () => {
    const worn = piece('WEAPON', 60, { equippedOnId: UC })
    const free = piece('WEAPON', 10)
    expect(adviseLoadout([worn, free], ctx, DAMAGE, ['WEAPON'])).toEqual([])
  })

  it('préfère deux pièces moins fortes qui activent un set', () => {
    const w = piece('WEAPON', 40)
    const r = piece('RING', 40)
    const wSet = piece('WEAPON', 30, { setKey: 'ASSAUT' })
    const rSet = piece('RING', 30, { setKey: 'ASSAUT' })
    const plan = adviseLoadout([w, r, wSet, rSet], ctx, DAMAGE, [
      'WEAPON',
      'RING',
    ])
    expect(ids(plan)).toEqual(ids([wSet, rSet]))
  })
})

describe('valeur en combat', () => {
  const totals: LabTotals = {
    hp: 4000,
    atk: 600,
    def: 200,
    spd: 100,
    critRate: 5,
    critDmg: 150,
    armorPen: 0,
    lifesteal: 0,
    power: 0,
  }
  const gain = (change: Partial<LabTotals>, weights = DAMAGE, from = totals) =>
    combatValue({ ...from, ...change }, weights) - combatValue(from, weights)

  it('ne fait pas passer un point de dégâts crit pour un point d’ATQ', () => {
    expect(gain({ critDmg: 160 })).toBeLessThan(gain({ atk: 660 }) / 5)
  })

  it('vaut plus de dégâts crit quand le taux crit est haut', () => {
    const critical = { ...totals, critRate: 60 }
    expect(gain({ critDmg: 160 }, DAMAGE, critical)).toBeGreaterThan(
      gain({ critDmg: 160 }) * 3,
    )
  })

  it('suit le build : l’ATQ pour les dégâts, les PV pour la survie', () => {
    const survival = buildWeights('survival', 'BALANCED', [])
    expect(gain({ atk: 660 })).toBeGreaterThan(gain({ hp: 4400 }))
    expect(gain({ atk: 660 }, survival)).toBeLessThan(
      gain({ hp: 4400 }, survival),
    )
  })

  it('« Conseillé » suit l’archétype : dégâts pour un Tireur, PV pour un Tank', () => {
    const top = (archetype: 'RANGER' | 'MAGE' | 'TANK') =>
      usefulStats(totals, buildWeights('advised', archetype, []))[0]
    expect(top('TANK')).toBe('hp')
    expect(top('RANGER')).not.toBe('hp')
    expect(top('MAGE')).not.toBe('hp')
  })

  it('à parts égales, le score est la puissance', () => {
    const even: BuildWeights = { offense: 0.5, survival: 0.5, accent: {} }
    const worn = piece('RING', 5, {
      equippedOnId: UC,
      substats: [
        { key: 'critRatePct', value: 12 },
        { key: 'armorPenPct', value: 9 },
      ] as EquipmentInstance['substats'],
    })
    const t = labTotals([worn], ctx)
    expect(buildScore(t, labBase(ctx), even)).toBe(t.power)
  })

  it('part de la puissance de la carte nue, quel que soit le build', () => {
    const base = labBase(ctx)
    expect(buildScore(base, base, DAMAGE)).toBe(base.power)
  })

  it('ne compte pas le taux crit au-delà de 100 %', () => {
    expect(
      gain({ critRate: 120 }, DAMAGE, { ...totals, critRate: 100 }),
    ).toBeCloseTo(0)
  })

  it('met en tête la stat visée à la main', () => {
    const weights = buildWeights('custom', 'BALANCED', ['lifesteal', 'def'])
    expect(usefulStats(totals, weights)[0]).toBe('lifesteal')
  })

  it('montre PV puis DEF pour la survie, même quand la DEF rapporte peu', () => {
    const weights = buildWeights('survival', 'BALANCED', [])
    expect(usefulStats(totals, weights)).toEqual(['hp', 'def'])
  })

  it('garde trois stats visées, la dernière cédant sa place', () => {
    expect(toggleTarget(['hp', 'atk', 'def'], 'spd')).toEqual([
      'hp',
      'atk',
      'spd',
    ])
    expect(toggleTarget(['hp', 'atk'], 'hp')).toEqual(['atk'])
  })
})
