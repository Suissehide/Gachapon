import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from '@jest/globals'

import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { CARDS as SEED_CARDS } from '../../main/domain/content/cards.definitions'
import { IMPORTED_CARD_NAMES } from '../../main/domain/content/imported-cards.definitions'
import { rosterIdentity } from '../../main/domain/content/roster-code'
import { CARD_ARCHETYPES } from '../../main/types/domain/combat/archetype.types'

const cards = Object.values(CARD_ROSTER)
const count = <T>(of: (c: (typeof cards)[number]) => T, value: T) =>
  cards.filter((c) => of(c) === value).length

describe('registre des cartes', () => {
  it('compte 602 cartes et 18 familles', () => {
    expect(cards).toHaveLength(602)
    expect(new Set(cards.map((c) => c.family)).size).toBe(18)
  })

  it('garde la répartition par rareté', () => {
    expect(
      ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY'].map((r) =>
        count((c) => c.rarity as string, r),
      ),
    ).toEqual([295, 122, 103, 56, 26])
  })

  it('ne connaît que les archétypes et les six éléments du jeu', () => {
    expect(new Set(cards.map((c) => c.archetype))).toEqual(
      new Set(CARD_ARCHETYPES),
    )
    expect(new Set(cards.map((c) => c.element))).toEqual(
      new Set(['FIRE', 'WATER', 'EARTH', 'NATURE', 'LIGHT', 'DARK']),
    )
  })

  it('donne à chaque carte du seed l’élément, l’archétype et la rareté du roster', () => {
    const seeded = SEED_CARDS.filter((card) => card.id in CARD_ROSTER)
    expect(seeded).toHaveLength(SEED_CARDS.length)
    for (const card of seeded) {
      expect([card.id, rosterIdentity(card.id)]).toEqual([
        card.id,
        {
          element: card.element,
          archetype: card.archetype,
          rarity: card.rarity,
        },
      ])
    }
  })

  it('ne donne pas d’identité hors roster', () => {
    expect(rosterIdentity(null)).toBeNull()
    expect(rosterIdentity('XXX-999')).toBeNull()
    expect(rosterIdentity('CEN-026')).toEqual({
      element: 'EARTH',
      archetype: 'MAGE',
      rarity: 'RARE',
    })
  })

  it('contient chaque carte importée', () => {
    const missing = Object.keys(IMPORTED_CARD_NAMES).filter(
      (code) => !CARD_ROSTER[code],
    )
    expect(missing).toEqual([])
  })

  // cards-data.json est ignoré par git : le test se saute quand il manque.
  const here = dirname(fileURLToPath(import.meta.url))
  const json = join(here, '../../../scripts/import-cards/cards-data.json')
  const whenPresent = existsSync(json) ? it : it.skip

  whenPresent('est fidèle à cards-data.json', () => {
    const data: Record<string, Record<string, string>[]> = JSON.parse(
      readFileSync(json, 'utf-8'),
    )
    const expected = Object.fromEntries(
      Object.values(data)
        .flat()
        .map((c) => [
          c.id,
          {
            rarity: c.rarity,
            archetype: c.archetype,
            element: c.element,
            family: c.folder,
          },
        ]),
    )
    expect(CARD_ROSTER).toEqual(expected)
  })
})
