import { describe, expect, it } from 'vitest'

import { cellKey, defaultFormation } from './formation.ts'
import {
  addCard,
  autoDraft,
  draftFromTeam,
  draftPayload,
  MAX_TEAM_SIZE,
  moveCard,
  removeCard,
  sameDraft,
  type TeamDraft,
} from './teamDraft.ts'

const EMPTY: TeamDraft = { ids: [], cells: {} }
const freeze = (draft: TeamDraft): TeamDraft =>
  Object.freeze({
    ids: Object.freeze([...draft.ids]) as string[],
    cells: Object.freeze({ ...draft.cells }),
  })
const five = () =>
  ['a', 'b', 'c', 'd', 'e'].reduce(
    (draft, id, i) => addCard(draft, id, i < 2 ? 'TANK' : 'MAGE'),
    EMPTY,
  )
const distinct = (draft: TeamDraft) =>
  new Set(draft.ids.map((id) => cellKey(draft.cells[id]))).size

describe('brouillon d’équipe', () => {
  it('reprend l’équipe et les cases du serveur', () => {
    const draft = draftFromTeam([
      { userCardId: 'a', cell: { q: -1, r: 0 } },
      { userCardId: 'b', cell: { q: -2, r: 1 } },
    ])
    expect(draft).toEqual({
      ids: ['a', 'b'],
      cells: { a: { q: -1, r: 0 }, b: { q: -2, r: 1 } },
    })
  })

  it('pose cinq cartes sur cinq cases distinctes du camp, et refuse la sixième', () => {
    const draft = five()
    expect(draft.ids).toHaveLength(MAX_TEAM_SIZE)
    expect(distinct(draft)).toBe(5)
    expect(draft.ids.every((id) => draft.cells[id].q < 0)).toBe(true)
    expect(addCard(draft, 'f', 'TANK')).toEqual(draft)
    expect(addCard(draft, 'a', 'TANK')).toEqual(draft)
  })

  it('une carte ajoutée après un retrait ne prend jamais une case occupée', () => {
    const without = removeCard(five(), 'a')
    expect(without.ids).toEqual(['b', 'c', 'd', 'e'])
    expect(without.cells.a).toBeUndefined()
    const again = addCard(without, 'z', 'TANK')
    expect(distinct(again)).toBe(5)
    // La case libérée par `a` redevient la meilleure case de mêlée.
    expect(again.cells.z).toEqual(five().cells.a)
  })

  it('déplace vers une case libre, échange avec une case occupée, ignore le camp adverse', () => {
    const draft = five()
    const free = { q: -3, r: 3 }
    expect(moveCard(draft, 'a', free).cells.a).toEqual(free)
    const swapped = moveCard(draft, 'a', draft.cells.c)
    expect(swapped.cells.a).toEqual(draft.cells.c)
    expect(swapped.cells.c).toEqual(draft.cells.a)
    expect(moveCard(draft, 'a', { q: 1, r: 0 })).toEqual(draft)
    expect(moveCard(draft, 'inconnue', free)).toEqual(draft)
  })

  it('l’auto-équipe prend le placement par défaut, à cinq cartes au plus', () => {
    const cards = ['TANK', 'MAGE', 'FIGHTER', 'SUPPORT', 'RANGER', 'TANK'].map(
      (archetype, i) => ({ id: `c${i}`, archetype: archetype as 'TANK' }),
    )
    const draft = autoDraft(cards)
    expect(draft.ids).toEqual(['c0', 'c1', 'c2', 'c3', 'c4'])
    expect(draft.ids.map((id) => draft.cells[id])).toEqual(
      defaultFormation(cards.slice(0, 5).map((c) => c.archetype)),
    )
  })

  it('envoie une case par carte, dans l’ordre des cartes', () => {
    const draft = five()
    const payload = draftPayload(draft)
    expect(payload.userCardIds).toEqual(draft.ids)
    expect(payload.cells).toEqual(draft.ids.map((id) => draft.cells[id]))
  })

  it('voit un déplacement comme un changement', () => {
    const draft = five()
    expect(sameDraft(draft, five())).toBe(true)
    expect(sameDraft(draft, moveCard(draft, 'a', { q: -3, r: 3 }))).toBe(false)
    expect(sameDraft(draft, removeCard(draft, 'e'))).toBe(false)
  })

  it('ne modifie jamais le brouillon reçu', () => {
    const draft = freeze(five())
    expect(() => {
      addCard(removeCard(draft, 'a'), 'z', 'MAGE')
      moveCard(draft, 'a', draft.cells.c)
      moveCard(draft, 'a', { q: -3, r: 3 })
    }).not.toThrow()
  })
})
