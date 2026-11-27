import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import {
  type GridUnitInput,
  toGridUnit,
} from '../../main/domain/combat/grid/grid-unit-builder'
import type { Spell } from '../../main/domain/combat/grid/spell'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { setBonusesFromConfig } from '../../main/domain/equipment/set-bonuses'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'
import type { CardRarity } from '../../main/types/domain/gacha/gacha.types'

const R = DEFAULT_GRID_RULES
const SPELL: Spell = {
  id: 'sort',
  cost: 100,
  shape: { type: 'TARGET' },
  effects: [{ type: 'DAMAGE', atkPct: 100 }],
}

const codeOf = (rarity: CardRarity, archetype: CardArchetype): string => {
  const found = Object.entries(CARD_ROSTER).find(
    ([, c]) => c.rarity === rarity && c.archetype === archetype,
  )
  if (!found) {
    throw new Error(`Aucune carte ${rarity} ${archetype}`)
  }
  return found[0]
}

const input = (over: Partial<GridUnitInput> = {}): GridUnitInput => ({
  id: 'A0',
  cell: { q: -1, r: 0 },
  code: codeOf('RARE', 'MAGE'),
  level: 1,
  palier: 1,
  finishes: [],
  pieces: [],
  setDefs: setBonusesFromConfig({
    'set.fureurCritDmgPct': 35,
    'set.affutCritRatePct': 25,
    'set.sangsueLifestealPct': 8,
    'set.perceeArmorPenPct': 20,
    'set.assautAtkPct': 16,
    'set.colosseHpPct': 12,
    'set.celeriteSpdPct': 8,
  }),
  baseStats: { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 },
  spell: SPELL,
  ...over,
})

describe('toGridUnit', () => {
  it('donne à une carte nue les stats de sa rareté et de son archétype', () => {
    const base = gridBaseStats('RARE', 'MAGE')
    const code = codeOf('RARE', 'MAGE')
    expect(toGridUnit(input(), R)).toMatchObject({
      id: 'A0',
      cell: { q: -1, r: 0 },
      hp: base.hp,
      atk: base.atk,
      def: base.def,
      spd: 100,
      range: 3,
      mobile: true,
      critRate: 5,
      critDmg: 150,
      element: CARD_ROSTER[code]?.element,
      rarity: 'RARE',
      archetype: 'MAGE',
      level: 1,
    })
  })

  it('monte PV, ATQ et DEF avec le niveau et le palier, pas la vitesse', () => {
    const base = gridBaseStats('RARE', 'MAGE')
    const unit = toGridUnit(input({ level: 11, palier: 2 }), R)
    // +9 % par niveau, ×1,15 par palier.
    expect(unit.atk).toBe(Math.round(base.atk * 1.9 * 1.15))
    expect(unit.hp).toBe(Math.round(base.hp * 1.9 * 1.15))
    expect(unit.spd).toBe(100)
  })

  it('applique l’équipement', () => {
    const piece = {
      bonuses: { atkFlat: 115 },
      level: 0,
      substats: [],
      baseBoost: 0,
      setKey: 'ASSAUT',
    }
    const bare = toGridUnit(input(), R)
    // Le bonus plat grandit avec le niveau de la pièce : au moins sa base.
    expect(toGridUnit(input({ pieces: [piece] }), R).atk).toBeGreaterThanOrEqual(
      bare.atk + 100,
    )
  })

  it('met le sort à l’échelle du palier', () => {
    expect(toGridUnit(input({ palier: 4 }), R).spell?.effects).toEqual([
      { type: 'DAMAGE', atkPct: 124 },
    ])
  })

  it('recopie le nom et l’image pour l’écran', () => {
    expect(
      toGridUnit(input({ name: 'Mage', imageUrl: 'cards/x.png' }), R),
    ).toMatchObject({ name: 'Mage', imageUrl: 'cards/x.png' })
  })

  it('refuse une carte inconnue', () => {
    expect(() => toGridUnit(input({ code: 'XXX-000' }), R)).toThrow(
      /Carte inconnue : XXX-000/,
    )
  })

  it('produit des unités que le moteur accepte', () => {
    const roles: CardArchetype[] = ['TANK', 'FIGHTER', 'MAGE', 'RANGER', 'SUPPORT']
    const team = (side: 'A' | 'B') =>
      roles.map((archetype, i) => {
        const deploy = side === 'A' ? DEFAULT_BOARD.deployA : DEFAULT_BOARD.deployB
        return toGridUnit(
          input({
            id: `${side}${i}`,
            cell: deploy[i] as { q: number; r: number },
            code: codeOf('COMMON', archetype),
            level: 10,
          }),
          R,
        )
      })
    const result = simulateGridBattle({
      board: DEFAULT_BOARD,
      teamA: team('A'),
      teamB: team('B'),
      seed: 'cartes',
    })
    expect(result.log.length).toBeGreaterThan(10)
    expect(result.log.some((e) => e.type === 'CAST')).toBe(true)
  })

  it('seul l’Assassin bondit à l’ouverture', () => {
    const leaps = (archetype: CardArchetype) =>
      toGridUnit(input({ code: codeOf('RARE', archetype) }), R).openingLeap ===
      true
    expect(leaps('ASSASSIN')).toBe(true)
    expect(leaps('FIGHTER')).toBe(false)
  })
})
