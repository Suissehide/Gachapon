import { beforeEach, describe, expect, it, vi } from 'vitest'

import { pushDummyTry, readDummyHistory } from './dummyHistory.ts'

// Le schéma des réglages tire les traductions, qui exigent un navigateur ;
// l'historique ne s'en sert pas.
vi.mock('../constants/dummy.constant.ts', () => ({ dummyListSchema: {} }))

const store = new Map<string, string>()
beforeEach(() => {
  store.clear()
  globalThis.localStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  } as Storage
})

const base = {
  at: 1,
  dummies: [],
  team: [],
  totalDamage: 9000,
  damageByDummy: [9000],
}

describe('historique du mannequin', () => {
  it('écarte les essais comptés en tours, d’avant le combat de grille', () => {
    store.set(
      'dummy-history:u1',
      JSON.stringify([
        { ...base, n: 2, durationMs: 90000 },
        { ...base, n: 1, turns: 20 },
      ]),
    )
    expect(readDummyHistory('u1').map((t) => t.n)).toEqual([2])
  })

  it('numérote un nouvel essai à la suite et le garde avec sa durée', () => {
    pushDummyTry('u1', { ...base, durationMs: 90000 })
    pushDummyTry('u1', { ...base, durationMs: 45000 })
    expect(readDummyHistory('u1').map((t) => [t.n, t.durationMs])).toEqual([
      [2, 45000],
      [1, 90000],
    ])
  })
})
