import { describe, expect, it } from '@jest/globals'

import { rareBricksOf } from '../../main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { CARD_SPELLS } from '../../main/domain/content/spells/catalog'
import { type CardResult, runTournament } from '../helpers/grid-tournament'

// Tournoi réduit, à graines fixes : une carte sur trois, 20 combats chacune,
// stats égales. Le tournoi complet est scripts/grid-tournament.ts ; celui-ci
// attrape une dérive d'ensemble (un prix, une règle de rythme), pas une carte.
const sample = Object.entries(CARD_SPELLS)
  .filter((_entry, index) => index % 3 === 0)
  .map(([code, { spell }]) => ({ code, spell }))
const result = runTournament(sample, {
  fights: 20,
  level: 1,
  palier: 1,
  flatStats: true,
  seed: 'garde-fou',
})

const mean = (cards: CardResult[], of: (c: CardResult) => number) =>
  cards.reduce((sum, c) => sum + of(c), 0) / cards.length

function groups(key: 'archetype' | 'element'): [string, number][] {
  const by = new Map<string, CardResult[]>()
  for (const card of result.cards) {
    const group = CARD_ROSTER[card.code]?.[key] ?? '?'
    by.set(group, [...(by.get(group) ?? []), card])
  }
  return [...by.entries()].map(([group, cards]) => [
    group,
    mean(cards, (c) => c.score),
  ])
}

describe('équilibre des sorts', () => {
  it.each(groups('archetype'))('archétype %s près de son témoin', (_g, score) => {
    expect(score).toBeGreaterThan(0.42)
    expect(score).toBeLessThan(0.58)
  })

  it.each(groups('element'))('élément %s sans avantage', (_g, score) => {
    expect(score).toBeGreaterThan(0.42)
    expect(score).toBeLessThan(0.58)
  })

  it('finit presque toujours avant la limite de temps', () => {
    expect(mean(result.cards, (c) => c.timeouts / c.fights)).toBeLessThan(0.03)
  })

  it('dure entre 15 et 30 secondes', () => {
    expect(result.medianDurationMs).toBeGreaterThan(15_000)
    expect(result.medianDurationMs).toBeLessThan(30_000)
  })

  it('chaque carte lance son sort, résurrections à part', () => {
    const revives = (code: string): boolean => {
      const spell = CARD_SPELLS[code]?.spell
      return spell !== undefined && rareBricksOf(spell).includes('REVIVE')
    }
    const silent = result.cards.filter((c) => c.casts === 0 && !revives(c.code))
    expect(silent.map((c) => c.code)).toEqual([])
  })
})
