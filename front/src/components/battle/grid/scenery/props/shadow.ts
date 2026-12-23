// Ombre : un vieux cimetière sous la lune, au bord d'une rivière. Des cyprès,
// des arbres mauves, et pour seule chaleur les bougies et les vitraux.
import { type BufferGeometry, TorusGeometry } from 'three'

import {
  blob,
  box,
  cone,
  drum,
  foliage,
  isFine,
  limb,
  type Paint,
  paint,
  rock,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import {
  arch,
  blades,
  boulder,
  bridge,
  cypress,
  gable,
  leafyTree,
  lilies,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
} from './shared.ts'

const WOOD = { color: '#3b383c', top: '#807c7e' }
const SLATE = { color: '#6f7a7e', top: '#bcc7c5' }
const ROOF = { color: '#4b6576', top: '#8fa9b6' }
const IRON = { color: '#1f262b', top: '#46525a' }
const MOSS = '#6f8a58'
const IVY = { color: '#2f4a3a', top: '#6f9468' }
/** La seule lumière chaude du décor. */
const CANDLE = { color: '#ff9a3c', top: '#ffe09a', glow: 0.95 }
const WISP = { color: '#4fd6b4', top: '#d6fff0', glow: 0.7 }

/** Un vieil arbre nu, aux branches tordues vers le ciel. */
const bareTree = (seed: number): PropModel => {
  const branches = ring(6, 1, seed).flatMap(([x, z], i): BufferGeometry[] => {
    const from = 0.95 + (i % 3) * 0.3
    const long = 0.75 + hash(i, seed) * 0.35
    const tip = from + 0.85 + hash(i, seed, 2) * 0.35
    return [
      limb(
        [
          [x * 0.05, from, z * 0.05],
          [x * long * 0.45, from + 0.2, z * long * 0.45],
          [x * long * 0.72, from + 0.5, z * long * 0.72],
          [x * long, tip, z * long],
        ],
        0.085,
        0.012,
        WOOD,
      ),
      ...[-1, 1].map((s) =>
        limb(
          [
            [x * long * 0.6, from + 0.36, z * long * 0.6],
            [
              x * long * 0.85 - z * s * 0.14,
              from + 0.52,
              z * long * 0.85 + x * s * 0.14,
            ],
            [
              x * long * 1.05 - z * s * 0.3,
              from + 0.8,
              z * long * 1.05 + x * s * 0.3,
            ],
          ],
          0.035,
          0.006,
          WOOD,
        ),
      ),
    ]
  })
  return model(2.5, [
    limb(
      [
        [0, -0.12, 0],
        [-0.08, 0.5, 0.04],
        [0.08, 1.05, 0],
        [-0.03, 1.65, 0.03],
        [0.06, 2.4, 0],
      ],
      0.21,
      0.02,
      WOOD,
    ),
    ...ring(5, 0.2, seed).map(([x, z]) =>
      limb(
        [
          [x * 0.4, 0.28, z * 0.4],
          [x * 1.4, 0.03, z * 1.4],
          [x * 2.6, -0.12, z * 2.6],
        ],
        0.09,
        0.03,
        WOOD,
      ),
    ),
    ...branches,
  ])
}

/** Un lampadaire de fer, sa lanterne allumée. */
const lamp = (): PropModel =>
  model(1.9, [
    drum(0.13, 0.18, 0.16, 12, { ...IRON, at: [0, 0.04, 0] }),
    drum(0.035, 0.05, 1.5, 10, { ...IRON, at: [0, 0.82, 0] }),
    blob(0.07, 1, 0, { ...IRON, at: [0, 0.5, 0] }, 2),
    limb(
      [
        [0, 1.52, 0],
        [0.05, 1.78, 0],
        [0.25, 1.84, 0],
        [0.36, 1.68, 0],
      ],
      0.032,
      0.02,
      IRON,
    ),
    cone(0.13, 0.12, 6, { ...IRON, flat: true, at: [0.36, 1.62, 0] }),
    drum(0.085, 0.06, 0.2, 6, { ...CANDLE, flat: true, at: [0.36, 1.46, 0] }),
    drum(0.07, 0.05, 0.05, 6, { ...IRON, flat: true, at: [0.36, 1.33, 0] }),
  ])

/** Le tertre devant une stèle. */
const mound = (): BufferGeometry =>
  blob(0.2, 3, 0.06, {
    color: '#40524f',
    top: '#6f8a7c',
    at: [0, 0, 0.36],
    size: [0.95, 0.42, 1.6],
  })

const ENGRAVED = { color: '#4d5a66', top: '#73828c' }

/** Une petite croix en relief. */
const cross = (y: number, z: number, h: number, p: Paint): BufferGeometry[] => [
  box(h * 0.2, h, 0.035, { ...p, at: [0, y, z] }),
  box(h * 0.62, h * 0.2, 0.035, { ...p, at: [0, y + h * 0.16, z] }),
]

/** Une stèle arrondie sur son socle, un cadre creusé et une croix gravée. */
const headstone = (h: number): BufferGeometry[] => [
  box(0.46, 0.09, 0.24, { ...SLATE, at: [0, 0.03, 0] }),
  box(0.39, 0.06, 0.18, { ...SLATE, at: [0, 0.1, 0] }),
  arch(0.32, h, 0.125, { ...SLATE, cap: MOSS, at: [0, 0.12, 0] }),
  arch(0.23, h * 0.78, 0.02, { ...ENGRAVED, at: [0, 0.16, 0.063] }),
  ...cross(0.14 + h * 0.46, 0.075, h * 0.36, SLATE),
  mound(),
]

/** Une croix celtique : l'anneau, les bras évasés, un socle à degrés. */
const celticCross = (): BufferGeometry[] => [
  box(0.42, 0.1, 0.34, { ...SLATE, cap: MOSS, at: [0, 0.03, 0] }),
  box(0.29, 0.1, 0.23, { ...SLATE, at: [0, 0.12, 0] }),
  box(0.11, 0.72, 0.1, { ...SLATE, at: [0, 0.5, 0] }),
  box(0.42, 0.11, 0.1, { ...SLATE, at: [0, 0.64, 0] }),
  paint(new TorusGeometry(0.145, 0.028, 8, isFine() ? 28 : 10), {
    ...SLATE,
    at: [0, 0.64, 0],
  }),
  mound(),
]

/** Un tombeau : une dalle biseautée sur son coffre. */
const tomb = (): BufferGeometry[] => [
  box(0.56, 0.08, 0.96, { ...SLATE, at: [0, 0.02, 0] }),
  box(0.42, 0.24, 0.8, { ...SLATE, at: [0, 0.17, 0] }),
  box(0.52, 0.07, 0.92, { ...SLATE, cap: MOSS, at: [0, 0.32, 0] }),
  box(0.07, 0.03, 0.62, { ...ENGRAVED, at: [0, 0.37, 0] }),
  box(0.26, 0.03, 0.07, { ...ENGRAVED, at: [0, 0.37, -0.14] }),
]

const facing = (made: PropModel): PropModel => {
  made.geometry.scale(1.2, 1.2, 1.2)
  return { ...made, height: made.height * 1.2, faces: true }
}

const candles = (x: number, z: number): BufferGeometry[] =>
  [
    [0, 0, 0.2],
    [0.11, 0.04, 0.13],
    [-0.08, 0.09, 0.1],
  ].flatMap(([dx, dz, h]) => [
    drum(0.04, 0.045, h, 10, {
      color: '#cfc6ae',
      top: '#f6efdc',
      at: [x + dx, h / 2, z + dz],
    }),
    blob(
      0.035,
      1,
      0,
      { ...CANDLE, at: [x + dx, h + 0.045, z + dz], size: [0.8, 1.6, 0.8] },
      2,
    ),
  ])

/** Une grille de fer forgé entre deux piles de pierre. */
const railing = (): PropModel =>
  model(0.8, [
    ...[-0.75, 0.75].flatMap((x) => [
      box(0.2, 0.66, 0.2, { ...SLATE, at: [x, 0.24, 0] }),
      box(0.28, 0.08, 0.28, { ...SLATE, cap: MOSS, at: [x, 0.6, 0] }),
    ]),
    ...[-0.5, -0.3, -0.1, 0.1, 0.3, 0.5].flatMap((x) => [
      drum(0.018, 0.018, 0.62, 6, { ...IRON, at: [x, 0.25, 0] }),
      cone(0.036, 0.11, 6, { ...IRON, at: [x, 0.6, 0] }),
    ]),
    box(1.35, 0.045, 0.04, { ...IRON, at: [0, 0.44, 0] }),
    box(1.35, 0.045, 0.04, { ...IRON, at: [0, 0.1, 0] }),
  ])

const toadstools = (): PropModel =>
  model(
    0.4,
    [
      [0, 0, 0.3],
      [0.17, 0.06, 0.2],
      [-0.13, 0.12, 0.16],
    ].flatMap(([x, z, h]) => [
      drum(0.022, 0.032, h, 8, {
        color: '#8fa9a2',
        top: '#dcebe4',
        at: [x, h / 2, z],
      }),
      blob(h * 0.4, 1, 0.02, { ...WISP, at: [x, h, z], size: [1, 0.55, 1] }, 3),
    ]),
  )

/** Une chapelle gothique à demi ruinée, encore éclairée de l'intérieur. */
const chapel = (): PropModel => {
  const window = (x: number, y: number, z: number, w: number, h: number) => [
    arch(w + 0.14, h + 0.12, 0.1, { ...SLATE, at: [x, y - 0.05, z] }),
    arch(w, h, 0.05, { ...CANDLE, glow: 0.75, at: [x, y, z + 0.05] }),
    box(0.03, h * 0.9, 0.04, { ...IRON, at: [x, y + h * 0.45, z + 0.08] }),
    box(w, 0.03, 0.04, { ...IRON, at: [x, y + h * 0.42, z + 0.08] }),
  ]
  const [tx, tz] = [-1.35, 0.15]
  return model(4.9, [
    box(4, 0.2, 2.4, { ...SLATE, cap: MOSS, at: [0.1, -0.02, 0] }),
    // La nef.
    box(2.5, 1.35, 1.6, { ...SLATE, at: [0.35, 0.72, 0] }),
    gable(2.45, 1.15, 1.62, { ...SLATE, at: [0.35, 1.38, 0] }),
    ...[-1, 1].map((s) =>
      box(2.7, 0.09, 1.5, {
        ...ROOF,
        at: [0.35, 2.02, s * 0.45],
        turn: [s * 0.94, 0, 0],
      }),
    ),
    box(2.74, 0.1, 0.12, { ...ROOF, at: [0.35, 2.62, 0] }),
    // Contreforts et vitraux.
    ...[-0.4, 0.43, 1.26].flatMap((x) => [
      box(0.17, 1.1, 0.34, { ...SLATE, at: [x, 0.6, 0.88] }),
      box(0.19, 0.12, 0.4, {
        ...SLATE,
        cap: MOSS,
        at: [x, 1.18, 0.88],
        turn: [0.5, 0, 0],
      }),
    ]),
    ...window(0.03, 0.42, 0.8, 0.3, 0.75),
    ...window(0.83, 0.42, 0.8, 0.3, 0.75),
    // Le clocher et sa flèche.
    box(1.02, 3, 1.02, { ...SLATE, at: [tx, 1.5, tz] }),
    ...[0.95, 2.1, 3].map((y) =>
      box(1.12, 0.1, 1.12, { ...SLATE, at: [tx, y, tz] }),
    ),
    arch(0.56, 0.95, 0.1, { ...WOOD, at: [tx, 0.08, tz + 0.52] }),
    ...window(tx, 2.25, tz + 0.5, 0.3, 0.6),
    ...window(tx, 1.2, tz + 0.5, 0.24, 0.6),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        cone(0.12, 0.42, 4, {
          ...ROOF,
          flat: true,
          at: [tx + sx * 0.46, 3.25, tz + sz * 0.46],
          turn: [0, Math.PI / 4, 0],
        }),
      ),
    ),
    cone(0.66, 1.75, 8, { ...ROOF, flat: true, at: [tx, 3.92, tz] }),
    blob(0.06, 1, 0, { ...CANDLE, glow: 0.3, at: [tx, 4.82, tz] }, 2),
    // Le chevet s'est écroulé.
    rock(0.42, 3, { ...SLATE, cap: MOSS, at: [1.75, 0.18, 0.4] }),
    rock(0.3, 7, { ...SLATE, cap: MOSS, at: [2.05, 0.05, 0.85] }),
    rock(0.24, 12, { ...SLATE, cap: MOSS, at: [1.55, 0.05, 1.05] }),
    foliage(0.3, 2, 0.1, {
      ...IVY,
      at: [1.5, 1.1, 0.78],
      size: [0.8, 1.9, 0.4],
    }),
    foliage(0.24, 5, 0.1, {
      ...IVY,
      at: [tx - 0.4, 0.9, tz + 0.5],
      size: [0.7, 2, 0.4],
    }),
    ...candles(tx - 0.42, 1.0),
    ...candles(tx + 0.5, 1.02),
  ])
}

export const shadow = (): PropSet => ({
  tall: [
    bareTree(1),
    leafyTree('#43356b', '#a184cf', 3),
    cypress('#1f4149', '#5f9a90'),
    leafyTree('#5a3b72', '#c39ad6', 8),
    cypress('#1f4149', '#5f9a90'),
    lamp(),
  ],
  low: [
    facing(model(0.6, headstone(0.44))),
    facing(model(0.6, [...headstone(0.36), ...candles(0.3, 0.16)])),
    facing(model(0.9, celticCross())),
    facing(model(0.4, tomb())),
    boulder(8, '#46545a', '#93a3a4', MOSS),
    railing(),
    toadstools(),
  ],
  cover: [
    model(
      0.3,
      blades(6, 0.3, 0.13, 0.028, { color: '#35566a', top: '#86b0b0' }),
      true,
    ),
    pebbles('#46545a', '#a3b1b0'),
  ],
  shore: [reeds('#35596a', '#86b3b4', '#8a7a94')],
  afloat: [lilies('#2f6670', '#74b3a8', '#d9c4ff')],
  bridge: bridge({ ...SLATE, cap: MOSS }, true),
  landmark: chapel(),
  // Un caveau moussu, sa porte close et deux bougies.
  blocker: model(1.95, [
    box(1.2, 0.18, 1.1, { ...SLATE, cap: MOSS, at: [0, 0.2, 0] }),
    box(0.94, 0.95, 0.84, { ...SLATE, at: [0, 0.74, 0] }),
    gable(1.02, 0.52, 1.14, {
      ...SLATE,
      cap: MOSS,
      at: [0, 1.2, 0],
      turn: [0, Math.PI / 2, 0],
    }),
    arch(0.46, 0.74, 0.08, { ...IRON, at: [0, 0.28, 0.43] }),
    ...[-0.4, 0.4].map((x) =>
      drum(0.07, 0.08, 0.92, 12, { ...SLATE, at: [x, 0.74, 0.46] }),
    ),
    blob(0.09, 1, 0, { ...WISP, at: [0, 1.4, 0.56], size: [1, 1, 0.4] }, 3),
    ...candles(-0.42, 0.62).map((g) => g.translate(0, 0.28, 0)),
    foliage(0.2, 4, 0.1, {
      ...IVY,
      at: [0.44, 0.85, 0.34],
      size: [0.6, 1.9, 0.7],
    }),
  ]),
})
