import { describe, expect, it, vi } from 'vitest'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
} from '../api/equipment.api.ts'
import type { Card } from '../constants/card.constant.ts'
import { DEFAULT_ECONOMY } from '../queries/useEconomyConfig.ts'
import { adviseLoadout, type LabContext } from './equipWorkshop.ts'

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
  archetype: 'WARRIOR',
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
  baseline: { critRate: 5, critDmg: 50, armorPen: 0, lifesteal: 0 },
}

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
    const plan = adviseLoadout(
      [weak, strong, ring],
      ctx,
      ['atk'],
      ['WEAPON', 'RING'],
    )
    expect(ids(plan)).toEqual(ids([strong, ring]))
  })

  it('ne prend jamais une pièce portée par une autre carte', () => {
    const other = piece('WEAPON', 99, {
      equippedOnId: 'uc-2',
      equippedOnCardName: 'Autre',
    })
    const free = piece('WEAPON', 10)
    const plan = adviseLoadout([other, free], ctx, ['atk'], ['WEAPON'])
    expect(ids(plan)).toEqual([free.id])
  })

  it('ne propose rien quand la carte porte déjà le meilleur', () => {
    const worn = piece('WEAPON', 60, { equippedOnId: UC })
    const free = piece('WEAPON', 10)
    expect(adviseLoadout([worn, free], ctx, ['atk'], ['WEAPON'])).toEqual([])
  })

  it('préfère deux pièces moins fortes qui activent un set', () => {
    const w = piece('WEAPON', 40)
    const r = piece('RING', 40)
    const wSet = piece('WEAPON', 30, { setKey: 'ASSAUT' })
    const rSet = piece('RING', 30, { setKey: 'ASSAUT' })
    const plan = adviseLoadout(
      [w, r, wSet, rSet],
      ctx,
      ['atk'],
      ['WEAPON', 'RING'],
    )
    expect(ids(plan)).toEqual(ids([wSet, rSet]))
  })
})
