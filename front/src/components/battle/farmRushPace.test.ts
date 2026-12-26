import { describe, expect, it } from 'vitest'

import { farmRushTiming, RUSH_SPEED, rushOpponents } from './farmRushPace.ts'

describe('farmRushTiming', () => {
  it('reste courte, quel que soit le nombre de combats', () => {
    for (const played of [1, 2, 5, 10, 50]) {
      expect(farmRushTiming(played).total / RUSH_SPEED).toBeLessThan(2.1)
    }
  })
})

describe('rushOpponents', () => {
  const enemies = [
    { imageUrl: 'sbire', power: 10 },
    { imageUrl: 'boss', power: 90 },
  ]

  it('fait tourner les adversaires', () => {
    expect(rushOpponents({ enemies, isBoss: false }, 3)).toEqual([
      'boss',
      'sbire',
      'boss',
    ])
  })

  it('ne montre que le plus fort sur une étape de boss', () => {
    expect(rushOpponents({ enemies, isBoss: true }, 2)).toEqual([
      'boss',
      'boss',
    ])
  })

  it('supporte une étape sans adversaire connu', () => {
    expect(rushOpponents({ enemies: [], isBoss: false }, 1)).toEqual([null])
  })
})
