import { describe, expect, it } from '@jest/globals'

import { frozenGridContent } from '../helpers/grid-content-snapshot'
import fixture from './fixtures/grid-content.json'

// Gel du contenu de grille : chaque combat du jeu, unité par unité. Un écart
// veut dire qu'une fiche, une règle de composition ou une échelle a bougé.
// Si c'est voulu : `npx tsx scripts/grid-fit-content.ts freeze`.
describe('contenu de grille figé', () => {
  const content = frozenGridContent()

  it('couvre tous les combats du jeu', () => {
    const count = (prefix: string) =>
      Object.keys(content).filter((key) => key.startsWith(prefix)).length
    expect(count('campagne ')).toBe(250)
    expect(count('errant ')).toBe(225)
    expect(count('tour ')).toBe(100)
    expect(count('raid ')).toBe(4)
  })

  it('n’a pas bougé', () => {
    expect(content).toEqual(fixture)
  })
})
