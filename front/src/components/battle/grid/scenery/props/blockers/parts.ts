// Briques communes aux obstacles : ce qui pousse, tombe ou s'accroche.
import type { BufferGeometry } from 'three'

import { crag } from '../../carving.ts'
import {
  blade,
  blob,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
} from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { blades, type PropModel, ring, TAU } from '../shared.ts'

export type At = readonly [number, number, number]

export const GRASS = { color: '#5a8f37', top: '#b9d765' }
const MOSS = { color: '#47762f', top: '#9dc04c' }
export const IVY = { color: '#3f6d35', top: '#8db554' }

/** Le modèle a une façade : elle regarde la caméra. */
export const facing = (made: PropModel): PropModel => ({ ...made, faces: true })

/** Les éclats au pied d'un obstacle : ce qui l'ancre à sa case. */
export const rubble = (p: Paint, n = 9, r = 0.66): BufferGeometry[] =>
  ring(n, r, 0.4).map(([x, z], i) => {
    const near = 0.84 + hash(i, n, 3) * 0.26
    return crag(0.05 + hash(i, n, 1) * 0.1, i + 20, {
      ...p,
      cracks: 0,
      at: [x * near, 0.15, z * near],
      turn: [0, i, 0],
    })
  })

export const tuft = (x: number, z: number, p: Paint = GRASS, y = 0.12) =>
  blades(9, 0.32, 0.13, 0.022, p).map((g) => g.translate(x, y, z))

/** Un coussin de mousse, couché sur ce qu'il recouvre. */
export const moss = (
  [x, y, z]: At,
  r: number,
  seed: number,
  p: Paint = MOSS,
): BufferGeometry[] => [
  ...ring(isFine() ? 6 : 3, r * 0.58, seed).map(([dx, dz], i) =>
    blob(
      r * (0.42 + hash(i, seed) * 0.2),
      seed + i,
      0.12,
      { ...p, at: [x + dx, y - r * 0.08, z + dz], size: [1, 0.55, 1] },
      3,
    ),
  ),
  blob(
    r * (isFine() ? 0.66 : 0.9),
    seed,
    0.12,
    { ...p, at: [x, y, z], size: [1, 0.55, 1] },
    isFine() ? 4 : 3,
  ),
  // Des brins courts : le coussin accroche la lumière.
  ...Array.from({ length: isFine() ? 16 : 5 }, (_, i) => {
    const a = i * 2.39996
    const far = Math.sqrt((i + 0.5) / (isFine() ? 16 : 5)) * r * 0.95
    const [px, pz] = [x + Math.cos(a) * far, z + Math.sin(a) * far]
    const py = y + r * 0.3 * (1 - (far / r) ** 2)
    return blade(
      [px, py, pz],
      [px + Math.cos(a) * 0.045, py + 0.075, pz + Math.sin(a) * 0.045],
      0.03,
      { color: p.top ?? p.color, tone: 0.85 + hash(i, seed, 2) * 0.35 },
    )
  }),
]

/** Une fougère : des frondes arquées, garnies de folioles. */
export const fern = ([x, y, z]: At, r: number, p: Paint): BufferGeometry[] =>
  ring(6, 1, x * 9).flatMap(([dx, dz], i) => {
    const long = r * (0.8 + (i % 3) * 0.14)
    const at = (t: number): At => [
      x + dx * long * t,
      y + long * (1.1 * t - 0.95 * t * t),
      z + dz * long * t,
    ]
    return Array.from({ length: isFine() ? 6 : 3 }, (_, k) => {
      const t = 0.16 + k * (isFine() ? 0.15 : 0.3)
      const [px, py, pz] = at(t)
      const size = long * 0.42 * (1.05 - t * 0.85)
      return [-1, 1].map((s) =>
        blade(
          [px, py, pz],
          [
            px + (dx * 0.5 - dz * s) * size,
            py - size * 0.12,
            pz + (dz * 0.5 + dx * s) * size,
          ],
          size * (isFine() ? 0.42 : 0.8),
          { ...p, tone: 0.85 + (k % 2) * 0.2 },
        ),
      )
    }).flat()
  })

/** Un champignon : pied renflé, chapeau, points clairs. */
export const mushroom = (
  [x, y, z]: At,
  r: number,
  p: Paint = { color: '#b8402f', top: '#ea6a4e' },
): BufferGeometry[] => [
  limb(
    [
      [x, y, z],
      [x + r * 0.12, y + r * 0.7, z],
      [x, y + r * 1.4, z],
    ],
    r * 0.42,
    r * 0.26,
    { color: '#d8cbb0', top: '#f6eedd' },
  ),
  drum(r * 0.88, r * 0.6, r * 0.14, 16, {
    color: '#c9b795',
    at: [x, y + r * 1.24, z],
  }),
  blob(r, 1, 0, { ...p, at: [x, y + r * 1.38, z], size: [1, 0.66, 1] }, 3),
  ...ring(isFine() ? 5 : 3, 0.62, r * 40).map(([dx, dz], i) =>
    blob(
      r * (0.12 + (i % 2) * 0.05),
      1,
      0,
      {
        color: '#fff3dc',
        at: [x + dx * r, y + r * 1.86, z + dz * r],
        size: [1, 0.6, 1],
      },
      1,
    ),
  ),
]

/** Une liane feuillue qui suit un tracé, collée à son support. */
export const vine = (points: At[], leaf: number, p: Paint = IVY) => [
  limb(points, 0.022, 0.01, { color: '#4a3a2a', top: '#6b5a3c' }),
  ...points.slice(1).flatMap((to, i) => {
    const from = points[i]
    return Array.from({ length: 7 }, (_, k) => {
      const t = k / 7
      const [x, y, z] = [0, 1, 2].map((j) => from[j] + (to[j] - from[j]) * t)
      const a = hash(i, k, 5) * TAU
      const size = leaf * (0.75 + hash(i, k, 6) * 0.6)
      const out = Math.hypot(x, z) || 1
      return blade(
        [x, y, z],
        [
          x + Math.cos(a) * size + (x / out) * size * 0.7,
          y - size * (0.1 + hash(i, k, 7) * 0.5),
          z + Math.sin(a) * size + (z / out) * size * 0.7,
        ],
        size * 0.85,
        { ...p, tone: 0.8 + hash(i, k, 8) * 0.4 },
      )
    })
  }),
]

/** Une branche tordue, qui se ramifie. */
export function crooked(
  from: At,
  heading: At,
  long: number,
  r: number,
  seed: number,
  p: Paint,
  depth = 2,
): BufferGeometry[] {
  const STEPS = 4
  const points: At[] = [from]
  let dir = heading
  for (let i = 0; i < STEPS; i++) {
    // Chaque tronçon part de travers, puis se redresse vers le ciel.
    const bend = (k: number) => (hash(i, seed, k) - 0.5) * 1.15
    dir = [dir[0] + bend(1), dir[1] + bend(2) * 0.7 + 0.1, dir[2] + bend(3)]
    const n = Math.hypot(...dir)
    const last = points[i]
    points.push([
      last[0] + (dir[0] / n) * (long / STEPS),
      last[1] + (dir[1] / n) * (long / STEPS),
      last[2] + (dir[2] / n) * (long / STEPS),
    ])
  }
  const twigs =
    depth === 0
      ? []
      : [1, 2, 3].flatMap((k) => {
          const a = hash(k, seed, 7) * TAU
          return crooked(
            points[k],
            [
              heading[0] * 0.6 + Math.cos(a) * 0.9,
              heading[1] * 0.6 + 0.35,
              heading[2] * 0.6 + Math.sin(a) * 0.9,
            ],
            long * (0.74 - k * 0.1),
            r * (0.66 - k * 0.13),
            seed * 3 + k,
            p,
            depth - 1,
          )
        })
  return [limb(points, r, r * 0.12, p), ...twigs]
}

export const CANDLE = { color: '#ff9a3c', top: '#ffe09a', glow: 0.95 }
/** Une bougie coulée, sa flamme. */
export const candle = (x: number, y: number, z: number, h: number) => {
  const wax = { color: '#cfc6ae', top: '#f6efdc' }
  return [
    drum(0.042, 0.052, h, 12, { ...wax, at: [x, y + h / 2, z] }),
    drum(0.075, 0.09, 0.03, 12, { ...wax, at: [x, y + 0.015, z] }),
    ...ring(4, 0.043, x * 9).map(([dx, dz], i) =>
      blob(
        0.014,
        1,
        0,
        {
          ...wax,
          at: [x + dx, y + h * (0.86 - (i % 3) * 0.14), z + dz],
          size: [1, 3.2, 1],
        },
        1,
      ),
    ),
    blob(
      0.036,
      1,
      0,
      { ...CANDLE, at: [x, y + h + 0.06, z], size: [0.75, 1.9, 0.75] },
      2,
    ),
  ]
}

/** Un crâne : boîte, pommettes, orbites, dents. */
export const skull = ([x, y, z]: At, r: number, turn = 0) => {
  const bone = { color: '#b9ae97', top: '#f1e9d6' }
  const hollow = { color: '#1d1a20' }
  return [
    blob(
      r,
      1,
      0,
      { ...bone, at: [0, r * 1.05, 0], size: [0.92, 0.95, 1.08] },
      3,
    ),
    blob(
      r * 0.62,
      1,
      0,
      { ...bone, at: [0, r * 0.45, r * 0.5], size: [0.95, 0.8, 0.8] },
      2,
    ),
    ...[-1, 1].map((s) =>
      blob(
        r * 0.27,
        1,
        0,
        {
          ...hollow,
          at: [s * r * 0.36, r * 0.95, r * 0.88],
          size: [1, 1.1, 0.6],
        },
        2,
      ),
    ),
    blob(
      r * 0.13,
      1,
      0,
      { ...hollow, at: [0, r * 0.6, r * 0.99], size: [0.8, 1.2, 0.5] },
      1,
    ),
    ...[-1.5, -0.5, 0.5, 1.5].map((s) =>
      drum(r * 0.075, r * 0.075, r * 0.24, 6, {
        color: '#f8f1e0',
        at: [s * r * 0.19, r * 0.13, r * 0.88],
      }),
    ),
  ].map((g) => g.rotateY(turn).translate(x, y, z))
}

const IRON = { color: '#1f262b', top: '#56646d' }
/** Une lanterne de fer, pendue à sa chaîne. */
export const lantern = ([x, y, z]: At, drop: number): BufferGeometry[] => [
  drum(0.007, 0.007, drop, 5, { ...IRON, at: [x, y - drop / 2, z] }),
  cone(0.09, 0.075, 6, { ...IRON, flat: true, at: [x, y - drop - 0.03, z] }),
  drum(0.055, 0.045, 0.14, 6, {
    ...CANDLE,
    flat: true,
    at: [x, y - drop - 0.135, z],
  }),
  ...ring(6, 0.062).map(([dx, dz]) =>
    drum(0.007, 0.007, 0.15, 4, {
      ...IRON,
      at: [x + dx, y - drop - 0.135, z + dz],
    }),
  ),
  drum(0.075, 0.075, 0.025, 6, {
    ...IRON,
    flat: true,
    at: [x, y - drop - 0.215, z],
  }),
]
