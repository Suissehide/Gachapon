import { beforeAll, describe, expect, it } from '@jest/globals'

import { rareBricksOf } from '../../main/domain/combat/grid/spell-catalog-rules'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { CARD_SPELLS } from '../../main/domain/content/spells/catalog'
import {
  type CardResult,
  runTournament,
  type TournamentResult,
} from '../helpers/grid-tournament'

// Tournoi réduit, à graines fixes : les 602 cartes, 16 combats chacune, stats
// égales. Le tournoi complet est scripts/grid-tournament.ts ; celui-ci attrape
// une dérive d'ensemble (un prix, une règle de rythme), pas une carte. À 8
// combats, les 30 cartes Ténèbres ou Lumière sortaient de la bande au hasard
// d'une graine (59 → 62 % sans dérive réelle : 57 % à 40 combats).
let result: TournamentResult

beforeAll(() => {
  result = runTournament(
    Object.entries(CARD_SPELLS).map(([code, { spell }]) => ({ code, spell })),
    {
      fights: 16,
      level: 1,
      palier: 1,
      flatStats: true,
      witnessFights: 400,
      seed: 'garde-fou',
    },
  )
})

const mean = (cards: CardResult[], of: (c: CardResult) => number) =>
  cards.reduce((sum, c) => sum + of(c), 0) / cards.length

/** Épiques et légendaires ont un sort renforcé exprès : hors comparaison. */
const REINFORCED = new Set(['EPIC', 'LEGENDARY'])

function groups(key: 'archetype' | 'element'): [string, number][] {
  const by = new Map<string, CardResult[]>()
  for (const card of result.cards) {
    if (REINFORCED.has(CARD_ROSTER[card.code]?.rarity ?? '')) {
      continue
    }
    const group = CARD_ROSTER[card.code]?.[key] ?? '?'
    by.set(group, [...(by.get(group) ?? []), card])
  }
  return [...by.entries()].map(([group, cards]) => [
    group,
    mean(cards, (c) => c.score),
  ])
}

/** Les groupes dont le score moyen sort de la bande. */
const drifting = (key: 'archetype' | 'element') =>
  groups(key)
    .filter(([, score]) => score < 0.4 || score > 0.6)
    .map(([group, score]) => `${group} ${(score * 100).toFixed(0)} %`)

describe('équilibre des sorts', () => {
  it('garde chaque archétype près de son témoin', () => {
    expect(drifting('archetype')).toEqual([])
  })

  it('ne donne d’avantage à aucun élément', () => {
    expect(drifting('element')).toEqual([])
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
