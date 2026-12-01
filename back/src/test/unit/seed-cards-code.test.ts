import { describe, expect, it } from '@jest/globals'

import { seedCards } from '../../../prisma/seed/cards'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { CARDS } from '../../main/domain/content/cards.definitions'

describe('seed des cartes', () => {
  it('pose sur chaque carte son code de roster', async () => {
    const created: { code?: string | null }[] = []
    const tx = {
      cardSet: { create: async () => ({ id: 'set', nameFr: 'Humains' }) },
      card: {
        create: async ({ data }: { data: { code?: string | null } }) => {
          created.push(data)
        },
      },
    }
    await seedCards(tx as unknown as Parameters<typeof seedCards>[0])
    expect(created).toHaveLength(CARDS.length)
    expect(created.map((c) => c.code)).toEqual(CARDS.map((c) => c.id))
    expect(created.every((c) => (c.code ?? '') in CARD_ROSTER)).toBe(true)
  })
})
