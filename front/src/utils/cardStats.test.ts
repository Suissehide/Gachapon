import { describe, expect, it, vi } from 'vitest'

import fixture from './__fixtures__/card-power.json'
import {
  cardPower,
  displayStats,
  type StatBonuses,
  type StatCurve,
  type StuffStatBonuses,
} from './cardStats.ts'

// Les traductions exigent un navigateur ; ces calculs n'en lisent aucune.
vi.mock('../i18n/index.ts', () => ({
  default: { t: (key: string) => key },
  currentLocale: () => 'fr',
}))

const curve = fixture.curve as StatCurve
type Case = (typeof fixture.cases)[number]
const args = (c: Case) =>
  [
    c.base,
    c.level,
    c.finishes as never,
    c.palier,
    c.bonuses as StatBonuses,
    curve,
  ] as const

// Cas écrits par le serveur (back/scripts/grid-card-power-fixture.ts) : ce que
// le combat et le classement calculent pour ces cartes.
describe('stats et puissance d’une carte, à l’identique du serveur', () => {
  it('le jeu de cas couvre des cartes nues et équipées', () => {
    expect(fixture.cases.length).toBeGreaterThan(20)
    expect(fixture.cases.some((c) => c.bonuses.atk.pct > 0)).toBe(true)
    expect(fixture.cases.some((c) => c.finishes.length > 0)).toBe(true)
    expect(fixture.cases.some((c) => c.stuff.armorPen > 0)).toBe(true)
  })

  it.each(fixture.cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const shown = displayStats(...args(c))
    expect({
      hp: shown.pv,
      atk: shown.atq,
      def: shown.def,
      spd: shown.vit,
    }).toEqual(c.stats)
    const [card, level, finishes, palier, bonuses] = args(c)
    const gear = { bonuses, stuff: c.stuff as StuffStatBonuses }
    expect(cardPower(card, level, finishes, palier, gear, curve)).toBe(c.power)
  })
})
