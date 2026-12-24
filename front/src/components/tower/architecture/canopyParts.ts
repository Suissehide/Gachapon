// Les habitants de la Tour de Sève : ruches, nids, cabanes, esprits de bois.
// Chaque pièce se modèle à plat, z vers le vide, avant d'aller au tronc.
import type { BufferGeometry } from 'three'

import { plank } from '../../battle/grid/scenery/carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  foliage,
  isFine,
  limb,
  type Paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
  lantern,
  moss,
  mushroom,
} from '../../battle/grid/scenery/props/blockers/parts.ts'
import {
  AMBER,
  BLOSSOM,
  bigLeaf,
  GIANT,
  LEAF,
  PLANK,
  THATCH,
} from '../../battle/grid/scenery/props/canopy.ts'
import { petals, ring } from '../../battle/grid/scenery/props/shared.ts'

const FACING: readonly [number, number, number] = [Math.PI / 2, 0, 0]
const HOLLOW = { color: '#2a180f', top: '#3d2415' }
const HONEY = { color: '#f09a1a', top: '#ffe07a', glow: 0.4 }

/** Le bourrelet d'écorce qui cerne un creux du tronc. */
const lip = (w: number, h: number, y: number, seed: number) =>
  ring(isFine() ? 18 : 9, 1).map(([dx, dy], i) =>
    blob(
      0.12 + hash(i, seed) * 0.05,
      i + seed,
      0.14,
      { ...GIANT, at: [dx * w, y + dy * h, 0.04], size: [1, 1.15, 0.75] },
      3,
    ),
  )

/** Une abeille ronde, ses ailes levées. */
const bee = (x: number, y: number, z: number, yaw: number) =>
  [
    blob(0.075, 1, 0, { color: '#ffc02e', size: [1.35, 1, 1] }, 3),
    ...[-0.03, 0.035].map((d) =>
      drum(0.075, 0.075, 0.022, 14, {
        color: '#2a1c14',
        at: [d, 0, 0],
        turn: [0, 0, Math.PI / 2],
      }),
    ),
    ...[-1, 1].map((s) =>
      blob(
        0.06,
        1,
        0,
        {
          color: '#e8f4ff',
          top: '#ffffff',
          glow: 0.2,
          at: [-0.01, 0.09, s * 0.05],
          size: [0.7, 1.1, 0.25],
          turn: [s * 0.6, 0, 0.3],
        },
        2,
      ),
    ),
  ].map((g) => g.rotateY(yaw).translate(x, y, z))

/** Un creux plein de rayons de miel, et ses abeilles. */
export const honeycomb = (): BufferGeometry[] => {
  const cells: [number, number][] = []
  for (let row = -4; row <= 4; row++) {
    for (let col = -3; col <= 3; col++) {
      const [x, y] = [(col + (row % 2 ? 0.5 : 0)) * 0.2, row * 0.173]
      if ((x / 0.52) ** 2 + (y / 0.68) ** 2 < 0.86) {
        cells.push([x, y])
      }
    }
  }
  return [
    drum(0.6, 0.6, 0.06, 28, {
      ...HOLLOW,
      turn: FACING,
      at: [0, 0.78, 0.01],
      size: [1, 1.25, 1],
    }),
    ...cells.flatMap(([x, y], i) => [
      drum(0.112, 0.112, 0.12, 6, {
        color: '#c97a14',
        top: '#ffc24a',
        flat: true,
        turn: FACING,
        at: [x, 0.78 + y, 0.08],
      }),
      drum(0.078, 0.078, 0.02, 6, {
        ...(hash(i, 3) > 0.32 ? HONEY : { color: '#5a3010' }),
        flat: true,
        turn: FACING,
        at: [x, 0.78 + y, 0.145],
      }),
    ]),
    ...lip(0.62, 0.78, 0.78, 3),
    // Le miel déborde et file sur l'écorce.
    ...[-0.24, 0.02, 0.27].map((x, i) =>
      limb(
        [
          [x, 0.2, 0.17],
          [x + 0.02, 0.02, 0.22],
          [x, -0.14 - (i % 2) * 0.16, 0.16],
        ],
        0.06,
        0.035,
        HONEY,
      ),
    ),
    ...bee(-0.42, 1.2, 0.32, 0.4),
    ...bee(0.36, 0.62, 0.36, 2.4),
    ...bee(0.55, 1.4, 0.28, 0.9),
  ]
}

/** Une cabane en encorbellement, sa fenêtre et son échelle de corde. */
export const perch = (tint: Paint): BufferGeometry[] => [
  plank(1.3, 0.09, 0.8, 3, { ...PLANK, at: [0, 0.06, 0.32] }),
  ...[-0.48, 0.48].map((x) =>
    limb(
      [
        [x, 0.02, 0.6],
        [x, -0.2, 0.4],
        [x * 0.9, -0.48, 0],
      ],
      0.07,
      0.08,
      GIANT,
    ),
  ),
  ...[-0.4, -0.2, 0, 0.2, 0.4].map((x, i) =>
    plank(0.19, 0.86, 0.5, i, {
      ...PLANK,
      color: i % 2 ? PLANK.color : '#75502f',
      at: [x, 0.54, 0.22],
    }),
  ),
  box(0.46, 0.46, 0.04, { ...tint, at: [0, 0.6, 0.48] }),
  box(0.36, 0.36, 0.05, {
    color: '#ffb84a',
    top: '#fff0b8',
    glow: 0.7,
    at: [0, 0.6, 0.49],
  }),
  ...[0, Math.PI / 2].map((a) =>
    box(0.4, 0.035, 0.05, { ...tint, at: [0, 0.6, 0.5], turn: [0, 0, a] }),
  ),
  // Un toit à deux pans, ses bardeaux, des feuilles dessus.
  ...[-1, 1].flatMap((s) =>
    [0, 1, 2].map((i) =>
      plank(0.34, 0.06, 0.92, i + (s + 1) * 3, {
        ...(i % 2 ? THATCH : { ...tint, skin: 'wood' as const }),
        at: [s * (0.58 - i * 0.22), 1.02 + i * 0.17, 0.26],
        turn: [0, 0, -s * 0.64],
      }),
    ),
  ),
  plank(0.12, 0.09, 0.98, 8, { ...GIANT, at: [0, 1.44, 0.26] }),
  ...bigLeaf(0.5, 0.17, LEAF, 0.5).map((g) =>
    g.rotateX(0.4).rotateY(-0.8).translate(-0.2, 1.4, 0.4),
  ),
  // L'échelle qui pend, la rambarde de rondins.
  ...[0.36, 0.56].map((x) =>
    limb(
      [
        [x, 0.05, 0.74],
        [x, -0.3, 0.76],
        [x, -0.66, 0.72],
      ],
      0.016,
      0.016,
      THATCH,
    ),
  ),
  ...[-0.12, -0.32, -0.52].map((y) =>
    drum(0.022, 0.022, 0.25, 8, {
      ...PLANK,
      at: [0.46, y, 0.75],
      turn: [0, 0, Math.PI / 2],
    }),
  ),
  ...[-0.6, -0.3, 0].map((x) =>
    drum(0.03, 0.03, 0.26, 8, { ...GIANT, at: [x, 0.23, 0.68] }),
  ),
  limb(
    [
      [-0.62, 0.36, 0.68],
      [-0.3, 0.35, 0.7],
      [0.02, 0.36, 0.68],
    ],
    0.03,
    0.03,
    GIANT,
  ),
  ...lantern([-0.52, 0.94, 0.62], 0.1),
]

/** Un grand nid tressé, trois œufs, et l'oiseau qui les couve. */
export const nest = (): BufferGeometry[] => [
  ...[-0.4, 0.1, 0.45].map((x, i) =>
    limb(
      [
        [x, 0.2, -0.1],
        [x * 1.2, 0.02, 0.3],
        [x * 1.5, 0.16, 0.72],
      ],
      0.09,
      0.05,
      {
        ...GIANT,
        color: i % 2 ? GIANT.color : '#6f4a2c',
      },
    ),
  ),
  drum(0.66, 0.42, 0.3, 26, {
    color: '#6b4a24',
    top: '#b98a48',
    at: [0, 0.24, 0.4],
    size: [1, 1, 0.8],
  }),
  ...Array.from({ length: isFine() ? 46 : 16 }, (_, i) => {
    const a = i * 2.4
    const r = 0.6 + hash(i, 1) * 0.09
    const y = 0.16 + hash(i, 2) * 0.28
    const long = 0.3 + hash(i, 3) * 0.2
    return limb(
      [
        [Math.sin(a - long) * r, y, 0.4 + Math.cos(a - long) * r * 0.8],
        [
          Math.sin(a) * (r + 0.05),
          y + 0.05,
          0.4 + Math.cos(a) * (r + 0.05) * 0.8,
        ],
        [
          Math.sin(a + long) * (r + 0.07),
          y + (hash(i, 4) - 0.3) * 0.2,
          0.4 + Math.cos(a + long) * (r + 0.07) * 0.8,
        ],
      ],
      0.024,
      0.012,
      i % 3 ? THATCH : { ...GIANT, color: '#7a5230' },
    )
  }),
  drum(0.52, 0.5, 0.05, 24, {
    color: '#4a2f1a',
    at: [0, 0.38, 0.4],
    size: [1, 1, 0.8],
  }),
  ...(
    [
      [0.26, 0.5, '#8fd8dc'],
      [0.4, 0.3, '#a8e4e0'],
      [0.12, 0.66, '#7cc8d4'],
    ] as const
  ).map(([x, z, tint], i) =>
    blob(
      0.12,
      1,
      0,
      {
        color: tint,
        top: '#f2fffc',
        at: [x, 0.48, z],
        size: [1, 1.3, 1],
        turn: [0.2, 0, (i - 1) * 0.3],
      },
      4,
    ),
  ),
  // La mère : un corps rond, une huppe, un bec d'or.
  ...[
    blob(
      0.25,
      1,
      0,
      {
        color: '#2f9ab0',
        top: '#8fe4e0',
        at: [0, 0.6, 0],
        size: [1, 0.9, 1.2],
      },
      4,
    ),
    blob(
      0.2,
      1,
      0,
      {
        color: '#ffd76a',
        top: '#fff0b8',
        at: [0, 0.55, 0.13],
        size: [0.95, 0.9, 0.9],
      },
      4,
    ),
    blob(
      0.17,
      1,
      0,
      { color: '#2f9ab0', top: '#8fe4e0', at: [0, 0.88, 0.14] },
      4,
    ),
    cone(0.05, 0.14, 10, {
      color: '#f08a24',
      at: [0, 0.86, 0.34],
      turn: [1.7, 0, 0],
    }),
    ...[-1, 1].flatMap((s) => [
      blob(0.04, 1, 0, { color: '#ffffff', at: [s * 0.09, 0.92, 0.27] }, 2),
      blob(0.024, 1, 0, { color: '#1a1210', at: [s * 0.095, 0.925, 0.3] }, 2),
      blob(
        0.17,
        1,
        0,
        {
          color: '#1f7a94',
          top: '#4ab8d0',
          at: [s * 0.22, 0.62, -0.02],
          size: [0.35, 0.75, 1.3],
        },
        3,
      ),
    ]),
    ...[-0.25, 0, 0.25].map((lean) =>
      blade([0, 1.02, 0.1], [lean * 0.7, 1.26, -0.02], 0.08, {
        color: '#ff8a5a',
        top: '#ffd76a',
      }),
    ),
  ].map((g) => g.rotateY(0.25).translate(-0.18, 0, 0.36)),
]

/** Le bois clair des visages, qui se détache de l'écorce. */
const GNARL = {
  color: '#8a5f38',
  top: '#d9a86c',
  glow: 0.12,
  skin: 'wood' as const,
}

/** Le visage d'un esprit du bois, sa barbe de mousse, ses yeux d'ambre. */
export const spirit = (seed: number): BufferGeometry[] => [
  blob(
    0.62,
    seed,
    0.06,
    { ...GNARL, at: [0, 0.82, -0.06], size: [1, 1.2, 0.5] },
    5,
  ),
  // Les arcades, le nez, les pommettes.
  ...[-1, 1].flatMap((s) => [
    limb(
      [
        [s * 0.06, 0.98, 0.3],
        [s * 0.26, 1.12, 0.28],
        [s * 0.5, 1.02, 0.12],
      ],
      0.09,
      0.06,
      GNARL,
    ),
    blob(
      0.115,
      1,
      0,
      { ...HOLLOW, at: [s * 0.25, 0.92, 0.19], size: [1.2, 0.85, 0.6] },
      3,
    ),
    blob(
      0.07,
      1,
      0,
      {
        ...AMBER,
        glow: 0.95,
        at: [s * 0.25, 0.92, 0.25],
        size: [1.1, 0.8, 0.5],
      },
      3,
    ),
    blob(
      0.15,
      seed + s,
      0.1,
      { ...GNARL, at: [s * 0.36, 0.68, 0.17], size: [1.1, 0.7, 0.7] },
      3,
    ),
    // Des bois qui bourgeonnent.
    limb(
      [
        [s * 0.3, 1.3, 0.02],
        [s * 0.5, 1.5, 0.12],
        [s * 0.48, 1.72, 0.2],
      ],
      0.075,
      0.03,
      GNARL,
    ),
    limb(
      [
        [s * 0.48, 1.48, 0.1],
        [s * 0.66, 1.56, 0.16],
        [s * 0.74, 1.68, 0.2],
      ],
      0.045,
      0.02,
      GNARL,
    ),
    foliage(0.15, seed + s + 3, 0.1, { ...LEAF, at: [s * 0.76, 1.72, 0.2] }),
    foliage(0.17, seed + s + 5, 0.1, { ...LEAF, at: [s * 0.48, 1.78, 0.2] }),
  ]),
  limb(
    [
      [0, 1.02, 0.27],
      [0, 0.8, 0.4],
      [0, 0.66, 0.36],
    ],
    0.08,
    0.13,
    GNARL,
  ),
  // Un sourire creux.
  limb(
    [
      [-0.22, 0.52, 0.25],
      [0, 0.44, 0.3],
      [0.22, 0.52, 0.25],
    ],
    0.05,
    0.05,
    HOLLOW,
  ),
  // La barbe de mousse et de lichen.
  ...Array.from({ length: isFine() ? 26 : 10 }, (_, i) => {
    const n = isFine() ? 26 : 10
    const x = (i / (n - 1) - 0.5) * 0.9
    const down = 0.5 - Math.abs(x) * 0.6 + hash(i, seed) * 0.16
    return blade(
      [x, 0.4 + Math.abs(x) * 0.42, 0.26 - Math.abs(x) * 0.2],
      [x * 0.75, 0.34 - down, 0.3 - Math.abs(x) * 0.2],
      0.13,
      { color: '#5f9a3c', top: '#c4e27a', tone: 0.8 + hash(i, seed, 2) * 0.4 },
    )
  }),
  ...moss([0, 1.42, 0.02], 0.26, seed),
  ...petals([0.2, 1.5, 0.16], 0.12, '#ffc2d8', '#ffb03a'),
  ...petals([-0.05, 1.55, 0.2], 0.09, '#fff0a4', '#e8820e'),
]

/** Une balançoire de liane sous une treille d'orchidées. */
export const swing = (seed: number): BufferGeometry[] => [
  limb(
    [
      [-0.62, 1.42, -0.05],
      [-0.2, 1.62, 0.34],
      [0.3, 1.58, 0.36],
      [0.68, 1.36, -0.05],
    ],
    0.09,
    0.07,
    GIANT,
  ),
  ...[-0.26, 0.26].map((x) =>
    limb(
      [
        [x, 1.58, 0.36],
        [x * 1.05, 0.9, 0.4],
        [x, 0.24, 0.4],
      ],
      0.022,
      0.022,
      {
        color: '#6f7a34',
        top: '#b9c46a',
      },
    ),
  ),
  plank(0.72, 0.07, 0.26, seed, { ...PLANK, at: [0, 0.22, 0.4] }),
  // Une peluche de mousse oubliée là, et son pot de fleurs.
  blob(
    0.13,
    2,
    0.05,
    { color: '#e8a05a', top: '#ffd8a0', at: [-0.08, 0.38, 0.4] },
    3,
  ),
  blob(
    0.1,
    2,
    0.04,
    { color: '#e8a05a', top: '#ffd8a0', at: [-0.08, 0.56, 0.42] },
    3,
  ),
  ...[-1, 1].flatMap((s) => [
    blob(
      0.036,
      1,
      0,
      { color: '#d98a48', at: [-0.08 + s * 0.075, 0.64, 0.42] },
      2,
    ),
    blob(
      0.016,
      1,
      0,
      { color: '#1a1210', at: [-0.08 + s * 0.035, 0.57, 0.515] },
      1,
    ),
    blob(
      0.045,
      1,
      0,
      { color: '#d98a48', at: [-0.08 + s * 0.09, 0.3, 0.51] },
      2,
    ),
  ]),
  // Les grappes qui retombent de la branche.
  ...[-0.5, -0.38, 0.05, 0.42, 0.56].flatMap((x, i) => {
    const long = 0.32 + hash(i, seed) * 0.3
    return [0, 1, 2, 3, 4].map((j) =>
      blob(
        0.075 - j * 0.009,
        j,
        0.12,
        {
          ...(i % 2 ? BLOSSOM : { color: '#8a6ad8', top: '#d8c6ff' }),
          at: [
            x + (j % 2) * 0.03,
            1.42 - (j / 4) * long,
            0.24 + (i % 2) * 0.05,
          ],
        },
        2,
      ),
    )
  }),
  foliage(0.24, seed + 2, 0.12, {
    ...LEAF,
    at: [-0.52, 1.56, 0.1],
    size: [1.3, 0.7, 1],
  }),
  foliage(0.2, seed + 4, 0.12, {
    ...LEAF,
    at: [0.5, 1.56, 0.12],
    size: [1.3, 0.7, 1],
  }),
]

/** Un rond de champignons lumineux qui grimpe en escalier. */
export const glowcaps = (seed: number): BufferGeometry[] =>
  Array.from({ length: isFine() ? 9 : 5 }, (_, i) => {
    const x = Math.sin(i * 2.2 + seed) * 0.42
    const y = 0.05 + (i / 9) * 1.45
    const r = 0.1 + hash(i, seed) * 0.13
    return [
      limb(
        [
          [x, y - 0.12, 0],
          [x, y - 0.06, 0.14],
          [x, y + 0.08, 0.2 + r * 0.4],
        ],
        0.05,
        0.035,
        {
          color: '#d8c8a8',
          top: '#fff6e0',
        },
      ),
      cone(r * 1.25, r * 1.1, 18, {
        color: i % 2 ? '#2fb8a8' : '#8a6ad8',
        top: i % 2 ? '#b6fff0' : '#e2d4ff',
        glow: 0.45,
        at: [x, y + 0.13, 0.2 + r * 0.4],
      }),
    ]
  })
    .flat()
    .concat(
      mushroom([0.5, 0.1, 0.12], 0.1, { color: '#d8682f', top: '#ffb870' }),
    )
