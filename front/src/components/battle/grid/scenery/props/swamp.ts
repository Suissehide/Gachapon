// Marais : une eau verte et dormante, des palétuviers sur leurs racines, et
// une cabane sur pilotis où quelqu'un a laissé la lumière.
import type { BufferGeometry } from 'three'

import { bole, plank } from '../carving.ts'
import { blade, blob, box, drum, foliage, isFine, limb } from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, lantern, moss, skull, tuft } from './blockers/parts.ts'
import { plume } from './plume.ts'
import {
  arch,
  blades,
  boulder,
  lilies,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
} from './shared.ts'

const BARK = { color: '#4a4235', top: '#8f8262' }
const LEAF = { color: '#46602b', top: '#a7b851' }
const STRAND = { color: '#6f7a4a', top: '#b9bd7c' }
const WOOD = { color: '#5c4936', top: '#a58a63' }
const LIT = { color: '#ffab3d', top: '#ffe59a', glow: 0.75 }

/** Un palétuvier : le tronc porté par ses racines, bien au-dessus de l'eau. */
const mangrove = (seed: number): PropModel =>
  model(
    2.9,
    [
      limb(
        [
          [0, 0.75, 0],
          [0.12, 1.2, 0.04],
          [-0.06, 1.7, 0],
          [0.05, 2.1, 0],
        ],
        0.17,
        0.08,
        BARK,
      ),
      ...ring(8, 1, seed).map(([x, z], i) => {
        const far = 0.48 + hash(i, seed) * 0.25
        return limb(
          [
            [x * 0.05, 0.95 + (i % 3) * 0.1, z * 0.05],
            [x * far * 0.7, 0.68, z * far * 0.7],
            [x * far, 0.15, z * far],
            [x * far * 1.05, -0.45, z * far * 1.05],
          ],
          0.065,
          0.035,
          BARK,
        )
      }),
      ...ring(4, 1, seed + 1).map(([x, z], i) =>
        limb(
          [
            [0, 1.35 + i * 0.1, 0],
            [x * 0.35, 1.7, z * 0.35],
            [x * 0.75, 1.95 + (i % 2) * 0.15, z * 0.75],
          ],
          0.07,
          0.03,
          BARK,
        ),
      ),
      ...ring(4, 0.68, seed + 1).map(([x, z], i) =>
        foliage(0.44 + (i % 2) * 0.08, seed + i, 0.1, {
          ...LEAF,
          at: [x, 2.05 + (i % 2) * 0.16, z],
          size: [1.2, 0.58, 1.2],
        }),
      ),
      foliage(0.58, seed + 7, 0.1, {
        ...LEAF,
        at: [0, 2.42, 0],
        size: [1.2, 0.6, 1.2],
      }),
      // Des barbes de lichen, immobiles.
      ...ring(isFine() ? 14 : 6, 0.72, seed).map(([x, z], i) =>
        blade(
          [x, 1.98, z],
          [x * 1.02, 1.2 + hash(i, seed, 2) * 0.45, z * 1.02],
          0.1,
          { ...STRAND, tone: 0.85 + (i % 3) * 0.12 },
        ),
      ),
    ],
    true,
  )

/** Un tronc mort, cassé, debout dans la vase. */
const snag = (): PropModel =>
  model(1.9, [
    bole(
      [
        [0, -0.2, 0],
        [0.08, 0.7, 0],
        [0.02, 1.5, 0.05],
      ],
      {
        sides: isFine() ? 26 : 8,
        rings: isFine() ? 12 : 4,
        radius: (t, a) =>
          0.2 - t * 0.07 + 0.2 * (1 - t) ** 8 + Math.sin(a * 7 + t * 5) * 0.015,
        shade: (_, a) => 0.8 + Math.sin(a * 7) * 0.2,
        rim: (a) => Math.sin(a * 3) * 0.16 + hash(Math.floor(a * 3), 3) * 0.2,
      },
      BARK,
    ),
    limb(
      [
        [0.05, 0.95, 0],
        [0.4, 1.2, 0.08],
        [0.5, 1.6, 0.1],
      ],
      0.06,
      0.015,
      BARK,
    ),
    // Des champignons en étagère.
    ...[0.55, 0.78, 0.98].map((y, i) =>
      blob(
        0.13 - i * 0.02,
        i,
        0,
        {
          color: '#b0713a',
          top: '#f0c47c',
          at: [-0.12, y, 0.14 - i * 0.02],
          size: [1.1, 0.3, 1],
        },
        3,
      ),
    ),
  ])

/** Des touffes de hautes herbes et leur quenouille. */
const sedge = (): PropModel =>
  model(
    0.8,
    [
      ...blades(11, 0.75, 0.3, 0.035, { color: '#4d6a30', top: '#c1c766' }),
      ...blades(6, 0.5, 0.16, 0.03, { color: '#5a7a35', top: '#d6d47c' }),
    ],
    true,
  )

const bones = (): PropModel =>
  model(0.5, [
    ...skull([0, 0, 0], 0.16, 0.4),
    limb(
      [
        [-0.35, 0.03, 0.12],
        [-0.12, 0.07, 0.26],
        [0.22, 0.04, 0.3],
      ],
      0.03,
      0.03,
      { color: '#b9ae97', top: '#f1e9d6' },
    ),
    ...tuft(0.22, -0.12, { color: '#4d6a30', top: '#c1c766' }, 0),
  ])

const hut = (): PropModel => {
  const FLOOR = 0.95
  const post = (x: number, z: number, h = 2.3) =>
    limb(
      [
        [x, -1.1, z],
        [x + 0.02, 0.2, z],
        [x, h - 1.1, z],
      ],
      0.075,
      0.06,
      WOOD,
    )
  const wall: BufferGeometry[] = Array.from({ length: 13 }, (_, i) =>
    plank(0.15, 1.05 - (i % 3) * 0.02, 0.05, i, {
      ...WOOD,
      at: [-0.93 + i * 0.155, FLOOR + 0.55, 0.62],
    }),
  )
  const thatch = (z: number, tilt: number) =>
    Array.from(
      { length: isFine() ? 5 : 3 },
      (_, row, rows = isFine() ? 5 : 3) =>
        Array.from(
          { length: isFine() ? 21 : 9 },
          (_, i, n = isFine() ? 21 : 9) => {
            const t = row / rows
            const x = -1.35 + ((i + (row % 2) * 0.5) / n) * 2.75
            return blade(
              [x, FLOOR + 2.02 - t * 0.82, z * t * 1.05],
              [
                x + (hash(i, row) - 0.5) * 0.12,
                FLOOR + 1.62 - t * 0.86 - hash(i, row, 2) * 0.08,
                z * (t * 1.05 + 0.42),
              ],
              isFine() ? 0.2 : 0.42,
              {
                color: '#7a6a3a',
                top: '#c9b670',
                tone: 0.72 + hash(i, row, 3) * 0.4 + tilt,
              },
            )
          },
        ),
    ).flat()
  return model(
    3.6,
    [
      ...[-1.05, 1.05].flatMap((x) => [post(x, 0.65), post(x, -0.65)]),
      ...[-0.5, 0.5].map((x) => post(x, 1.45, 2.15)),
      ...Array.from({ length: 15 }, (_, i) =>
        plank(0.16, 0.06, i > 3 && i < 11 ? 2.5 : 1.7, i, {
          ...WOOD,
          at: [-1.18 + i * 0.169, FLOOR, i > 3 && i < 11 ? 0.42 : 0],
        }),
      ),
      box(1.95, 1.05, 1.15, {
        color: '#43362a',
        top: '#6f5a42',
        at: [0, FLOOR + 0.55, 0],
      }),
      ...wall,
      ...[-1.0, 1.0].map((x) =>
        plank(0.05, 1.05, 1.24, 6, { ...WOOD, at: [x, FLOOR + 0.55, 0] }),
      ),
      // La porte entrouverte, une fenêtre ronde.
      arch(0.52, 0.92, 0.06, { ...LIT, at: [-0.4, FLOOR + 0.04, 0.63] }),
      ...[0, 1, 2].map((i) =>
        plank(0.16, 0.86, 0.05, i, {
          color: '#4b6a5a',
          top: '#8fb396',
          at: [i * 0.165, 0.45, 0],
        })
          .rotateY(-0.75)
          .translate(-0.66, FLOOR + 0.02, 0.72),
      ),
      drum(0.21, 0.21, 0.08, 20, {
        ...WOOD,
        at: [0.48, FLOOR + 0.66, 0.64],
        turn: [Math.PI / 2, 0, 0],
      }),
      drum(0.16, 0.16, 0.1, 20, {
        ...LIT,
        at: [0.48, FLOOR + 0.66, 0.65],
        turn: [Math.PI / 2, 0, 0],
      }),
      plank(0.34, 0.03, 0.12, 2, { ...WOOD, at: [0.48, FLOOR + 0.66, 0.66] }),
      plank(0.03, 0.34, 0.12, 3, { ...WOOD, at: [0.48, FLOOR + 0.66, 0.66] }),
      // Le chaume, rang par rang, et le faîte ligaturé.
      ...thatch(1, 0),
      ...thatch(-1, -0.12),
      limb(
        [
          [-1.4, FLOOR + 2.05, 0],
          [0, FLOOR + 2.0, 0],
          [1.4, FLOOR + 2.05, 0],
        ],
        0.09,
        0.09,
        { color: '#8a7842', top: '#dcc982' },
        11,
      ),
      drum(0.11, 0.14, 0.7, 10, {
        color: '#66625a',
        top: '#a29c8c',
        at: [0.72, FLOOR + 1.95, -0.3],
      }),
      // L'échelle qui descend dans l'eau.
      ...[-0.2, 0.2].map((x) =>
        limb(
          [
            [x, FLOOR + 0.35, 1.62],
            [x, 0.4, 1.78],
            [x, -0.7, 1.98],
          ],
          0.03,
          0.03,
          WOOD,
        ),
      ),
      ...[0, 1, 2, 3, 4].map((i) =>
        plank(0.42, 0.045, 0.07, i, {
          ...WOOD,
          at: [0, FLOOR - 0.12 - i * 0.27, 1.69 + i * 0.05],
        }),
      ),
      limb(
        [
          [1.05, FLOOR + 0.1, 0.72],
          [1.1, FLOOR + 1.2, 0.95],
          [0.95, FLOOR + 1.32, 1.2],
        ],
        0.035,
        0.025,
        WOOD,
      ),
      ...lantern([0.95, FLOOR + 1.3, 1.2], 0.2),
      // Un filet qui sèche, une nasse.
      ...Array.from({ length: 6 }, (_, i) =>
        limb(
          [
            [-1.1, FLOOR + 1.0 - i * 0.13, 0.75],
            [-0.8, FLOOR + 0.86 - i * 0.14, 1.12],
            [-0.5, FLOOR + 0.95 - i * 0.13, 1.45],
          ],
          0.008,
          0.008,
          { color: '#b9a878' },
        ),
      ),
      ...moss([-0.9, FLOOR + 1.6, 0.6], 0.2, 5),
      ...moss([0.95, FLOOR + 1.45, 0.75], 0.17, 8),
    ],
    false,
    [
      plume('plume', 7, [0.72, FLOOR + 2.3, -0.3], {
        seed: 6,
        paint: { color: '#7d8a80', top: '#dfe6d8', glow: 0.08 },
        rise: 1.4,
        drift: [1.1, 0.3],
        size: 0.32,
        speed: 0.07,
      }),
      {
        id: 'punt',
        count: 1,
        parts: [{ geometry: punt() }],
        pose: (_, t, out) => {
          out.x = 1.75 + Math.sin(t * 0.3) * 0.08
          out.y = -0.42 + Math.sin(t * 1.1) * 0.02
          out.z = 1.4
          out.yaw = 0.25 + Math.sin(t * 0.27) * 0.12
          out.roll = Math.sin(t * 1.1 + 1) * 0.04
        },
      },
    ],
  )
}

/** La barque plate, amarrée au pied de la cabane. */
const punt = (): BufferGeometry =>
  model(0.4, [
    box(0.52, 0.06, 1.7, { ...WOOD, at: [0, 0.02, 0] }),
    ...[-0.27, 0.27].flatMap((x) => [
      plank(0.05, 0.2, 1.75, 3, { ...WOOD, at: [x, 0.13, 0] }),
    ]),
    ...[-0.86, 0.86].map((z) =>
      plank(0.56, 0.2, 0.05, 5, {
        ...WOOD,
        at: [0, 0.15, z],
        turn: [z * 0.3, 0, 0],
      }),
    ),
    ...[-0.35, 0.35].map((z) =>
      plank(0.52, 0.04, 0.18, 7, { ...WOOD, at: [0, 0.18, z] }),
    ),
    limb(
      [
        [0.1, 0.24, -1],
        [0.02, 0.28, 0],
        [-0.12, 0.26, 1.2],
      ],
      0.022,
      0.022,
      { color: '#8a7452', top: '#d5b981' },
    ),
  ]).geometry

/** Un nénuphar géant, au bord relevé. */
const platter = (): PropModel => {
  const at: At[] = [
    [0, 0, 0],
    [0.62, 0, 0.3],
  ]
  return model(0.25, [
    ...at.flatMap(([x, y, z], i) => [
      drum(0.36 - i * 0.1, 0.34 - i * 0.1, 0.04, 24, {
        color: '#4f8a3f',
        top: '#a8cc5c',
        at: [x, y + 0.02, z],
      }),
      ...ring(isFine() ? 22 : 9, 0.35 - i * 0.1).map(([dx, dz, a]) =>
        box(0.11 - i * 0.03, 0.08, 0.02, {
          color: '#7a5a3a',
          top: '#b7c765',
          at: [x + dx, y + 0.05, z + dz],
          turn: [0, Math.PI / 2 - a, 0],
        }),
      ),
    ]),
  ])
}

export const swamp = (): PropSet => ({
  tall: [mangrove(1), mangrove(5), mangrove(9), snag()],
  low: [
    sedge(),
    sedge(),
    reeds('#55702f', '#bcc064', '#9a6a42'),
    bones(),
    boulder(5, '#565a44', '#9a9a70', '#7a8f45'),
  ],
  cover: [
    model(
      0.3,
      blades(6, 0.32, 0.16, 0.028, { color: '#55702f', top: '#c5c767' }),
      true,
    ),
    pebbles('#5d5f48', '#a5a37c'),
  ],
  shore: [reeds('#4d6a30', '#b9bd60', '#8f6038'), mangrove(3), sedge()],
  afloat: [
    platter(),
    lilies('#4f7f3c', '#a7c65a', '#f7d9f0'),
    lilies('#5b8a3a', '#b9cf62', '#fff3c4'),
  ],
  landmark: hut(),
})
