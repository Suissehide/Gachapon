import { describe, expect, it } from 'vitest'

import { fitFontSize, splitCardName } from './cardName.ts'

describe('splitCardName', () => {
  it.each([
    ['Mira la Voleuse', 'Mira', 'la Voleuse'],
    ["Thalassa l'Enchanteresse", 'Thalassa', "l'Enchanteresse"],
    ['Dame Ysolde la Paladine', 'Dame Ysolde', 'la Paladine'],
    ['Mira the Thief', 'Mira', 'the Thief'],
    ['Selene of the Whip', 'Selene', 'of the Whip'],
    ['Seraphine, Queen of Angels', 'Seraphine', 'Queen of Angels'],
  ])('sépare « %s »', (name, short, title) => {
    expect(splitCardName(name)).toEqual({ short, title })
  })

  it.each([
    'Sylphine',
    'Roi Aldric',
    'Chevalier de la Mort',
    '',
  ])('laisse « %s » entier', (name) => {
    expect(splitCardName(name)).toEqual({ short: name, title: '' })
  })
})

describe('fitFontSize', () => {
  it('plafonne un nom court et réduit un nom long', () => {
    expect(fitFontSize('Mira', 196, 31, 0.47)).toBe(31)
    expect(
      fitFontSize('Séraphine Reine des Anges', 196, 31, 0.47),
    ).toBeLessThan(17)
  })

  it('supporte un nom vide', () => {
    expect(fitFontSize('', 196, 31, 0.47)).toBe(31)
  })
})
