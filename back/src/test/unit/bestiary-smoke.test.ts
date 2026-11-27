import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { defaultFormation, mirror } from '../../main/domain/combat/grid/formation'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import { toMonsterUnit } from '../../main/domain/combat/grid/monster-unit'
import type { MonsterVariant } from '../../main/domain/content/monsters/monster'
import {
  MONSTERS,
  monsterKey,
} from '../../main/domain/content/monsters/monsters.definitions'
import { referenceUnits } from '../helpers/grid-tournament'
import { ofType } from './grid-fixtures'

/** Cinq monstres placés comme une équipe, côté B, face à l'équipe de référence. */
function fight(variants: MonsterVariant[], seed: string) {
  const cells = defaultFormation(variants.map((v) => v.archetype)).map(mirror)
  return simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA: referenceUnits('A'),
    teamB: variants.map((variant, i) =>
      toMonsterUnit({ id: `B${i}`, cell: cells[i] as never, variant, scale: 1 }),
    ),
    seed,
  })
}

describe('fumée du bestiaire', () => {
  it('le miroir d’une case du camp A est une case du camp B', () => {
    const deployB = new Set(DEFAULT_BOARD.deployB.map(cellKey))
    for (const cell of DEFAULT_BOARD.deployA) {
      expect(deployB.has(cellKey(mirror(cell)))).toBe(true)
    }
    expect(mirror({ q: -2, r: 1 })).toEqual({ q: 2, r: -1 })
  })

  it('la rotation du test passe bien chaque monstre', () => {
    for (const step of [2, 4, 5]) {
      expect(
        new Set(MONSTERS.map((_v, i) => (i * step) % MONSTERS.length)).size,
      ).toBe(MONSTERS.length)
    }
  })

  it('chaque monstre se bat et lance son sort', () => {
    const casts = new Map<string, number>()
    // Par paquets de cinq, chaque monstre passant dans trois compositions.
    // Pas premiers avec le nombre de monstres : chaque tour les passe tous.
    for (const step of [2, 4, 5]) {
      const shift = step
      const order = MONSTERS.map(
        (_v, i) => MONSTERS[(i * step) % MONSTERS.length] as MonsterVariant,
      )
      for (let start = 0; start < order.length; start += 5) {
        const team = order.slice(start, start + 5)
        const { log } = fight(team, `fumee-${shift}-${start}`)
        expect(['WIN', 'TIMEOUT']).toContain(log.at(-1)?.type)
        for (const cast of ofType(log, 'CAST')) {
          const index = Number(cast.casterId.slice(1))
          const variant = cast.casterId.startsWith('B') ? team[index] : undefined
          if (variant) {
            casts.set(monsterKey(variant), (casts.get(monsterKey(variant)) ?? 0) + 1)
          }
        }
      }
    }
    // Un seul lancement en trois combats peut être un coup de chance.
    const silent = MONSTERS.map(monsterKey).filter(
      (key) => (casts.get(key) ?? 0) < 2,
    )
    expect(silent).toEqual([])
  })
})
