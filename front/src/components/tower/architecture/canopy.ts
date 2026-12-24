// La Tour de Sève : un seul arbre, plus haut que les nuages, habité du pied à
// la cime. L'ambre y coule d'un étage à l'autre.
import type { BufferGeometry } from 'three'

import { barkAt, bole, plank } from '../../battle/grid/scenery/carving.ts'
import { type Actor, circling } from '../../battle/grid/scenery/life.ts'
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
  fern,
  lantern,
  moss,
  mushroom,
  vine,
} from '../../battle/grid/scenery/props/blockers/parts.ts'
import {
  AMBER,
  BLOSSOM,
  bigLeaf,
  drop,
  GIANT,
  LEAF,
  PLANK,
  sapRun,
  THATCH,
  treehouse,
} from '../../battle/grid/scenery/props/canopy.ts'
import { petals, ring, TAU } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import {
  glowcaps,
  honeycomb,
  nest,
  perch,
  spirit,
  swing,
} from './canopyParts.ts'
import {
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
  rightOf,
  SPAN,
} from './kit.ts'

const BARK = barkAt(26, 3, 0.6)
const FUNGUS = { color: '#d8682f', top: '#ffb870' }
const GLOW = { color: '#ffb84a', top: '#fff0b8', glow: 0.7 }

/** Le tronc : l'écorce se suit d'un tronçon au suivant. */
const trunk = (k: number, flare: number) =>
  bole(
    [
      [0, 0, 0],
      [0, SPAN / 2, 0],
      [0, SPAN, 0],
    ],
    {
      sides: isFine() ? 150 : 40,
      rings: isFine() ? 40 : 8,
      radius: (t, a) =>
        RADIUS -
        0.14 +
        BARK((k + t) * 1.15, a) * 0.17 +
        flare * (1 - t) ** 5 * (0.5 + 0.5 * Math.cos(a * 5 + 0.8)),
      shade: (t, a) => 0.62 + BARK((k + t) * 1.15, a) * 0.5,
    },
    // Une teinte égale : un dégradé par tronçon ferait des anneaux.
    { color: '#a5764c', glow: 0.1 },
  )

/** Une porte ronde et son auvent de chaume. */
const roundDoor = (lit: Paint) => [
  // Le cadre de bois noueux, le seuil, la sonnette et la lanterne.
  ...ring(isFine() ? 13 : 7, 0.55).map(([x, y], i) =>
    blob(
      0.1 + (i % 3) * 0.018,
      i,
      0.12,
      { ...GIANT, at: [x, 0.62 + y, 0.12], size: [1, 1, 0.7] },
      3,
    ),
  ),
  plank(0.95, 0.09, 0.34, 4, { ...PLANK, at: [0, 0, 0.2] }),
  ...[-0.36, 0.36].map((x) =>
    limb(
      [
        [x, -0.04, 0.3],
        [x, -0.16, 0.18],
        [x, -0.28, 0],
      ],
      0.045,
      0.035,
      GIANT,
    ),
  ),
  ...lantern([0.62, 1.08, 0.36], 0.12),
  ...mushroom([-0.36, 0.04, 0.3], 0.075, FUNGUS),
  ...mushroom([-0.24, 0.04, 0.33], 0.05, FUNGUS),
  // Le chaume : une frange de brins au bord de l'auvent.
  ...ring(isFine() ? 52 : 14, 1, 0.1).flatMap(([x, z], i) =>
    z < -0.35
      ? []
      : [
          blade(
            [x * 0.78, 1.17, 0.12 + z * 0.62],
            [x * 0.88, 0.99 - (i % 3) * 0.035, 0.12 + z * 0.71],
            0.13,
            { ...THATCH, skin: undefined, tone: 0.86 + (i % 4) * 0.09 },
          ),
        ],
  ),
  ...bigLeaf(0.42, 0.15, LEAF, 0.5).map((g) =>
    g.rotateX(0.5).rotateY(0.6).translate(0.1, 1.42, 0.2),
  ),
  drum(0.56, 0.56, 0.16, 32, {
    ...PLANK,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0.62, 0.04],
  }),
  drum(0.44, 0.44, 0.2, 32, {
    ...lit,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0.62, 0.05],
  }),
  ...[0, Math.PI / 2].map((a) =>
    plank(0.9, 0.06, 0.06, 3, {
      ...GIANT,
      turn: [0, 0, a],
      at: [0, 0.62, 0.17],
    }),
  ),
  cone(0.82, 0.42, 20, {
    ...THATCH,
    at: [0, 1.34, 0.12],
    size: [1, 1, 0.8],
  }),
  drum(0.83, 0.8, 0.06, 20, {
    color: '#8f6a28',
    at: [0, 1.13, 0.12],
    size: [1, 1, 0.8],
  }),
  ...petals([-0.62, 0.95, 0.2], 0.13, '#ffd0e2', '#ffd76a'),
  ...petals([0.6, 0.35, 0.2], 0.11, '#fff0a4', '#e8820e'),
]

const SEASONS: readonly (readonly [Paint, Paint])[] = [
  [
    { ...LEAF, glow: 0.12 },
    { color: '#3f8a35', top: LEAF.top, glow: 0.12 },
  ],
  [
    { color: '#8fae2c', top: '#f2f08a', glow: 0.2 },
    { color: '#5f9a30', top: '#d8ee74', glow: 0.2 },
  ],
  [
    { color: '#e0709c', top: '#ffd4e4', glow: 0.2 },
    { color: '#c8548a', top: '#ffb8d2', glow: 0.2 },
  ],
]

/** Une branche latérale, son houppier, une lanterne. */
const bough = (side: 1 | -1, k: number, y: number, tier = k) => {
  // Le vert du pied vire au printemps, puis aux fleurs, à mesure qu'on monte.
  const [leaf, deep] =
    SEASONS[Math.min(SEASONS.length - 1, Math.floor(tier / 3))]
  const r = 0.72 + hash(k, side + 2) * 0.3
  const at = (x: number, up: number, z: number) =>
    [side * x, y + up, z] as const
  return [
    limb(
      [at(2.2, -0.5, 0.3), at(3.1, 0, 0.1), at(4, 0.42, -0.1)],
      0.3,
      0.1,
      GIANT,
    ),
    foliage(r, k * 3 + side + 2, 0.11, {
      ...(k % 2 ? leaf : deep),
      at: at(4.2, 0.72, -0.15),
      size: [1.2, 0.72, 1.1],
    }),
    foliage(r * 0.66, k * 3 + side + 7, 0.11, {
      ...leaf,
      at: at(3.45, 0.58, 0.2),
      size: [1.15, 0.7, 1.1],
    }),
    ...lantern(at(3.9, 0.3, 0.3) as [number, number, number], 0.55),
  ]
}

const shelves = (a: number, y: number, seed: number) =>
  [0, 1, 2].flatMap((i) =>
    [
      blob(
        0.42 - i * 0.07,
        seed + i,
        0,
        { ...FUNGUS, at: [0, 0, 0], size: [1.15, 0.26, 1] },
        4,
      ),
      // Le dessous pâle et les points clairs du chapeau.
      blob(
        0.37 - i * 0.07,
        seed + i,
        0,
        {
          color: '#e8c9a0',
          top: '#fff0d8',
          at: [0, -0.05, 0.03],
          size: [1.12, 0.2, 1],
        },
        3,
      ),
      ...[-0.2, 0.02, 0.22].map((x, j) =>
        blob(
          0.045 - (j % 2) * 0.014,
          1,
          0,
          {
            color: '#fff3dc',
            at: [x, 0.085, 0.24 - Math.abs(x) * 0.4],
            size: [1, 0.5, 1],
          },
          1,
        ),
      ),
    ].map((g) =>
      g.translate(0, y + i * 0.34, RADIUS + 0.02).rotateY(a + (i % 2) * 0.16),
    ),
  )

/** Le seau de sève, pendu sous la coulée à son bec de bois. */
const sapPail = () => [
  limb(
    [
      [0, 0.42, -0.05],
      [0, 0.4, 0.12],
      [0, 0.34, 0.24],
    ],
    0.05,
    0.035,
    PLANK,
  ),
  drum(0.17, 0.13, 0.26, 18, { ...PLANK, at: [0, 0.02, 0.24] }),
  ...[-0.05, 0.09].map((y) =>
    drum(0.172, 0.16, 0.035, 18, { ...THATCH, at: [0, y, 0.24] }),
  ),
  blob(0.15, 1, 0, { ...AMBER, at: [0, 0.14, 0.24], size: [1, 0.3, 1] }, 3),
  limb(
    [
      [-0.17, 0.12, 0.24],
      [-0.09, 0.32, 0.24],
      [0.09, 0.32, 0.24],
      [0.17, 0.12, 0.24],
    ],
    0.014,
    0.014,
    GIANT,
  ),
  limb(
    [
      [0.1, 0.13, 0.38],
      [0.11, 0.02, 0.41],
      [0.1, -0.09, 0.39],
    ],
    0.03,
    0.02,
    AMBER,
  ),
]

/** Un trou dans l'écorce, et le hibou qui en sort la tête. */
const owlHole = () => [
  ...ring(11, 0.3).map(([x, y], i) =>
    blob(
      0.09,
      i,
      0.15,
      { ...GIANT, at: [x, y * 1.2, 0.05], size: [1, 1, 0.6] },
      3,
    ),
  ),
  drum(0.29, 0.29, 0.06, 24, {
    color: '#23150e',
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0, 0.03],
    size: [1, 1.2, 1],
  }),
  blob(
    0.2,
    2,
    0.03,
    {
      color: '#7a5638',
      top: '#d9b184',
      at: [0, -0.09, 0.08],
      size: [1, 1.05, 0.8],
    },
    4,
  ),
  ...[-1, 1].flatMap((s) => [
    blob(
      0.085,
      1,
      0,
      { color: '#f0dcb4', at: [s * 0.08, -0.04, 0.2], size: [1, 1, 0.4] },
      3,
    ),
    blob(
      0.058,
      1,
      0,
      {
        color: '#ffb82e',
        glow: 0.5,
        at: [s * 0.08, -0.04, 0.225],
        size: [1, 1, 0.4],
      },
      2,
    ),
    blob(0.028, 1, 0, { color: '#1a1210', at: [s * 0.08, -0.04, 0.25] }, 2),
    cone(0.05, 0.13, 8, {
      color: '#7a5638',
      at: [s * 0.13, 0.12, 0.09],
      turn: [0, 0, -s * 0.3],
    }),
  ]),
  cone(0.03, 0.08, 8, {
    color: '#e88a2a',
    at: [0, -0.1, 0.25],
    turn: [2.8, 0, 0],
  }),
]

const petalFall = (top: number): Actor => ({
  id: 'petal',
  count: 34,
  parts: [
    {
      geometry: blob(0.075, 1, 0, { ...BLOSSOM, size: [1, 0.12, 0.65] }, 1),
    },
  ],
  pose: (i, t, out) => {
    const lap = top + 7
    const y = lap - ((hash(i, 1) * lap + t * (0.5 + hash(i, 2) * 0.35)) % lap)
    const a = hash(i, 3) * TAU + t * 0.12
    const r = 3.2 + hash(i, 4) * 4.6
    out.x = Math.sin(a) * r + Math.sin(t + i) * 0.3
    out.z = Math.cos(a) * r * 0.6
    out.y = y
    out.yaw = t + i
    out.pitch = Math.sin(t * 1.7 + i) * 0.9
    out.roll = Math.sin(t * 1.3 + i * 2) * 0.9
  },
})

/** La coulée de sève : son seau, ses champignons en étagère. */
const sapWorks = (k: number) => [
  ...sapRun(
    RIGHT_BAY.angle - 0.1,
    RIGHT_BAY.y + 1.75,
    RIGHT_BAY.y + 0.35,
    () => RADIUS + 0.03,
    0.11,
  ),
  ...sapRun(
    RIGHT_BAY.angle + 0.18,
    RIGHT_BAY.y + 1.5,
    RIGHT_BAY.y + 0.75,
    () => RADIUS + 0.03,
    0.075,
  ),
  ...mount(sapPail(), RIGHT_BAY.angle - 0.1, RIGHT_BAY.y - 0.12),
  ...shelves(RIGHT_BAY.angle + 0.42, RIGHT_BAY.y + 0.35, k),
]

const SHUTTER: readonly Paint[] = [
  { color: '#2f8f94', top: '#8fdcd4' },
  { color: '#c8503a', top: '#ff9a78' },
  { color: '#8a62c8', top: '#cdb4ff' },
]
const LEFT_PIECES = [
  () => roundDoor(GLOW),
  () => honeycomb(),
  (k: number) => perch(SHUTTER[k % 3]),
  () => nest(),
] as const
const atRight = (parts: BufferGeometry[]) =>
  mount(parts, RIGHT_BAY.angle, RIGHT_BAY.y)
const RIGHT_PIECES = [
  sapWorks,
  (k: number) => atRight(spirit(k)),
  (k: number) => atRight(swing(k)),
  (k: number) => atRight(glowcaps(k)),
] as const

/** Ce qui ceint le tronc : des racines tressées, des fanions, du lierre. */
const belt = (k: number): BufferGeometry[] => {
  const around = (y: number, phase: number, n = 13) =>
    Array.from({ length: n }, (_, i) => {
      const a = -1.5 + (i / (n - 1)) * 3
      const r = RADIUS + 0.07
      return [
        Math.sin(a) * r,
        y + Math.sin(a * 3 + phase) * 0.16,
        Math.cos(a) * r,
      ] as const
    })
  switch (k % 3) {
    case 1:
      return [
        limb(around(1.98, 0), 0.1, 0.07, GIANT),
        limb(around(2, Math.PI), 0.075, 0.09, GIANT),
        ...around(1.98, 0, 9).flatMap(([x, y, z], i) =>
          petals(
            [x * 1.04, y + 0.06, z * 1.04],
            0.13,
            i % 2 ? '#ffd0e2' : '#fff0a4',
            '#ffb03a',
          ),
        ),
      ]
    case 2:
      return [
        limb(around(2.02, 1), 0.024, 0.024, THATCH),
        ...around(2.02, 1, 17).map(([x, y, z], i) =>
          blade([x, y, z], [x * 1.05, y - 0.34, z * 1.05], 0.24, {
            ...SHUTTER[i % 3],
            tone: 1.05,
          }),
        ),
      ]
    default:
      return around(1.96, 2, isFine() ? 26 : 10).map(([x, y, z], i) =>
        blade(
          [x, y, z],
          [x * 1.07 + 0.06, y - 0.16 - (i % 3) * 0.08, z * 1.07],
          0.2,
          { ...LEAF, tone: 0.85 + (i % 4) * 0.1 },
        ),
      )
  }
}

export const canopyTower: Architecture = {
  storey: (k) => [
    trunk(k, 0),
    ...mount(LEFT_PIECES[k % 4](k), LEFT_BAY.angle, LEFT_BAY.y),
    ...(k > 0 ? RIGHT_PIECES[rightOf(k)](k) : []),
    ...(k > 0 && rightOf(k) % 3 === 0
      ? mount(owlHole(), 0.05, 1.42, RADIUS + 0.02)
      : []),
    ...bough(k % 2 ? 1 : -1, k, 2.4),
    ...bough(k % 2 ? -1 : 1, k + 20, 0.9, k),
    ...belt(k),
    ...vine(
      Array.from({ length: 5 }, (_, i) => {
        const y = (i / 4) * SPAN
        const a = -1.05 + Math.sin(y * 1.7 + k) * 0.09
        const r = RADIUS + 0.1
        return [Math.sin(a) * r, y, Math.cos(a) * r] as const
      }),
      0.17,
      LEAF,
    ),
    ...mount(moss([0, 0, 0], 0.32, k + 2), 0.9 - (k % 3) * 0.2, 2.9),
  ],
  porch: () => [
    trunk(0, 1.25),
    ...ring(9, RADIUS + 0.95, 0.4).flatMap(([x, z], i) =>
      moss([x, 0, z], 0.32 + hash(i, 2) * 0.16, i + 3),
    ),
    ...mount(
      roundDoor({ color: '#6f4a2c', top: '#a97548' }),
      0.42,
      0.06,
      RADIUS + 0.12,
    ),
    ...mushroom([-2.5, 0, 2.6], 0.42, FUNGUS),
    ...mushroom([-2, 0, 2.95], 0.26, FUNGUS),
    drop(0.4, [2.7, 0.28, 2.2]),
    drop(0.24, [3.2, 0.16, 1.9]),
    ...fern([-3.2, 0, 1.4], 0.9, LEAF),
  ],
  crown: () => [
    // La fourche : cinq maîtresses branches portent la cime.
    ...ring(5, 1, 0.3).map(([x, z]) =>
      limb(
        [
          [x * 1.2, -0.7, z * 1.2],
          [x * 2.1, 0.7, z * 2.1],
          [x * 2.9, 1.7, z * 2.9],
        ],
        0.95,
        0.3,
        GIANT,
      ),
    ),
    blob(2.2, 3, 0.06, { ...GIANT, at: [0, -0.1, 0], size: [1, 0.55, 1] }, 5),
    ...(
      [
        [-2.7, 1.9, 0.4, 1.5],
        [2.8, 2, 0.2, 1.55],
        [0.1, 2.1, -2.3, 1.6],
        [-1.4, 3.1, -0.4, 1.6],
        [1.5, 3.3, -0.5, 1.55],
        [0.1, 4.1, -0.3, 1.5],
        [-0.2, 2.2, 1.5, 0.95],
      ] as const
    ).map(([x, y, z, r], i) =>
      foliage(r, i + 4, 0.1, {
        // La cime fleurit par endroits, comme les branches du dessous.
        ...SEASONS[i % 3 === 1 ? 2 : 0][i % 2],
        at: [x, y, z],
        size: [1.08, 0.76, 1.08],
      }),
    ),
    ...Array.from({ length: isFine() ? 26 : 10 }, (_, i) => {
      const a = (hash(i, 1) - 0.5) * 2.6
      const up = hash(i, 2)
      return petals(
        [
          Math.sin(a) * (3.6 - up * 1.8),
          1.9 + up * 3,
          Math.cos(a) * (2.2 - up * 1),
        ],
        0.26,
        i % 3 ? '#ffc2d8' : '#fff0a4',
        '#ffb03a',
      )
    }).flat(),
    ...treehouse(1.35).map((g) => g.translate(0.55, 4.9, 0.35)),
    ...lantern([-1.9, 1.35, 1.7], 0.8),
    ...lantern([2.1, 1.4, 1.6], 1),
  ],
  tread: (i) => [
    plank(0.4, 0.12, 0.8, i, {
      ...PLANK,
      color: i % 3 ? PLANK.color : '#6f4a2c',
    }),
    // Les liens de liane qui tiennent la planche.
    ...[-0.3, 0.3].map((z) =>
      box(0.43, 0.15, 0.035, {
        color: '#6f7a34',
        top: '#b9c46a',
        at: [0, 0, z],
      }),
    ),
    ...(i % 4 === 1 ? moss([0.05, 0.05, 0.3], 0.1, i) : []),
  ],
  rail: { post: GIANT, hand: THATCH },
  ledge: () => [
    // Un champignon-console, bombé, au bord pâle.
    blob(
      1.2,
      3,
      0.02,
      { ...FUNGUS, at: [0, -0.36, -0.1], size: [1, 0.24, 1.02] },
      5,
    ),
    blob(
      0.95,
      5,
      0.02,
      {
        color: '#e8c9a0',
        top: '#fff0d8',
        at: [0, -0.55, -0.35],
        size: [1, 0.35, 1],
      },
      4,
    ),
    // Les points du chapeau, et ses petits qui poussent au bord.
    ...ring(isFine() ? 11 : 6, 1.08, 0.2).flatMap(([x, z], i) =>
      z < -0.4
        ? []
        : [
            blob(
              0.07 - (i % 3) * 0.016,
              1,
              0,
              { color: '#fff3dc', at: [x, -0.22, z - 0.08], size: [1, 0.5, 1] },
              2,
            ),
          ],
    ),
    ...mushroom([-0.35, -0.2, 1.02], 0.09, FUNGUS),
    ...mushroom([-0.2, -0.22, 1.08], 0.06, FUNGUS),
    ...[-0.5, 0.15, 0.6].map((x, i) =>
      limb(
        [
          [x, -0.5, 0.45],
          [x + 0.05, -0.75, 0.5],
          [x - 0.02, -1 - (i % 2) * 0.2, 0.46],
        ],
        0.024,
        0.008,
        { color: '#6f7a34', top: '#b9c46a' },
      ),
    ),
    ...moss([-0.75, -0.12, 0.62], 0.2, 4),
    ...moss([0.82, -0.14, 0.45], 0.16, 7),
    ...bigLeaf(0.7, 0.2, LEAF, 0.6).map((g) =>
      g.rotateX(0.9).rotateY(-0.7).translate(-0.5, -0.2, 0.85),
    ),
  ],
  lamp: (lit) => [
    limb(
      [
        [0, -0.05, 0],
        [-0.03, 0.4, 0],
        [0.03, 0.78, 0],
        [0.17, 0.92, 0.02],
      ],
      0.045,
      0.024,
      GIANT,
    ),
    blob(
      0.12,
      1,
      0,
      {
        ...(lit
          ? { ...AMBER, glow: 0.95 }
          : { color: '#7a6a4a', top: '#b5a582' }),
        at: [0.18, 0.75, 0.02],
        size: [1, 1.25, 1],
      },
      3,
    ),
    ...bigLeaf(0.24, 0.09, LEAF, 0.4)
      .slice(0, 1)
      .map((g) => g.rotateX(0.9).translate(0.18, 0.9, 0.02)),
    // Le calice qui enserre la lueur, une vrille autour de la tige.
    ...ring(5, 1).map(([x, z]) =>
      blade(
        [0.18 + x * 0.03, 0.91, 0.02 + z * 0.03],
        [0.18 + x * 0.14, 0.76, 0.02 + z * 0.14],
        0.09,
        LEAF,
      ),
    ),
    limb(
      Array.from(
        { length: 7 },
        (_, i) =>
          [
            Math.sin(i * 1.5) * 0.055,
            i * 0.12,
            Math.cos(i * 1.5) * 0.055,
          ] as const,
      ),
      0.012,
      0.008,
      { color: '#6f9a3a', top: '#b9d765' },
    ),
    ...moss([0, -0.06, 0], 0.11, 3),
  ],
  life: (top) => [
    petalFall(top),
    motes(top, { color: '#ffb84a', top: '#fff0a8', glow: 1 }, 0.045),
    ...[0.2, 0.5, 0.8].map((k, i) =>
      circling(
        `parrot-${i}`,
        i % 2
          ? {
              body: { color: '#1f8fa8', top: '#5fd6dc' },
              wing: { color: '#17708f', top: '#4ab8d0' },
              beak: '#3a3a42',
              tip: '#ffd24a',
              belly: '#ffd24a',
              span: 0.52,
            }
          : {
              body: { color: '#c8362a', top: '#ff7a4a' },
              wing: { color: '#a82a24', top: '#e8553a' },
              beak: '#f4e4c0',
              tip: '#2f7ad0',
              belly: '#ffb04a',
              span: 0.52,
            },
        {
          count: 3,
          radius: 5.4,
          height: top * k,
          speed: 0.42,
          beat: 3,
          size: 1.25,
        },
      ),
    ),
  ],
  spire: (h, seed) => {
    const r = 0.62 + hash(seed, 1) * 0.3
    return [
      limb(
        [
          [0, 0, 0],
          [0.25, h * 0.4, 0],
          [-0.15, h * 0.75, 0],
          [0, h, 0],
        ],
        r * 1.2,
        r * 0.75,
        GIANT,
      ),
      ...ring(4, 1.15, seed).map(([x, z], i) =>
        foliage(1.05 + hash(i, seed) * 0.35, seed + i, 0.1, {
          ...LEAF,
          color: i % 2 ? LEAF.color : '#3f8a35',
          at: [x, h + 0.1 + (i % 2) * 0.4, z],
          size: [1.15, 0.72, 1.15],
        }),
      ),
      foliage(1.3, seed + 6, 0.1, {
        ...LEAF,
        at: [0, h + 1.15, 0],
        size: [1.1, 0.75, 1.1],
      }),
      ...[0.45, 0.7].flatMap((t, i) => {
        const s = (i + seed) % 2 ? 1 : -1
        return [
          limb(
            [
              [0, h * t, 0],
              [s * 0.8, h * t + 0.35, 0.1],
              [s * 1.35, h * t + 0.7, 0.1],
            ],
            0.2,
            0.07,
            GIANT,
          ),
          foliage(0.62, seed + i + 9, 0.1, {
            ...LEAF,
            at: [s * 1.45, h * t + 0.95, 0.1],
            size: [1.15, 0.72, 1.1],
          }),
        ]
      }),
    ]
  },
  cloud: { color: '#dff0cf', top: '#ffffff', glow: 0.14 },
}
