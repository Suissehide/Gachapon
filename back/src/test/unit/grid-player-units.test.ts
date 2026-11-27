import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { defaultFormation } from '../../main/domain/combat/grid/formation'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import {
  type PlayerCardRow,
  toPlayerGridUnits,
} from '../../main/domain/combat/grid/player-units'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { cardSpell } from '../../main/domain/content/spells/catalog'
import { setBonusesFromConfig } from '../../main/domain/equipment/set-bonuses'
import { DEFAULTS } from '../../main/infra/config/config.service'
import { dummy } from './grid-fixtures'

const opts = {
  cells: null as unknown,
  baseStats: { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 },
  setDefs: setBonusesFromConfig(DEFAULTS),
  publicUrl: (key: string) => `https://cdn.test/${key}`,
}
const row = (code: string | null, over: Partial<PlayerCardRow> = {}): PlayerCardRow => ({
  id: `uc-${code}`,
  level: 20,
  palier: 2,
  finishes: [],
  displayedFinish: 'NORMAL',
  card: { code, name: `Carte ${code}`, imageUrl: `cards/${code}.png`, rarity: 'RARE' },
  equipment: [],
  ...over,
})
const archetypes = (codes: string[]) =>
  codes.map((code) => CARD_ROSTER[code]?.archetype as never)

describe('toPlayerGridUnits', () => {
  const codes = ['HUM-030', 'HUM-035']

  it('rend une unité par carte, avec son sort et de quoi l’afficher', () => {
    const units = toPlayerGridUnits(codes.map((c) => row(c)), opts)
    expect(units.map((u) => u.id)).toEqual(['A0', 'A1'])
    units.forEach((u, i) => {
      const code = codes[i] as string
      expect(u.spell?.id).toBe(cardSpell(code).spell.id)
      expect(u.hp).toBeGreaterThan(0)
      expect(u).toMatchObject({
        name: `Carte ${code}`,
        rarity: CARD_ROSTER[code]?.rarity,
        imageUrl: `https://cdn.test/cards/${code}.png`,
        level: 20,
      })
    })
  })

  it('suit le placement enregistré, le placement par défaut sinon', () => {
    const cells = [
      { q: -3, r: 1 },
      { q: -1, r: 1 },
    ]
    const rows = codes.map((c) => row(c))
    expect(toPlayerGridUnits(rows, { ...opts, cells }).map((u) => u.cell)).toEqual(cells)
    const fallback = defaultFormation(archetypes(codes))
    expect(toPlayerGridUnits(rows, opts).map((u) => u.cell)).toEqual(fallback)
    expect(
      toPlayerGridUnits(rows, { ...opts, cells: [cells[0]] }).map((u) => u.cell),
    ).toEqual(fallback)
  })

  it('porte l’équipement de la carte', () => {
    const bare = toPlayerGridUnits([row('HUM-030')], opts)[0]
    const geared = toPlayerGridUnits(
      [
        row('HUM-030', {
          equipment: [
            {
              level: 0,
              substats: [],
              baseBoost: 0,
              equipment: { bonuses: { atkFlat: 50 }, setKey: 'ASSAUT' },
            },
          ],
        }),
      ],
      opts,
    )[0]
    expect(geared?.atk).toBeGreaterThan(bare?.atk ?? 0)
  })

  it('refuse une carte sans code de roster, en la nommant', () => {
    expect(() =>
      toPlayerGridUnits([row('HUM-030'), row(null)], opts),
    ).toThrow(/Carte null/)
    try {
      toPlayerGridUnits([row(null)], opts)
    } catch (error) {
      expect((error as { output?: { statusCode: number } }).output?.statusCode).toBe(400)
    }
  })

  it('donne une équipe que le moteur accepte', () => {
    const units = toPlayerGridUnits(
      ['HUM-030', 'HUM-037', 'HUM-035', 'HUM-021', 'HUM-001'].map((c) => row(c)),
      opts,
    )
    expect(() =>
      simulateGridBattle({
        board: DEFAULT_BOARD,
        teamA: units,
        teamB: [dummy('B0', 1, 0)],
        seed: 'x',
      }),
    ).not.toThrow()
  })
})
