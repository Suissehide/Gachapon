import { describe, expect, it } from '@jest/globals'

import { CAMPAIGN_TEAM_KEY } from '../../main/domain/combat/combat-team-keys'
import {
  pickTeam,
  withoutCard,
} from '../../main/domain/combat/resolve-combat-team'

const TOWER_FIRE = 'tower:FIRE'

describe('pickTeam', () => {
  it('rend la ligne du mode quand elle existe et porte des cartes', () => {
    expect(
      pickTeam(TOWER_FIRE, { userCardIds: ['a', 'b'] }, { userCardIds: ['c'] }),
    ).toEqual({ userCardIds: ['a', 'b'], cells: null, inherited: false })
  })

  it('retombe sur la campagne quand le mode n\'a pas de ligne', () => {
    expect(pickTeam(TOWER_FIRE, null, { userCardIds: ['c'] })).toEqual({
      userCardIds: ['c'],
      cells: null,
      inherited: true,
    })
  })

  it('retombe sur la campagne quand la ligne du mode est vide', () => {
    expect(
      pickTeam(TOWER_FIRE, { userCardIds: [] }, { userCardIds: ['c'] }),
    ).toEqual({ userCardIds: ['c'], cells: null, inherited: true })
  })

  it("rend une équipe vide, héritée, quand rien n'existe (ni le mode, ni la campagne)", () => {
    expect(pickTeam(TOWER_FIRE, null, null)).toEqual({
      userCardIds: [],
      cells: null,
      inherited: true,
    })
  })

  // La campagne est la racine : elle n'hérite de personne, même vide.
  it('ne marque jamais la campagne comme héritée', () => {
    expect(pickTeam(CAMPAIGN_TEAM_KEY, null, null)).toEqual({
      userCardIds: [],
      cells: null,
      inherited: false,
    })
    expect(
      pickTeam(CAMPAIGN_TEAM_KEY, { userCardIds: ['c'] }, { userCardIds: ['c'] }),
    ).toEqual({ userCardIds: ['c'], cells: null, inherited: false })
  })

  const cells = [{ q: -1, r: 0 }]

  it('rend le placement de la ligne du mode', () => {
    expect(pickTeam('raid', { userCardIds: ['a'], cells }, null).cells).toEqual(
      cells,
    )
  })

  it('hérite du placement de la campagne avec son équipe', () => {
    expect(pickTeam('raid', null, { userCardIds: ['a'], cells })).toEqual({
      userCardIds: ['a'],
      cells,
      inherited: true,
    })
  })
})

describe('withoutCard', () => {
  const row = {
    userCardIds: ['a', 'b', 'c'],
    cells: [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: -2, r: 0 },
    ],
  }

  it('retire la carte et sa case', () => {
    expect(withoutCard(row, 'b')).toEqual({
      userCardIds: ['a', 'c'],
      cells: [
        { q: -1, r: 0 },
        { q: -2, r: 0 },
      ],
    })
  })

  it('laisse nul un placement nul, et annule un placement désaccordé', () => {
    expect(withoutCard({ userCardIds: ['a', 'b'], cells: null }, 'a')).toEqual({
      userCardIds: ['b'],
      cells: null,
    })
    expect(
      withoutCard({ userCardIds: ['a', 'b'], cells: [{ q: -1, r: 0 }] }, 'a'),
    ).toEqual({ userCardIds: ['b'], cells: null })
  })

  it('ne change rien quand la carte n’est pas dans l’équipe', () => {
    expect(withoutCard(row, 'z')).toBeNull()
  })
})
