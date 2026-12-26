import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

import { CardFrame } from './CardFrame.tsx'
import { getRarityTone } from './config.ts'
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
const gems = (svg: string) => svg.split('stroke="none"').length - 1

describe('cadre des monstres', () => {
  it('donne le cadre simple aux monstres et le légendaire aux boss', () => {
    expect(getRarityTone(monsterFrame())).toBe(getRarityTone('COMMON'))
    expect(getRarityTone(monsterFrame(true))).toBe(getRarityTone('LEGENDARY'))
  })

  it('ne dessine aucun losange de rareté', () => {
    expect(gems(drawn('COMMON'))).toBe(1)
    expect(gems(drawn(monsterFrame()))).toBe(0)
    // Cinq losanges de rareté et les deux points qui les bordent.
    expect(gems(drawn('LEGENDARY')) - gems(drawn(monsterFrame(true)))).toBe(7)
  })
})
