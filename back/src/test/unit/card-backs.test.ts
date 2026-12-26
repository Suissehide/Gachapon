import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from '@jest/globals'

import {
  cardBackProgress,
  earnedCardBacks,
} from '../../main/domain/card-backs/card-back-rules'
import {
  CARD_BACKS,
  cardBackByCode,
} from '../../main/domain/content/card-backs.definitions'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { SHOP_ITEMS } from '../../main/domain/content/shop.definitions'
import type { CardBackFacts } from '../../main/types/domain/card-backs/card-backs.types'

const NOTHING: CardBackFacts = {
  towerFloors: {},
  legendaries: 0,
  holoLegendary: false,
  raidWins: 0,
  prestigeRank: 0,
  bestStreak: 0,
  ordersDelivered: 0,
  astralPulled: false,
  families: {},
  cards: { owned: 0, total: 602 },
  chaptersCleared: 0,
  flawlessWeeks: 0,
  pulls: 0,
}
const earned = (facts: Partial<CardBackFacts>, owned: string[] = []) =>
  earnedCardBacks(CARD_BACKS, new Set(owned), { ...NOTHING, ...facts })

// Les tests tournent depuis back/ en ESM, où __dirname n'est pas celui du test.
const REPO = join(process.cwd(), '..')

describe('catalogue des dos', () => {
  it('a des codes uniques, une image et une vignette par dos', () => {
    const codes = CARD_BACKS.map((back) => back.code)
    expect(new Set(codes).size).toBe(codes.length)
    const missing = codes
      .flatMap((code) => [`${code}.webp`, `thumb/${code}.webp`])
      .filter(
        (file) =>
          !existsSync(join(REPO, 'front/src/assets/data/card-back', file)),
      )
    expect(missing).toEqual([])
  })

  it('a un dos par famille du roster', () => {
    const families = CARD_BACKS.flatMap((back) =>
      back.unlock.kind === 'FAMILY' ? [back.unlock.family] : [],
    ).sort()
    const roster = [
      ...new Set(Object.values(CARD_ROSTER).map((card) => card.family)),
    ].sort()
    expect(families).toEqual(roster)
  })

  it('vend en boutique exactement les dos SHOP, seed et migration compris', () => {
    const shop = CARD_BACKS.filter((back) => back.unlock.kind === 'SHOP')
      .map((back) => back.code)
      .sort()
    const sold = SHOP_ITEMS.flatMap((item) =>
      'cardBack' in item.value ? [item.value.cardBack as string] : [],
    ).sort()
    expect(sold).toEqual(shop)
    const sql = [
      '20261223200100_dos_de_carte_boutique',
      '20261226100000_dos_de_carte_rares',
    ]
      .map((name) =>
        readFileSync(
          join(REPO, 'back/prisma/migrations', name, 'migration.sql'),
          'utf8',
        ),
      )
      .join('')
    for (const item of SHOP_ITEMS) {
      if ('cardBack' in item.value) {
        expect(sql).toContain(
          `('${item.nameFr}', '${item.nameEn}', '${item.descriptionFr}', '${item.descriptionEn}', ${item.cost}, '${item.currency}'::"ShopCurrency", '${item.value.cardBack}')`,
        )
      }
    }
  })
})

describe('déblocage des dos', () => {
  it('ne donne rien à un compte neuf', () => {
    expect(earned({})).toEqual([])
  })

  it('donne le dos de la tour à son étage 20, pas avant', () => {
    expect(earned({ towerFloors: { FIRE: 19 } })).toEqual([])
    expect(earned({ towerFloors: { FIRE: 20 } })).toEqual(['brasier'])
  })

  it('demande les quatre tours pour les Runes', () => {
    const three = { FIRE: 20, WATER: 20, NATURE: 20 }
    expect(earned({ towerFloors: three })).not.toContain('runes')
    expect(earned({ towerFloors: { ...three, EARTH: 20 } })).toContain('runes')
  })

  it('suit les paliers de progression', () => {
    expect(earned({ legendaries: 10 })).toEqual(['brillant-royal'])
    expect(earned({ raidWins: 1 })).toEqual(['rempart'])
    expect(earned({ prestigeRank: 2 })).toEqual(['regne'])
    expect(earned({ bestStreak: 30 })).toEqual(['sablier'])
    expect(earned({ ordersDelivered: 25 })).toEqual(['entrelacs'])
    expect(earned({ astralPulled: true })).toEqual(['boussole-astrale'])
  })

  it('garde les dos rares pour les paliers les plus hauts', () => {
    expect(earned({ prestigeRank: 3 })).toEqual(['regne', 'phenix'])
    expect(earned({ bestStreak: 100 })).toEqual(['sablier', 'flamme-eternelle'])
    expect(earned({ legendaries: 25 })).toEqual([
      'brillant-royal',
      'lion-couronne',
    ])
    expect(earned({ ordersDelivered: 200 })).toEqual(['entrelacs', 'galion'])
    expect(earned({ raidWins: 10 })).toEqual(['rempart', 'kraken'])
    expect(earned({ holoLegendary: true })).toEqual(['prisme'])
    expect(earned({ chaptersCleared: 19 })).toEqual([])
    expect(earned({ chaptersCleared: 20 })).toEqual(['sommet'])
    expect(earned({ flawlessWeeks: 10 })).toEqual(['egide'])
    expect(earned({ pulls: 9999 })).toEqual([])
    expect(earned({ pulls: 10000 })).toEqual(['gachapon'])
    expect(earned({ cards: { owned: 601, total: 602 } })).toEqual([])
    expect(earned({ cards: { owned: 602, total: 602 } })).toEqual(['pantheon'])
    expect(earned({ cards: { owned: 0, total: 0 } })).toEqual([])
  })

  it('demande une famille entière, et jamais une famille vide', () => {
    expect(earned({ families: { dragons: { owned: 29, total: 30 } } })).toEqual(
      [],
    )
    expect(earned({ families: { dragons: { owned: 30, total: 30 } } })).toEqual(
      ['oeil-de-dragon'],
    )
    expect(earned({ families: { dragons: { owned: 0, total: 0 } } })).toEqual(
      [],
    )
  })

  it('ne redonne pas un dos possédé', () => {
    expect(earned({ prestigeRank: 1 }, ['regne'])).toEqual([])
  })

  it('plafonne l’avancée et n’en donne pas aux dos en vente', () => {
    const facts = { ...NOTHING, legendaries: 42 }
    expect(
      cardBackProgress({ kind: 'LEGENDARIES', count: 10 }, facts),
    ).toEqual({ current: 10, target: 10 })
    expect(cardBackProgress({ kind: 'SHOP' }, facts)).toBeNull()
    expect(cardBackByCode('aurore')?.unlock.kind).toBe('SHOP')
  })
})
