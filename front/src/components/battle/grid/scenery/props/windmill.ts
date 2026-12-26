// La pièce maîtresse de la prairie : un moulin à galerie, bâti pièce à pièce.
import type { BufferGeometry } from 'three'

import { bole, hewn, plank } from '../carving.ts'
import {
  blob,
  box,
  cone,
  drum,
  fuse,
  isFine,
  limb,
  type Paint,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, lantern, tuft, vine } from './blockers/parts.ts'
import { model, type PropModel, ring, TAU } from './shared.ts'

const STONE = { color: '#857c6e', top: '#c9bfab' }
const PLASTER = { color: '#d9c7a2', top: '#fdf4de' }
const TIMBER = { color: '#5e4029', top: '#94694a' }
const WOOD = { color: '#8a5f3e', top: '#c4945f' }
const BRICK = { color: '#a3553c', top: '#d6886a' }
const IRON = { color: '#3a3d45', top: '#8d939c' }
const SHUTTER = { color: '#2f6f73', top: '#5fb0a8' }
const PANE = { color: '#ffb84d', top: '#ffe39a', glow: 0.55 }

const [FOOT, NECK] = [0.6, 3.05]
/** Rayon de la tour à une hauteur donnée : elle s'affine, un peu creusée. */
const girth = (y: number) => {
  const t = (y - FOOT) / (NECK - FOOT)
  return 0.96 - t * 0.36 - Math.sin(t * Math.PI) * 0.04
}

/** Pose sur la tour ce qui est modelé à l'origine, tourné vers +z. */
const against = (
  parts: BufferGeometry[],
  a: number,
  y: number,
  out = 0,
): BufferGeometry[] =>
  parts.map((g) =>
    g
      .rotateX(-0.14)
      .translate(0, y, girth(y) + out)
      .rotateY(a),
  )

const masonry = () =>
  [0, 1, 2].flatMap((row) => {
    const n = 15 - row
    const r = 1.1 - row * 0.06
    return Array.from({ length: n }, (_, i) => {
      const a = ((i + (row % 2) * 0.5 + hash(i, row) * 0.16) / n) * TAU
      return hewn(
        ((TAU * r) / n) * (0.93 + hash(i, row, 2) * 0.1),
        0.225,
        0.26,
        i + row * 20,
        { ...STONE, turn: [0, 0, (hash(i, row, 3) - 0.5) * 0.05] },
      )
        .translate(0, 0.02 + row * 0.215, r)
        .rotateY(a)
    })
  })

/** Un éclat de crépi tombé : les briques paraissent. */
const bricks = (a: number, y: number, seed: number) =>
  against(
    [-1, 0, 1].flatMap((row) =>
      Array.from({ length: 3 - Math.abs(row) }, (_, i) =>
        box(0.15, 0.065, 0.05, {
          ...(hash(i, row + 2, seed) > 0.4 ? BRICK : { color: '#8d4a35' }),
          at: [
            (i - (2 - Math.abs(row)) / 2) * 0.165 + hash(row + 3, seed) * 0.05,
            row * 0.08,
            0,
          ],
        }),
      ),
    ),
    a,
    y,
    -0.005,
  )

const casement = (a: number, y: number, blooms: boolean) =>
  against(
    [
      box(0.3, 0.38, 0.05, PANE),
      box(0.4, 0.06, 0.11, { ...TIMBER, at: [0, 0.21, 0.01] }),
      box(0.44, 0.06, 0.15, { ...TIMBER, at: [0, -0.21, 0.02] }),
      ...[-1, 1].flatMap((s) => [
        box(0.05, 0.4, 0.09, { ...TIMBER, at: [s * 0.17, 0, 0.01] }),
        // Les volets, ouverts, et leurs lattes.
        box(0.16, 0.38, 0.035, {
          ...SHUTTER,
          at: [s * 0.28, 0, 0.0],
          turn: [0, s * 0.3, 0],
        }),
        ...[-1, 0, 1].map((k) =>
          box(0.12, 0.025, 0.02, {
            color: '#7cc7bd',
            at: [s * 0.28, k * 0.1, 0.025],
            turn: [0, s * 0.3, 0],
          }),
        ),
      ]),
      box(0.025, 0.36, 0.03, { ...TIMBER, at: [0, 0, 0.03] }),
      box(0.3, 0.025, 0.03, { ...TIMBER, at: [0, 0.02, 0.03] }),
      ...(blooms
        ? [
            box(0.42, 0.09, 0.12, { ...WOOD, at: [0, -0.27, 0.11] }),
            ...Array.from({ length: 9 }, (_, i) =>
              blob(
                0.045 + hash(i, 3) * 0.02,
                i,
                0.1,
                {
                  color: ['#4f8a3a', '#ff7fa0', '#ffd35a'][i % 3],
                  at: [-0.18 + i * 0.045, -0.2 + (i % 2) * 0.03, 0.12],
                },
                2,
              ),
            ),
          ]
        : []),
    ],
    a,
    y,
    0.01,
  )

const door = () => [
  ...against(
    [
      ...[-1.5, -0.5, 0.5, 1.5].map((k, i) =>
        plank(0.105, i % 3 ? 0.78 : 0.68, 0.05, i + 2, {
          ...WOOD,
          at: [k * 0.11, i % 3 ? 0.02 : -0.03, 0.02],
        }),
      ),
      ...[-0.18, 0.2].map((y) =>
        box(0.36, 0.045, 0.03, { ...IRON, at: [-0.03, y, 0.055] }),
      ),
      blob(0.03, 1, 0, { ...IRON, at: [0.15, 0, 0.07] }, 2),
      // L'encadrement de pierre, en plein cintre.
      ...[-0.27, 0, 0.27].flatMap((y, i) =>
        [-1, 1].map((s) =>
          hewn(0.13 + (i % 2) * 0.04, 0.25, 0.14, i + s + 40, {
            ...STONE,
            at: [s * 0.3, y - 0.05, 0.02],
          }),
        ),
      ),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = ((i + 0.5) / 6) * Math.PI
        return hewn(0.15, 0.15, 0.15, i + 50, {
          ...STONE,
          at: [Math.cos(a) * 0.3, 0.24 + Math.sin(a) * 0.25, 0.02],
          turn: [0, 0, a - Math.PI / 2],
        })
      }),
    ],
    0,
    0.98,
    0.03,
  ),
  hewn(0.86, 0.14, 0.36, 61, { ...STONE, at: [0, 0.4, 1.24] }),
  hewn(1.0, 0.14, 0.4, 62, { ...STONE, at: [0, 0.24, 1.42] }),
  hewn(1.16, 0.16, 0.42, 63, { ...STONE, at: [0, 0.07, 1.6] }),
]

const DECK = 1.78
/** La galerie qui fait le tour : planches, jambes de force, garde-corps. */
const gallery = () => {
  const r = girth(DECK) + 0.2
  const rail = (y: number, w: number) =>
    limb(
      ring(17, r + 0.17, 0).map(([x, z], i, all): At => {
        const [ex, ez] = i === 16 ? all[0] : [x, z]
        return [ex, y, ez]
      }),
      w,
      w,
      TIMBER,
    )
  return [
    ...Array.from({ length: 30 }, (_, i) =>
      plank(0.205, 0.045, 0.44, i, { ...WOOD, at: [0, DECK, r] }).rotateY(
        (i / 30) * TAU,
      ),
    ),
    ...ring(10, 1, 0.3).flatMap(([x, z, a]) => [
      limb(
        [
          [x * (girth(1.3) - 0.03), 1.32, z * (girth(1.3) - 0.03)],
          [x * (r + 0.02), DECK - 0.1, z * (r + 0.02)],
          [x * (r + 0.15), DECK - 0.03, z * (r + 0.15)],
        ],
        0.045,
        0.035,
        TIMBER,
      ),
      drum(0.028, 0.032, 0.42, 8, {
        ...TIMBER,
        at: [x * (r + 0.17), DECK + 0.22, z * (r + 0.17)],
        turn: [0, -a, 0],
      }),
      blob(
        0.045,
        1,
        0,
        { ...WOOD, at: [x * (r + 0.17), DECK + 0.45, z * (r + 0.17)] },
        2,
      ),
    ]),
    rail(DECK + 0.4, 0.028),
    rail(DECK + 0.22, 0.018),
  ]
}

/** Le colombage de l'étage : poteaux, sablières, écharpes. */
const frame = () => {
  const on = (a: number, y: number): At => {
    const r = girth(y) + 0.012
    return [Math.sin(a) * r, y, Math.cos(a) * r]
  }
  const beam = (a: number, y: number, b: number, z: number, w = 0.045) =>
    limb([on(a, y), on((a + b) / 2, (y + z) / 2), on(b, z)], w, w, TIMBER)
  const step = TAU / 8
  const HOOP = (y: number) =>
    Array.from({ length: 8 }, (_, i) => beam(i * step, y, (i + 1) * step, y))
  return [
    ...Array.from({ length: 8 }, (_, i) =>
      beam((i + 0.5) * step, DECK, (i + 0.5) * step, NECK),
    ),
    ...HOOP(2.86),
    ...HOOP(DECK + 0.08),
    ...[1, 3, 5, 6].flatMap((i) => [
      beam((i + 0.55) * step, 1.95, (i + 1.45) * step, 2.82, 0.034),
      beam((i + 1.45) * step, 1.95, (i + 0.55) * step, 2.82, 0.034),
    ]),
  ]
}

/** Le toit : une coiffe en cloche couverte de bardeaux, un par un. */
const roof = () => {
  const ROWS = 11
  const [low, high] = [NECK - 0.02, NECK + 1.18]
  const at = (t: number) => ({
    r: 0.86 * (1 - t) ** 0.72 + 0.03 + Math.max(0, 0.12 - t) * 0.9,
    y: low + (high - low) * t,
  })
  const tints = ['#a8412b', '#c4553a', '#b84a33', '#d56a4a', '#9a3a2a']
  return [
    bole(
      [
        [0, low - 0.04, 0],
        [0, (low + high) / 2, 0],
        [0, high, 0],
      ],
      { sides: 32, rings: 14, radius: (t) => at(t).r * 0.95 },
      { color: '#7d2f22' },
    ),
    ...Array.from({ length: ROWS }, (_, row) => {
      const [a, b] = [at(row / ROWS), at((row + 1) / ROWS)]
      const n = Math.max(7, Math.round((TAU * a.r) / 0.2))
      const tilt = Math.atan2(a.r - b.r, b.y - a.y)
      const long = Math.hypot(a.r - b.r, b.y - a.y) * 1.5
      return Array.from({ length: n }, (_, i) =>
        box(
          ((TAU * a.r) / n) * 0.94,
          long * (0.94 + hash(i, row) * 0.14),
          0.04,
          {
            color: tints[Math.floor(hash(i, row, 4) * tints.length)],
            top: '#e98a66',
            turn: [-tilt, 0, (hash(i, row, 5) - 0.5) * 0.07],
          },
        )
          .translate(0, a.y + long * 0.3, (a.r + b.r) / 2 + 0.03)
          .rotateY(((i + (row % 2) * 0.5) / n) * TAU),
      )
    }).flat(),
    // Le faîte : une boule dorée, et une girouette.
    drum(0.07, 0.11, 0.12, 14, { ...IRON, at: [0, high + 0.02, 0] }),
    drum(0.014, 0.018, 0.55, 8, { ...IRON, at: [0, high + 0.32, 0] }),
    blob(
      0.06,
      1,
      0,
      { color: '#d99a2b', top: '#ffe08a', at: [0, high + 0.16, 0] },
      3,
    ),
    box(0.46, 0.022, 0.022, { ...IRON, at: [0, high + 0.48, 0] }),
    cone(0.05, 0.12, 4, {
      ...IRON,
      at: [0.27, high + 0.48, 0],
      turn: [0, 0, -Math.PI / 2],
    }),
    box(0.13, 0.13, 0.016, { ...IRON, at: [-0.24, high + 0.48, 0] }),
  ]
}

/** Une aile : le bras, le treillis, et la toile tendue dessus. */
const sail = (k: number): BufferGeometry[] => {
  const cloth = { color: '#e6d5b0', top: '#fff9ea' }
  const LONG = 1.92
  return [
    limb(
      [
        [0, 0.05, 0],
        [0, 1, 0.01],
        [0, LONG, 0],
      ],
      0.05,
      0.028,
      WOOD,
    ),
    ...[0.13, 0.44].map((x) =>
      box(0.03, 1.42, 0.03, { ...TIMBER, at: [x, 1.16, 0] }),
    ),
    ...Array.from({ length: 8 }, (_, i) =>
      box(0.5, 0.028, 0.03, {
        ...TIMBER,
        at: [0.21, 0.47 + i * 0.198, 0.012],
      }),
    ),
    // La toile se gonfle entre les lattes ; la dernière travée est repliée.
    ...Array.from({ length: 6 }, (_, i) =>
      box(0.36, 0.188, 0.022, {
        ...cloth,
        at: [0.25, 0.57 + i * 0.198, -0.016 - (i % 2) * 0.006],
        turn: [0, 0.07, 0],
      }),
    ),
    limb(
      [
        [0.08, 1.77, 0.0],
        [0.25, 1.75, 0.02],
        [0.43, 1.77, 0.0],
      ],
      0.045,
      0.045,
      cloth,
    ),
    ...(k % 2
      ? [
          box(0.14, 0.13, 0.03, {
            color: '#c9a06a',
            at: [0.27, 0.98, 0.0],
            turn: [0, 0.07, 0.2],
          }),
        ]
      : []),
  ].map((g) => g.rotateZ((-k * Math.PI) / 2 - 0.4))
}

const HUB: At = [0, 3.02, 1.1]

/** Des sacs de farine et une meule usée, au pied. */
const yard = () => {
  const sack: Paint = { color: '#b99b68', top: '#f0dcae' }
  return [
    ...(
      [
        [0.98, 0.2, 1.02, 0.2],
        [1.24, 0.18, 0.76, 1.1],
        [1.1, 0.5, 0.88, 0.6],
      ] as const
    ).flatMap(([x, y, z, turn], i) => [
      blob(
        0.22,
        i + 3,
        0.07,
        { ...sack, at: [x, y, z], size: [1, 0.86, 0.8], turn: [0, turn, 0] },
        5,
      ),
      blob(
        0.075,
        i,
        0.08,
        { ...sack, at: [x, y + 0.21, z], size: [1.1, 0.8, 1] },
        3,
      ),
      drum(0.05, 0.05, 0.03, 10, { color: '#7a5532', at: [x, y + 0.165, z] }),
    ]),
    ...[
      drum(0.42, 0.42, 0.14, 30, STONE),
      drum(0.1, 0.1, 0.16, 14, { color: '#5b5248' }),
      ...ring(8, 0.25).map(([x, z, a]) =>
        box(0.24, 0.02, 0.03, {
          color: '#6e665a',
          at: [x, 0.07, z],
          turn: [0, -a, 0],
        }),
      ),
    ].map((g) => g.rotateX(1.22).rotateY(-0.75).translate(-1.02, 0.36, 0.98)),
  ]
}

/** Ce qui se voit de loin : la silhouette seule. */
const plain = () => [
  drum(1.05, 1.2, 0.65, 12, { ...STONE, at: [0, 0.27, 0] }),
  drum(0.6, 0.96, 2.5, 12, { ...PLASTER, at: [0, 1.8, 0] }),
  cone(0.9, 1.2, 12, { color: '#a8412b', top: '#e98a66', at: [0, 3.6, 0] }),
]

export const windmill = (): PropModel =>
  model(
    4.9,
    isFine()
      ? [
          ...masonry(),
          drum(1, 1.05, 0.6, 24, { color: '#5f574b', at: [0, 0.22, 0] }),
          bole(
            [
              [0, FOOT - 0.1, 0],
              [0, (FOOT + NECK) / 2, 0],
              [0, NECK, 0],
            ],
            {
              sides: 64,
              rings: 40,
              radius: (t, a) =>
                girth(FOOT + (NECK - FOOT) * t) +
                Math.sin(a * 4 + t * 9) * 0.006 +
                Math.sin(a * 9 - t * 17) * 0.004,
              shade: (t, a) =>
                0.95 +
                Math.sin(a * 5 + Math.sin(t * 11) * 2) * 0.03 +
                hash(Math.floor(a * 9), Math.floor(t * 22)) * 0.06 -
                (1 - t) ** 6 * 0.18,
            },
            PLASTER,
          ),
          ...bricks(0.75, 1.15, 1),
          ...bricks(-0.62, 1.5, 2),
          ...bricks(-1.25, 0.82, 3),
          ...door(),
          ...casement(0.02, 2.36, true),
          ...casement(-1.12, 1.24, false),
          ...casement(1.2, 1.24, true),
          ...casement(-1.55, 2.36, false),
          ...casement(1.57, 2.36, false),
          ...gallery(),
          ...frame(),
          ...roof(),
          // L'arbre des ailes sort de la coiffe.
          drum(0.13, 0.15, 0.62, 16, {
            ...TIMBER,
            at: [0, HUB[1], 0.74],
            turn: [Math.PI / 2, 0, 0],
          }),
          drum(0.17, 0.17, 0.05, 18, {
            ...IRON,
            at: [0, HUB[1], 0.9],
            turn: [Math.PI / 2, 0, 0],
          }),
          ...lantern([0.5, 1.42, 1.02], 0.06),
          ...vine(
            [
              [-0.72, 0.1, 0.86],
              [-0.68, 0.7, 0.72],
              [-0.8, 1.15, 0.42],
              [-0.72, 1.6, 0.4],
            ],
            0.1,
          ),
          ...vine(
            [
              [0.98, 0.1, -0.5],
              [0.86, 0.9, -0.3],
              [0.84, 1.5, -0.1],
            ],
            0.1,
          ),
          ...yard(),
          ...[
            [-0.66, 1.42],
            [0.72, 1.5],
            [1.5, 0.3],
            [-1.36, 0.42],
            [-1.42, 0.86],
          ].flatMap(([x, z]) => tuft(x, z, undefined, 0)),
        ]
      : plain(),
    false,
    [
      {
        id: 'sails',
        count: 1,
        parts: [
          {
            geometry: fuse([
              ...[0, 1, 2, 3].flatMap(sail),
              drum(0.13, 0.13, 0.14, 16, {
                ...TIMBER,
                turn: [Math.PI / 2, 0, 0],
              }),
              blob(0.09, 1, 0, { ...IRON, at: [0, 0, 0.09] }, 3),
            ]),
          },
        ],
        pose: (_, t, out) => {
          ;[out.x, out.y, out.z] = HUB
          out.roll = -t * 0.55
        },
      },
    ],
  )
