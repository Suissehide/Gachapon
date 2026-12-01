import { describe, expect, it } from 'vitest'

import { followPath, type Point, passesOver } from './sceneMath.ts'

const A: Point = [0, 0]
const B: Point = [1.5, 0.87]
const C: Point = [3, 0]

describe('trajet d’une unité', () => {
  it('finit sa case avant de tourner vers la suivante', () => {
    // En retard d'un pas : encore près de A quand le journal la dit en C.
    const path = followPath(followPath([], A, B, false), [0.2, 0.1], C, false)
    expect(path).toEqual([B, C])
  })

  it('lâche une étape une fois dessus', () => {
    expect(followPath([B, C], [1.45, 0.85], C, false)).toEqual([C])
  })

  it('garde la dernière étape, même atteinte', () => {
    expect(followPath([C], C, C, false)).toEqual([C])
  })

  it('va droit au but pour un bond', () => {
    expect(followPath([B], A, C, true)).toEqual([C])
  })
})

describe('tir par-dessus un rocher', () => {
  it('voit le rocher posé sur la ligne de tir', () => {
    expect(passesOver(A, C, [[1.5, 0.2]])).toBe(true)
  })

  it('ignore un rocher à côté de la ligne ou derrière la cible', () => {
    expect(passesOver(A, C, [[1.5, 1.73]])).toBe(false)
    expect(passesOver(A, C, [[4.5, 0]])).toBe(false)
  })
})
