// La Tour de Sève : un seul arbre, plus haut que les nuages, habité du pied à
// la cime. L'ambre y coule d'un étage à l'autre.
import { barkAt, bole, plank } from '../../battle/grid/scenery/carving.ts'
import { type Actor, circling } from '../../battle/grid/scenery/life.ts'
import {
  blob,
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
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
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
    { color: '#8f6440' },
  )

/** Une porte ronde et son auvent de chaume. */
const roundDoor = (lit: Paint) => [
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

/** Une branche latérale, son houppier, une lanterne. */
const bough = (side: 1 | -1, k: number, y: number) => {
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
      ...LEAF,
      color: k % 2 ? LEAF.color : '#3f8a35',
      at: at(4.2, 0.72, -0.15),
      size: [1.2, 0.72, 1.1],
    }),
    foliage(r * 0.66, k * 3 + side + 7, 0.11, {
      ...LEAF,
      at: at(3.45, 0.58, 0.2),
      size: [1.15, 0.7, 1.1],
    }),
    ...lantern(at(3.9, 0.3, 0.3) as [number, number, number], 0.55),
  ]
}

const shelves = (a: number, y: number, seed: number) =>
  [0, 1, 2].map((i) =>
    blob(
      0.42 - i * 0.07,
      seed + i,
      0,
      { ...FUNGUS, at: [0, 0, 0], size: [1.15, 0.26, 1] },
      4,
    )
      .translate(0, y + i * 0.34, RADIUS + 0.02)
      .rotateY(a + (i % 2) * 0.16),
  )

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

export const canopyTower: Architecture = {
  storey: (k) => [
    trunk(k, 0),
    ...mount(roundDoor(GLOW), LEFT_BAY.angle, LEFT_BAY.y),
    ...(k > 0
      ? [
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
          ...shelves(RIGHT_BAY.angle + 0.42, RIGHT_BAY.y + 0.35, k),
        ]
      : []),
    ...bough(k % 2 ? 1 : -1, k, 2.4),
    ...bough(k % 2 ? -1 : 1, k + 20, 0.9),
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
        ...LEAF,
        color: i % 2 ? LEAF.color : '#3f8a35',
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
