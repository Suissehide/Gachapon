import { describe, expect, it } from '@jest/globals'

import {
  gridClearFlags,
  gridFlawless,
} from '../../main/domain/combat/grid/grid-clear-flags'
import type { GridLogEntry } from '../../main/domain/combat/grid/grid-simulator'

const death = (unitId: string): GridLogEntry => ({ t: 1, type: 'DEATH', unitId })
const team = (size: number) => Array.from({ length: size }, (_, i) => `A${i}`)

describe('succès lus sur le journal de grille', () => {
  it('sans perte : aucune carte du joueur n’est morte', () => {
    expect(gridFlawless([], team(5))).toBe(true)
    expect(gridFlawless([death('A1')], team(5))).toBe(false)
  })

  it('la mort d’un ennemi ou d’une invocation ne compte pas', () => {
    expect(gridFlawless([death('B0'), death('A0+1')], team(5))).toBe(true)
  })

  it('en sous-effectif : moins de 5 cartes, hors des deux premiers niveaux', () => {
    const flags = (size: number, chapter: number, index: number) =>
      gridClearFlags([], team(size), { chapter, index }).understaffed
    expect(flags(4, 3, 1)).toBe(true)
    expect(flags(5, 3, 1)).toBe(false)
    expect(flags(4, 1, 2)).toBe(false)
    expect(flags(4, 1, 3)).toBe(true)
  })
})
