import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from '@jest/globals'

import { CARDS as HUMAN_CARDS } from '../../main/domain/content/cards.definitions'
import { CARD_ARCHETYPES } from '../../main/types/domain/combat/archetype.types'

// `cards-data.json` (généré depuis le classeur tcg_kit par import-cards) et
// `cards.definitions.ts` (suivi par git) décrivent tous les deux les 38
// cartes Humains : ce doublon doit rester d'accord.
//
// cards-data.json est gitignoré (données générées, non versionnées) : il
// n'existe pas forcément en CI. Le test se saute proprement dans ce cas
// plutôt que d'échouer, avec un message explicite.
//
// Jest tourne en ESM réel (NODE_OPTIONS=--experimental-vm-modules, voir
// package.json test:unit) : pas de __dirname, on le dérive de import.meta.url
// comme infra/mail/mail.service.ts.
const _dirname = dirname(fileURLToPath(import.meta.url))
const JSON_PATH = join(_dirname, '../../../scripts/import-cards/cards-data.json')

type JsonCard = {
  id: string
  archetype: string
}

function loadHumansFromJson(): JsonCard[] | null {
  if (!existsSync(JSON_PATH)) return null
  const data = JSON.parse(readFileSync(JSON_PATH, 'utf-8'))
  return data.Humains ?? []
}

describe('cohérence cards.ts / cards-data.json (source de vérité dupliquée)', () => {
  const humansFromJson = loadHumansFromJson()

  if (humansFromJson === null) {
    it.skip('cards-data.json absent (gitignoré, non disponible dans cet environnement) — test sauté', () => {})
    return
  }

  it('chaque carte Humains porte le même archétype dans les deux sources, parmi les sept connus', () => {
    const jsonById = new Map(humansFromJson.map((c) => [c.id, c]))
    const divergences: string[] = []
    const connus: readonly string[] = CARD_ARCHETYPES

    for (const card of HUMAN_CARDS) {
      const json = jsonById.get(card.id)
      if (!json) {
        divergences.push(`${card.id} : absent de cards-data.json`)
        continue
      }
      if (!connus.includes(card.archetype)) {
        divergences.push(`${card.id} : archétype inconnu côté cards.ts ${card.archetype}`)
      }
      if (card.archetype !== json.archetype) {
        divergences.push(
          `${card.id} : cards.ts ${card.archetype} ≠ cards-data.json ${json.archetype}`,
        )
      }
    }

    expect(divergences).toEqual([])
  })
})
