import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { battle, unit } from './grid-fixtures'

const A = unit('A0', -1, 0)
const B = unit('B0', 1, 0)

describe('validation de l’entrée', () => {
  it.each([
    [
      'six unités',
      battle(
        [-3, -2, -1].flatMap((q) => [unit(`a${q}`, q, 1), unit(`b${q}`, q, 2)]),
        [B],
      ),
    ],
    ['identifiant en double', battle([A, unit('A0', -2, 0)], [B])],
    ['identifiant partagé entre camps', battle([A], [unit('A0', 1, 0)])],
    ['deux unités sur une case', battle([A, unit('A1', -1, 0)], [B])],
    ['case hors zone de déploiement', battle([unit('A0', 1, 0)], [B])],
    ['case neutre', battle([unit('A0', 0, 0)], [B])],
    ['case hors plateau', battle([unit('A0', -9, 0)], [B])],
    ['portée nulle', battle([unit('A0', -1, 0, { range: 0 })], [B])],
    ['PV nuls', battle([unit('A0', -1, 0, { hp: 0 })], [B])],
    ['vitesse nulle', battle([unit('A0', -1, 0, { spd: 0 })], [B])],
    ['attaque non finie', battle([unit('A0', -1, 0, { atk: Number.NaN })], [B])],
    ['défense non finie', battle([unit('A0', -1, 0, { def: Number.NaN })], [B])],
    [
      'PV infinis',
      battle([unit('A0', -1, 0, { hp: Number.POSITIVE_INFINITY })], [B]),
    ],
    [
      'critique non fini',
      battle([unit('A0', -1, 0, { critRate: Number.NaN })], [B]),
    ],
    ['defenseK non fini', battle([A], [B], { rules: { defenseK: Number.NaN } })],
    [
      'multiplicateur élémentaire non fini',
      battle([A], [B], { rules: { elementAdvantageMult: Number.NaN } }),
    ],
    [
      'bonus de critique élémentaire non fini',
      battle([A], [B], { rules: { elementAdvantageCritBonus: Number.NaN } }),
    ],
    [
      'bonus de critique élémentaire négatif',
      battle([A], [B], { rules: { elementAdvantageCritBonus: -1 } }),
    ],
    ['moveMs nul', battle([A], [B], { rules: { moveMs: 0 } })],
    ['waitMs nul', battle([A], [B], { rules: { waitMs: 0 } })],
    [
      'attackIntervalMs négatif',
      battle([A], [B], { rules: { attackIntervalMs: -1 } }),
    ],
    [
      'minAttackIntervalMs nul',
      battle([A], [B], { rules: { minAttackIntervalMs: 0 } }),
    ],
    ['timeoutMs nul', battle([A], [B], { rules: { timeoutMs: 0 } })],
    [
      'obstacle posé sur une case praticable',
      battle([A], [B], {
        board: { ...DEFAULT_BOARD, obstacles: [{ q: 0, r: 0 }] },
      }),
    ],
    [
      'zone de déploiement hors plateau',
      battle([unit('A0', -9, 0)], [B], {
        board: { ...DEFAULT_BOARD, deployA: [{ q: -9, r: 0 }] },
      }),
    ],
  ])('refuse : %s', (_nom, input) => {
    expect(() => simulateGridBattle(input)).toThrow()
  })

  it('accepte une entrée valide', () => {
    expect(() => simulateGridBattle(battle([A], []))).not.toThrow()
  })

  it('une équipe vide perd, deux équipes vides ne donnent pas de vainqueur', () => {
    const a = simulateGridBattle(battle([A], []))
    expect(a.won).toBe('A')
    expect(a.log).toEqual([{ t: 0, type: 'WIN', side: 'A' }])
    expect(simulateGridBattle(battle([], [B])).won).toBe('B')
    const nul = simulateGridBattle(battle([], []))
    expect(nul.won).toBeNull()
    expect(nul.durationMs).toBe(0)
    expect(nul.log).toEqual([])
  })
})
