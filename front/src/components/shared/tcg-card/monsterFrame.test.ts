import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CardFrame } from './CardFrame.tsx'
import { getRarityTone, RARITY_TONES } from './config.ts'
import { monsterFrame } from './monsterFrame.ts'

// Les libellés de rareté demandent un navigateur.
vi.mock('../../../i18n/index.ts', () => ({ default: { t: (k: string) => k } }))

const drawn = (rarity: string) =>
  renderToStaticMarkup(
    createElement(CardFrame, {
      rarity,
      tone: getRarityTone(rarity),
      gapTop: 0,
    }),
  )
/** Pointes et losanges, à la teinte claire de la rareté. */
const gems = (rarity: string) =>
  drawn(rarity).split(`fill="${getRarityTone(rarity).accent}"`).length - 1

describe('cadre des monstres', () => {
  it('donne le cadre simple aux monstres et le légendaire aux boss', () => {
    expect(getRarityTone(monsterFrame())).toBe(getRarityTone('COMMON'))
    expect(getRarityTone(monsterFrame(true))).toBe(getRarityTone('LEGENDARY'))
  })

  it('donne à chaque rareté une couleur de cadre distincte', () => {
    const lines = Object.values(RARITY_TONES).map((tone) => tone.line)
    expect(new Set(lines).size).toBe(lines.length)
    for (const [rarity, { line }] of Object.entries(RARITY_TONES)) {
      expect(drawn(rarity)).toContain(`stroke="${line}"`)
    }
  })

  it('ne dessine aucun losange de rareté', () => {
    expect(gems('COMMON')).toBe(1)
    expect(gems(monsterFrame())).toBe(0)
    // Cinq losanges de rareté et les deux points qui les bordent.
    expect(gems('LEGENDARY') - gems(monsterFrame(true))).toBe(7)
  })
})
