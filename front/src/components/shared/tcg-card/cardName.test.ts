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
    // Trop longs pour une ligne.
    ['Maugrim Chef-de-Guerre', 'Maugrim', 'Chef-de-Guerre'],
    ['Chevalier de la Mort', 'Chevalier', 'de la Mort'],
    // Le nom propre passe devant son rang.
    ['Reine Brunhilde', 'Brunhilde', 'Reine'],
    ['Seigneur-Liche Azrak', 'Azrak', 'Seigneur-Liche'],
    ['Lich Lord Azrak', 'Azrak', 'Lich Lord'],
  ])('sépare « %s »', (name, short, title) => {
    expect(splitCardName(name)).toEqual({ short, title })
  })

  it.each([
    'Sylphine',
    'Roi Aldric',
    'King Aldric',
    // D'un seul tenant : il rétrécit un peu.
    'Tamamo-no-Mae',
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

// Les noms livrés, lus dans les définitions du serveur : une carte ajoutée avec
// un nom trop long se voit ici.
const SOURCES = Object.values(
  import.meta.glob<string>(
    '../../../../../back/src/main/domain/content/{cards,imported-cards}.definitions.ts',
    { query: '?raw', import: 'default', eager: true },
  ),
).join('\n')
const TEXT = `(?:'([^']*)'|"([^"]*)")`
const NAMES = [
  ...SOURCES.matchAll(
    new RegExp(
      `'[A-Z]{3}-\\d{3}'(?:: \\{|,)\\s*nameFr: ${TEXT},\\s*nameEn: ${TEXT}`,
      'g',
    ),
  ),
].map((m) => [m[1] ?? m[2], m[3] ?? m[4]])

describe('les noms du jeu', () => {
  it('sont tous lus', () => {
    expect(NAMES).toHaveLength(602)
  })

  it('s’écrivent à une seule taille, sous-titre compris', () => {
    const smaller = NAMES.flat().filter((name) => {
      const { short, title } = splitCardName(name)
      return (
        fitFontSize(short, 196, 34, 0.47) < 34 ||
        fitFontSize(title, 190, 16, 0.44) < 16
      )
    })
    expect([...new Set(smaller)]).toEqual(['Tamamo-no-Mae'])
  })
})
