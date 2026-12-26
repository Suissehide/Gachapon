// Monolithe : la vallée des colosses. Une terre rousse, des érables en feu,
// et des géants de pierre endormis dont les runes veillent encore.
import type { BufferGeometry } from 'three'

import { crag, hewn } from '../carving.ts'
import { circling } from '../life.ts'
import {
  blob,
  box,
  foliage,
  fuse,
  isFine,
  limb,
  type Paint,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, moss, tuft, vine } from './blockers/parts.ts'
import {
  BARK,
  blades,
  boulder,
  bridge,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
  TAU,
} from './shared.ts'

export const TITAN = {
  color: '#77695f',
  top: '#d9c8b0',
  skin: 'stone' as const,
}
export const EARTH = {
  color: '#9a5232',
  top: '#e0a066',
  skin: 'stone' as const,
}
export const RUNE = { color: '#17c4b0', top: '#b6fff0', glow: 0.8 }
const DRY = { color: '#b98a34', top: '#f2d878' }
const LICHEN = { color: '#8a8a3a', top: '#dfd06a' }

/** Des traits de rune, gravés à plat sur une face tournée vers +z. */
export const GLYPHS: readonly (readonly (readonly [
  number,
  number,
  number,
  number,
])[])[] = [
  [
    [0, -1, 0, 1],
    [0, 1, 0.6, 0.4],
    [0, 0.2, 0.6, -0.4],
  ],
  [
    [0, 1, 0.5, 0.35],
    [0.5, 0.35, 0, -0.3],
    [0, -0.3, -0.5, 0.35],
    [-0.5, 0.35, 0, 1],
    [0, -0.3, 0, -1],
  ],
  [
    [-0.5, 1, 0.5, 0.35],
    [0.5, 0.35, -0.5, -0.35],
    [-0.5, -0.35, 0.5, -1],
  ],
  [
    [0, -1, 0, 1],
    [-0.55, 0.45, 0.55, 0.45],
    [-0.55, -0.35, 0.55, -0.35],
  ],
]
export const glyph = (
  i: number,
  k: number,
  [x, y, z]: At,
  p: Paint = RUNE,
): BufferGeometry[] =>
  GLYPHS[i % GLYPHS.length].map(([ax, ay, bx, by]) => {
    const [dx, dy] = [(bx - ax) * k, (by - ay) * k]
    return box(0.24 * k, Math.hypot(dx, dy) + 0.12 * k, 0.05, {
      ...p,
      turn: [0, 0, -Math.atan2(dx, dy)],
      at: [x + ((ax + bx) / 2) * k, y + ((ay + by) / 2) * k, z],
    })
  })

/** Une pierre dressée, runes allumées. */
const standing = (h: number, seed: number): PropModel => ({
  ...model(h + 0.1, [
    hewn(0.62, h, 0.4, seed, {
      ...TITAN,
      cap: '#b7ad62',
      at: [0, h / 2 - 0.12, 0],
      turn: [0.03, 0, seed % 2 ? 0.05 : -0.06],
    }),
    ...Array.from({ length: Math.floor(h / 0.5) }, (_, i) =>
      glyph(i + seed, 0.15, [0, 0.42 + i * 0.44, 0.21]),
    ).flat(),
    ...ring(5, 0.44, seed).map(([x, z], i) =>
      crag(0.12 + hash(i, seed) * 0.06, i + seed, {
        ...TITAN,
        cracks: 0,
        detail: 4,
        at: [x, 0, z],
      }),
    ),
    ...tuft(0.34, 0.26, DRY, 0),
    ...tuft(-0.36, 0.2, DRY, 0),
  ]),
  faces: true,
})

/** Un érable d'automne : tronc noueux, houppiers étagés. */
const maple = (low: string, high: string, seed: number): PropModel =>
  model(
    2.7,
    [
      limb(
        [
          [0, -0.12, 0],
          [0.12, 0.5, 0.04],
          [-0.06, 1.1, 0],
          [0.06, 1.7, 0],
        ],
        0.17,
        0.08,
        BARK,
      ),
      ...ring(4, 1, seed).map(([x, z], i) =>
        limb(
          [
            [0, 0.95 + i * 0.12, 0],
            [x * 0.35, 1.3 + i * 0.1, z * 0.35],
            [x * 0.68, 1.55 + i * 0.12, z * 0.68],
          ],
          0.07,
          0.03,
          BARK,
        ),
      ),
      ...ring(4, 0.7, seed).map(([x, z], i) =>
        foliage(0.44 + hash(i, seed) * 0.12, seed + i, 0.12, {
          color: low,
          top: high,
          at: [x, 1.68 + i * 0.1, z],
          size: [1.15, 0.66, 1.15],
        }),
      ),
      foliage(0.6, seed + 6, 0.12, {
        color: low,
        top: high,
        at: [0.04, 2.24, 0],
        size: [1.1, 0.72, 1.1],
      }),
    ],
    true,
  )

/** Des pierres en équilibre. */
const cairn = (seed: number, n: number): BufferGeometry[] => {
  let y = 0
  return Array.from({ length: n }, (_, i) => {
    const r = 0.36 * 0.78 ** i
    const flat = 0.5 + hash(i, seed) * 0.16
    y += r * flat * (i ? 0.95 : 0.7)
    const made = crag(r, seed + i, {
      ...(i % 2 ? EARTH : TITAN),
      cracks: 1,
      detail: 6,
      at: [(hash(i, seed, 2) - 0.5) * 0.08, y, (hash(i, seed, 3) - 0.5) * 0.08],
      size: [1.15, flat, 1.05],
    })
    y += r * flat * 0.8
    return made
  })
}

/** Une main de géant à demi enfouie, paume vers le ciel. */
const buriedHand = (): PropModel =>
  model(0.8, [
    crag(0.42, 3, { ...TITAN, detail: 9, at: [0, 0, 0], size: [1.1, 0.55, 1] }),
    ...[-0.3, -0.1, 0.1, 0.3].flatMap((x, i) => {
      const h = [0.36, 0.48, 0.45, 0.32][i]
      return [
        hewn(0.17, h, 0.18, i + 2, {
          ...TITAN,
          at: [x, 0.2 + h / 2, -0.28],
          turn: [0.18, 0, -x * 0.5],
        }),
        hewn(0.155, 0.26, 0.16, i + 7, {
          ...TITAN,
          at: [x * 1.18, 0.24 + h, -0.12],
          turn: [1, 0, -x * 0.5],
        }),
      ]
    }),
    hewn(0.17, 0.42, 0.18, 9, {
      ...TITAN,
      at: [0.46, 0.22, 0.14],
      turn: [-0.2, 0, -0.75],
    }),
    ...tuft(0.05, 0.1, DRY, 0.2),
    ...moss([-0.24, 0.16, 0.2], 0.14, 4, LICHEN),
  ])

/**
 * La tête d'un colosse, tournée vers +z : arcade, nez droit, mâchoire carrée,
 * et deux yeux de rune. `k` : sa largeur.
 */
export const titanHead = (k: number, seed: number): BufferGeometry[] =>
  [
    hewn(1, 0.62, 0.92, seed, { ...TITAN, at: [0, 0.98, 0] }),
    hewn(0.92, 0.58, 0.8, seed + 1, { ...TITAN, at: [0, 0.42, 0.02] }),
    hewn(1.06, 0.2, 0.3, seed + 2, { ...TITAN, at: [0, 0.98, 0.4] }),
    hewn(0.22, 0.46, 0.26, seed + 3, { ...TITAN, at: [0, 0.7, 0.5] }),
    hewn(0.62, 0.12, 0.16, seed + 4, { ...TITAN, at: [0, 0.38, 0.44] }),
    hewn(0.72, 0.22, 0.2, seed + 5, { ...TITAN, at: [0, 0.2, 0.4] }),
    ...[-1, 1].flatMap((s) => [
      box(0.2, 0.075, 0.06, { ...RUNE, at: [s * 0.27, 0.82, 0.455] }),
      hewn(0.16, 0.46, 0.34, seed + 6 + s, {
        ...TITAN,
        at: [s * 0.54, 0.72, 0],
      }),
    ]),
    hewn(0.82, 0.16, 0.78, seed + 9, { ...EARTH, at: [0, 1.33, -0.02] }),
    ...glyph(seed, 0.12, [0, 1.14, 0.49]),
  ].map((g) => g.scale(k, k, k))

/** Une tête roulée là il y a longtemps, à demi enfouie. */
const fallenHead = (): PropModel => ({
  ...model(0.8, [
    ...titanHead(0.58, 11).map((g) =>
      g.rotateZ(0.42).rotateX(-0.2).translate(0.05, -0.12, 0),
    ),
    ...moss([-0.2, 0.62, 0], 0.17, 4, LICHEN),
    ...tuft(0.36, 0.26, DRY, 0),
    ...tuft(-0.34, 0.3, DRY, 0),
  ]),
  faces: true,
})

/** Un colosse assis dans la terre jusqu'à la taille, un érable à l'épaule. */
const colossus = (): PropModel =>
  model(
    5.4,
    [
      // Le torse, en gros blocs disjoints.
      hewn(1.7, 0.5, 1.2, 2, { ...EARTH, at: [0, 0.05, -0.05] }),
      ...[-1, 1].flatMap((s) => [
        hewn(0.84, 0.46, 1.16, 30 + s, { ...TITAN, at: [s * 0.44, 0.52, 0] }),
        crag(0.92, 33 + s, {
          ...TITAN,
          detail: 14,
          at: [s * 0.66, 1.3, -0.12],
          size: [1.02, 0.84, 0.9],
        }),
      ]),
      hewn(0.62, 0.84, 0.4, 5, { ...TITAN, at: [0, 1.24, 0.55] }),
      hewn(1.5, 0.3, 1.05, 6, { ...EARTH, at: [0, 1.98, -0.1] }),
      ...glyph(1, 0.3, [0, 1.26, 0.77]),
      ...[-1, 1].flatMap((s) => [
        // L'épaule, le bras, l'avant-bras posé devant, le poing.
        crag(0.72, 6 + s, { ...TITAN, detail: 12, at: [s * 1.62, 1.62, -0.1] }),
        hewn(0.66, 1.15, 0.72, 8 + s, {
          ...TITAN,
          at: [s * 1.86, 0.72, 0.12],
          turn: [-0.25, 0, s * 0.1],
        }),
        hewn(0.62, 0.6, 1.25, 11 + s, {
          ...TITAN,
          at: [s * 1.72, 0.2, 0.95],
          turn: [0, s * -0.22, 0],
        }),
        ...[0, 1, 2, 3].map((i) =>
          hewn(0.17, 0.3, 0.42, 14 + i + s, {
            ...TITAN,
            at: [s * 1.6 + (i - 1.5) * 0.18, 0.14, 1.72],
          }),
        ),
        ...glyph(2 + s, 0.13, [s * 1.62, 0.72, 0.6]),
      ]),
      ...titanHead(1.32, 4).map((g) =>
        g.rotateX(0.14).rotateZ(-0.05).translate(0, 2.02, 0.12),
      ),
      ...moss([-1.55, 2.24, 0], 0.42, 3, LICHEN),
      ...moss([0.35, 3.94, 0.05], 0.36, 5, LICHEN),
      ...moss([1.75, 0.55, 1.2], 0.24, 7, LICHEN),
      // L'érable qui a poussé sur l'épaule.
      limb(
        [
          [1.5, 2.1, -0.2],
          [1.7, 2.7, -0.2],
          [1.55, 3.2, -0.15],
        ],
        0.13,
        0.06,
        BARK,
      ),
      ...[
        [1.2, 3.35, -0.1, 0.44],
        [1.95, 3.4, -0.2, 0.48],
        [1.55, 3.75, -0.2, 0.52],
      ].map(([x, y, z, r], i) =>
        foliage(r, i + 3, 0.12, {
          color: '#d2541e',
          top: '#ffb63c',
          at: [x, y, z],
          size: [1.15, 0.75, 1.1],
        }),
      ),
      ...vine(
        [
          [-1.2, 1.95, 0.55],
          [-1.05, 1.5, 0.72],
          [-1.15, 1, 0.72],
          [-1, 0.45, 0.72],
        ],
        0.13,
        LICHEN,
      ),
      ...ring(11, 2.35, 0.2).map(([x, z], i) =>
        crag(0.2 + hash(i, 3) * 0.2, i + 4, {
          ...(i % 3 ? TITAN : EARTH),
          cracks: 0,
          detail: 5,
          at: [x, -0.05, z * 0.8 + 0.2],
        }),
      ),
    ],
    false,
    [
      // Des pierres que la magie du colosse tient en l'air.
      {
        id: 'halo-stone',
        count: 7,
        parts: [
          {
            geometry: hewn(0.3, 0.42, 0.13, 3, { ...TITAN }),
          },
          { geometry: glyphPlate() },
        ],
        pose: (i, t, out) => {
          const a = (i / 7) * TAU + t * 0.16
          out.x = Math.sin(a) * 1.75
          out.z = Math.cos(a) * 1.15 + 0.05
          out.y = 4.25 + Math.sin(t * 0.8 + i * 1.7) * 0.1
          out.yaw = a
          out.roll = Math.sin(t * 0.5 + i) * 0.08
        },
      },
      circling(
        'eagle',
        {
          body: { color: '#5a3a26', top: '#9a6b42' },
          wing: { color: '#4a2f20', top: '#8a5c38' },
          beak: '#f0b43c',
          tip: '#2a1a14',
          belly: '#d9b98a',
          span: 0.72,
        },
        { count: 2, radius: 3, height: 5.2, speed: 0.32, beat: 1.4 },
      ),
    ],
  )

/** La rune d'une pierre flottante, fondue en une pièce. */
const glyphPlate = () => fuse(glyph(0, 0.11, [-0.02, 0, 0.075]))

const FIRE_LEAF = ['#c9451f', '#ff9a3c'] as const
const GOLD_LEAF = ['#d98a1e', '#ffe06a'] as const
const RED_LEAF = ['#a82f2a', '#f0704a'] as const

export const monolith = (): PropSet => ({
  tall: [
    maple(...FIRE_LEAF, 2),
    maple(...GOLD_LEAF, 5),
    maple(...RED_LEAF, 8),
    standing(1.7, 2),
    standing(1.25, 5),
    model(1.6, [...cairn(3, 5), ...tuft(0.36, 0.2, DRY, 0)]),
  ],
  low: [
    buriedHand(),
    fallenHead(),
    model(0.85, [...cairn(6, 3), ...tuft(-0.34, 0.18, DRY, 0)]),
    boulder(4, '#77695f', '#d9c8b0', '#c9b45a'),
    boulder(9, '#8f4c30', '#dd9c68'),
    model(
      0.55,
      [
        foliage(0.3, 4, 0.14, {
          color: '#b8501f',
          top: '#ffb04a',
          at: [0, 0.18, 0],
          size: [1.2, 0.8, 1.1],
        }),
        foliage(0.2, 7, 0.14, {
          color: '#c98420',
          top: '#ffe07a',
          at: [0.34, 0.1, 0.12],
        }),
      ],
      true,
    ),
  ],
  cover: [
    model(0.34, blades(isFine() ? 8 : 5, 0.34, 0.15, 0.028, DRY), true),
    pebbles('#8f5236', '#dfb088'),
    model(
      0.1,
      ring(5, 0.12).map(([x, z], i) =>
        blob(
          0.05,
          i,
          0,
          {
            color: i % 2 ? '#d2541e' : '#e8a030',
            top: '#ffc45a',
            at: [x, 0.02, z],
            size: [1, 0.25, 0.7],
          },
          1,
        ),
      ),
    ),
  ],
  shore: [
    reeds('#8a7a34', '#e0cc74', '#a86c40'),
    boulder(6, '#77695f', '#cfc0aa'),
  ],
  bridge: bridge(TITAN, true),
  landmark: colossus(),
})
