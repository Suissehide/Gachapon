import { describe, expect, it } from '@jest/globals'

import {
  cardBaseStats,
  gridCardPower,
  gridCardStats,
} from '../../main/domain/combat/grid/grid-card-power'
import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import { toPlayerGridUnits } from '../../main/domain/combat/grid/player-units'
import { setBonusesFromConfig } from '../../main/domain/equipment/set-bonuses'
import { DEFAULTS } from '../../main/infra/config/config.service'

// CEN-026 : rare, Mage.
const CODE = 'CEN-026'
const baseStats = { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 }
const setDefs = setBonusesFromConfig(DEFAULTS)
const ATK_PIECE = {
  bonuses: { atkPct: 20 },
  level: 0,
  substats: [],
  baseBoost: 0,
  setKey: 'ASSAUT',
}
const card = (over: Partial<Parameters<typeof gridCardStats>[0]> = {}) => ({
  code: CODE as string | null,
  level: 1,
  palier: 1,
  finishes: [],
  pieces: [],
  setDefs,
  baseStats,
  ...over,
})

describe('stats et puissance de grille d’une carte possédée', () => {
  it('niveau 1, sans équipement : les stats de base de sa rareté et de son archétype', () => {
    const base = gridBaseStats('RARE', 'MAGE')
    expect(gridCardStats(card())).toMatchObject({
      hp: base.hp,
      atk: base.atk,
      def: base.def,
      spd: base.spd,
    })
  })

  it('la puissance monte avec le niveau et avec une pièce d’attaque', () => {
    const bare = gridCardPower(gridCardStats(card()))
    expect(bare).toBeGreaterThan(0)
    expect(gridCardPower(gridCardStats(card({ level: 30 })))).toBeGreaterThan(bare)
    expect(
      gridCardPower(gridCardStats(card({ pieces: [ATK_PIECE] }))),
    ).toBeGreaterThan(bare)
  })

  it('les stats de base servies par l’API sont celles du roster, zéro hors roster', () => {
    const base = gridBaseStats('RARE', 'MAGE')
    expect(cardBaseStats(CODE)).toEqual({
      baseHp: base.hp,
      baseAtk: base.atk,
      baseDef: base.def,
      baseSpd: base.spd,
    })
    const none = { baseHp: 0, baseAtk: 0, baseDef: 0, baseSpd: 0 }
    expect(cardBaseStats(null)).toEqual(none)
    expect(cardBaseStats('XXX-999')).toEqual(none)
  })

  it('sans code de roster : pas de stats, puissance nulle', () => {
    expect(gridCardStats(card({ code: null }))).toBeNull()
    expect(gridCardStats(card({ code: 'XXX-999' }))).toBeNull()
    expect(gridCardPower(null)).toBe(0)
  })

  it('ce sont les stats de l’unité qui entre en combat', () => {
    const input = card({ level: 40, palier: 4, pieces: [ATK_PIECE] })
    const [unit] = toPlayerGridUnits(
      [
        {
          id: 'uc',
          level: input.level,
          palier: input.palier,
          finishes: [],
          displayedFinish: 'NORMAL',
          card: { code: CODE, name: 'Carte', imageUrl: null, rarity: 'RARE' },
          equipment: [
            {
              level: ATK_PIECE.level,
              substats: ATK_PIECE.substats,
              baseBoost: ATK_PIECE.baseBoost,
              equipment: { bonuses: ATK_PIECE.bonuses, setKey: ATK_PIECE.setKey },
            },
          ],
        },
      ],
      { cells: null, baseStats, setDefs, publicUrl: (key) => key },
    )
    const stats = gridCardStats(input)
    expect(stats).not.toBeNull()
    expect({
      hp: Math.round(stats?.hp ?? 0),
      atk: Math.round(stats?.atk ?? 0),
      def: Math.round(stats?.def ?? 0),
      spd: stats?.spd,
    }).toEqual({ hp: unit?.hp, atk: unit?.atk, def: unit?.def, spd: unit?.spd })
  })
})
