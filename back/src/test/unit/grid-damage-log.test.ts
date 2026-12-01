import { describe, expect, it } from '@jest/globals'

import { gridDamageTo } from '../../main/domain/combat/grid/grid-damage-log'
import type { GridLogEntry } from '../../main/domain/combat/grid/grid-simulator'

const attack = (attackerId: string, targetId: string, damage: number): GridLogEntry => ({
  t: 1,
  type: 'ATTACK',
  attackerId,
  targetId,
  damage,
  crit: false,
  targetHp: 1,
})
const spell = (
  sourceId: string,
  targetId: string,
  damage: number,
  kind: 'SPELL' | 'DOT' | 'REFLECT' = 'SPELL',
): GridLogEntry => ({ t: 1, type: 'DAMAGE', sourceId, targetId, kind, damage, targetHp: 1 })

const LOG: GridLogEntry[] = [
  attack('A0', 'B0', 100),
  spell('A1', 'B0', 50),
  spell('A0+1', 'B0', 10, 'DOT'),
  attack('B0', 'A0', 999),
  spell('B0', 'B0', 7, 'REFLECT'),
  attack('A0', 'B1', 30),
  { t: 2, type: 'DEATH', unitId: 'B1' },
]

describe('gridDamageTo', () => {
  it('somme les attaques et les sorts d’un camp sur une cible, invocations comprises', () => {
    expect(gridDamageTo(LOG, 'B0', { fromSide: 'A' })).toBe(160)
  })

  it('sans camp, compte tout ce qui vise la cible', () => {
    expect(gridDamageTo(LOG, 'B0')).toBe(167)
    expect(gridDamageTo(LOG, 'B1')).toBe(30)
  })

  it('rend zéro pour une cible inconnue ou un journal vide', () => {
    expect(gridDamageTo(LOG, 'B9')).toBe(0)
    expect(gridDamageTo([], 'B0')).toBe(0)
  })
})
