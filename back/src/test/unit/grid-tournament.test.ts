import { describe, expect, it } from '@jest/globals'

import type { Spell } from '../../main/domain/combat/grid/spell'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import {
  REFERENCE_TEAM,
  runTournament,
  type TournamentOptions,
} from '../helpers/grid-tournament'

const OPTIONS: TournamentOptions = {
  fights: 200,
  level: 1,
  palier: 1,
  seed: 'tournoi',
}
// Le poste du Mage de référence.
const MAGE = REFERENCE_TEAM[2]?.code as string
const ASSASSIN = Object.entries(CARD_ROSTER).find(
  ([, c]) => c.archetype === 'ASSASSIN',
)?.[0] as string

const blast = (atkPct: number, cost = 100): Spell => ({
  id: 'essai',
  cost,
  shape: { type: 'ALL_ENEMIES' },
  effects: [{ type: 'DAMAGE', atkPct }],
})

const rateOf = (spell: Spell) =>
  runTournament([{ code: MAGE, spell }], OPTIONS).cards[0]

describe('tournoi des sorts', () => {
  it('la référence contre elle-même ne favorise aucun camp', () => {
    const { mirrorWinRate, cards } = runTournament([], {
      ...OPTIONS,
      fights: 400,
    })
    expect(mirrorWinRate).toBeGreaterThan(0.45)
    expect(mirrorWinRate).toBeLessThan(0.55)
    expect(cards).toEqual([])
  })

  it('compare un poste de référence à 50 %, les autres à leur témoin mesuré', () => {
    const { witnesses, cards } = runTournament(
      [
        { code: MAGE, spell: blast(100) },
        { code: ASSASSIN, spell: blast(100) },
      ],
      { ...OPTIONS, fights: 40, witnessFights: 200 },
    )
    expect(witnesses.MAGE).toBe(0.5)
    // Un Assassin occupe le poste du Combattant : son témoin se mesure.
    expect(witnesses.ASSASSIN).toBeGreaterThan(0.05)
    expect(witnesses.ASSASSIN).toBeLessThan(0.75)
    expect(witnesses.ASSASSIN).not.toBe(0.5)
    for (const card of cards) {
      const base = card.code === MAGE ? 0.5 : (witnesses.ASSASSIN as number)
      expect(card.score).toBeCloseTo(card.winRate - base + 0.5, 10)
    }
  })

  it('refuse une carte inconnue', () => {
    expect(() =>
      runTournament([{ code: 'XXX-000', spell: blast(100) }], OPTIONS),
    ).toThrow(/Carte inconnue : XXX-000/)
  })

  it('une carte au sort de référence reste autour de 50 %', () => {
    const result = rateOf(REFERENCE_TEAM[2]?.spell as Spell)
    expect(result?.winRate).toBeGreaterThan(0.4)
    expect(result?.winRate).toBeLessThan(0.6)
  })

  it('un sort trop fort sort par le haut, un sort inoffensif par le bas', () => {
    expect(rateOf(blast(300))?.winRate).toBeGreaterThan(0.55)
    expect(rateOf(blast(1))?.winRate).toBeLessThan(0.45)
  })

  it('compte les lancements, et les cartes qui ne lancent jamais', () => {
    expect(rateOf(blast(100))?.casts).toBeGreaterThan(50)
    expect(rateOf(blast(100, 100_000))?.casts).toBe(0)
  })

  it('rend le même résultat pour la même graine', () => {
    const entrants = [{ code: MAGE, spell: blast(120) }]
    expect(runTournament(entrants, OPTIONS)).toEqual(
      runTournament(entrants, OPTIONS),
    )
  })
})
