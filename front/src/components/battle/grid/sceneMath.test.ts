import { describe, expect, it } from 'vitest'

import {
  followPath,
  MAX_PINCH,
  type Point,
  passesOver,
  pinchView,
  stackedBars,
} from './sceneMath.ts'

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

describe('zoom à deux doigts', () => {
  const size: Point = [400, 300]
  const anchor: Point = [200, 150]
  const rest = { scale: 1, x: 0, y: 0 }

  it('garde sous les doigts le point pincé', () => {
    const v = pinchView(
      rest,
      { mid: [300, 150], dist: 100 },
      { mid: [300, 150], dist: 200 },
      anchor,
      size,
    )
    expect(v.scale).toBe(2)
    // Le point à +100 px du centre passe à +200 px sans décalage : on le ramène à +100.
    expect(anchor[0] + v.x + v.scale * 100).toBe(300)
  })

  it('suit le glissement des deux doigts', () => {
    const zoomed = { scale: 2, x: 0, y: 0 }
    const v = pinchView(
      zoomed,
      { mid: [200, 150], dist: 100 },
      { mid: [240, 120], dist: 100 },
      anchor,
      size,
    )
    expect(v).toEqual({ scale: 2, x: 40, y: -30 })
  })

  it('ne dézoome pas sous la vue normale, qui revient centrée', () => {
    const v = pinchView(
      { scale: 2, x: 80, y: 40 },
      { mid: [300, 200], dist: 200 },
      { mid: [300, 200], dist: 50 },
      anchor,
      size,
    )
    expect(v).toEqual({ scale: 1, x: 0, y: 0 })
  })

  it('plafonne le zoom et le décalage', () => {
    const v = pinchView(
      rest,
      { mid: [0, 0], dist: 10 },
      { mid: [0, 0], dist: 1000 },
      anchor,
      size,
    )
    expect(v.scale).toBe(MAX_PINCH)
    expect(Math.abs(v.x)).toBeLessThanOrEqual(((MAX_PINCH - 1) * size[0]) / 2)
  })
})

describe('stackedBars', () => {
  it('compte les barres restantes et remplit celle qu’on entame', () => {
    expect(stackedBars(1000, 100)).toEqual({ bars: 10, fill: 1 })
    expect(stackedBars(950, 100)).toEqual({ bars: 10, fill: 0.5 })
    expect(stackedBars(900, 100)).toEqual({ bars: 9, fill: 1 })
    expect(stackedBars(0, 100)).toEqual({ bars: 0, fill: 0 })
  })
})
