import { describe, expect, it } from '@jest/globals'

import { cardSpellView } from '../../main/domain/content/spells/card-spell-view'
import { CARD_SPELLS } from '../../main/domain/content/spells/catalog'

describe('cardSpellView', () => {
  it('rend le nom, le coût et la description dans les deux langues', () => {
    const view = cardSpellView('HUM-037', 1)
    expect(view).toMatchObject({
      nameFr: CARD_SPELLS['HUM-037']?.nameFr,
      nameEn: CARD_SPELLS['HUM-037']?.nameEn,
      cost: CARD_SPELLS['HUM-037']?.spell.cost,
      startEnergy: 100,
    })
    expect(view?.linesFr.length).toBeGreaterThan(0)
    expect(view?.linesEn).toHaveLength(view?.linesFr.length ?? 0)
  })

  it('nomme la nature de chaque ligne, dans le même ordre', () => {
    // HUM-037 : prêt d'entrée, toute l'équipe, ATQ, DEF, dernier souffle.
    expect(cardSpellView('HUM-037', 1)?.kinds).toEqual([
      'READY',
      'SHAPE',
      'STATUS:ATK_UP',
      'STATUS:DEF_UP',
      'STATUS:ENDURE',
    ])
  })

  it('donne les chiffres du palier demandé', () => {
    expect(cardSpellView('HUM-001', 7)?.linesFr).not.toEqual(
      cardSpellView('HUM-001', 1)?.linesFr,
    )
  })

  it('ne rend rien pour une carte sans sort', () => {
    expect(cardSpellView('XXX-999', 1)).toBeNull()
  })
})
