// La Tour de Braise : un haut fourneau sans fin. Le métal coule le long du
// mur, les rouages tournent, et le feu déborde du sommet.

import { hewn } from '../../battle/grid/scenery/carving.ts'
import type { Actor } from '../../battle/grid/scenery/life.ts'
import { circling } from '../../battle/grid/scenery/life.ts'
import {
  blob,
  box,
  cone,
  drum,
  fuse,
  limb,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import { lantern } from '../../battle/grid/scenery/props/blockers/parts.ts'
import {
  anvil,
  BRASS,
  brickRound,
  COAL,
  chain,
  firebox,
  gear,
  hoop,
  IRON,
  MOLTEN,
  strap,
  TIMBER,
} from '../../battle/grid/scenery/props/forge.ts'
import { plume } from '../../battle/grid/scenery/props/plume.ts'
import { ring, TAU } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import {
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
  SPAN,
} from './kit.ts'

/** Où la coulée descend, et où monte la vapeur. */
const SPOUT = -1.22
const PIPE = 1.24

const crucible = () => [
  ...chain([0, 1.75, 0.42], 0.95, 1.5),
  box(0.16, 0.16, 0.75, { ...TIMBER, at: [0, 1.78, 0.2] }),
  hoop(0.32, 0.03, [0, 0.78, 0.42], IRON),
  drum(0.34, 0.22, 0.44, 22, { ...IRON, at: [0, 0.52, 0.42] }),
  drum(0.38, 0.38, 0.08, 22, { ...BRASS, at: [0, 0.72, 0.42] }),
  blob(0.32, 1, 0, { ...MOLTEN, at: [0, 0.74, 0.42], size: [1, 0.3, 1] }, 3),
]

const flame = (seed: number, tint: string, top: string) =>
  fuse([
    blob(
      0.5,
      seed,
      0.1,
      {
        color: tint,
        top,
        glow: 0.9,
        at: [0, 0.42, 0],
        size: [0.85, 1.1, 0.85],
      },
      5,
    ),
    cone(0.34, 0.9, 20, { color: tint, top, glow: 0.9, at: [0, 1.15, 0] }),
  ])

const blaze = (top: number): Actor[] =>
  (
    [
      ['#e8501a', '#ff9a2e', 1.25, 9],
      ['#ff9426', '#ffd65a', 0.95, 7],
      ['#ffcf4a', '#fff3b8', 0.62, 5],
    ] as const
  ).map(([tint, tip, k, count], layer) => ({
    id: `flame-${layer}`,
    count,
    parts: [{ geometry: flame(layer + 2, tint, tip) }],
    pose: (i, t, out) => {
      const a = (i / count) * TAU + layer
      const r = 1.35 - layer * 0.42
      const lick = Math.sin(t * (5 + (i % 3)) + i * 2.3) * 0.5 + 0.5
      out.x = Math.sin(a) * r * (i ? 1 : 0)
      // Les langues de devant avancent : le feu fait le tour du brasero.
      out.z = Math.cos(a) * r * (i ? 1 : 0) + layer * 0.25
      out.y = top + 0.75 + lick * 0.14
      out.roll = Math.sin(t * 3.1 + i * 1.7) * 0.14 - Math.sin(a) * 0.16
      out.yaw = t * 0.8 + i
      out.size = k * (0.82 + lick * 0.4) * (i ? 1 : 1.25)
    },
  }))

export const forgeTower: Architecture = {
  storey: (k) => [
    drum(RADIUS - 0.16, RADIUS - 0.16, SPAN, 40, {
      color: '#4a2622',
      at: [0, SPAN / 2, 0],
    }),
    ...brickRound(() => RADIUS + 0.02, SPAN, 0, 40, 0.25, true),
    ...strap(RADIUS + 0.06, 0.04),
    ...mount(firebox(0.78, 1.16), LEFT_BAY.angle, LEFT_BAY.y),
    // Une fenêtre sur deux cède sa place aux rouages, animés à part.
    ...(k % 2
      ? mount(
          [
            drum(0.66, 0.66, 0.1, 28, {
              ...COAL,
              turn: [Math.PI / 2, 0, 0],
              at: [0, 0.78, 0.02],
            }),
            hoop(0.68, 0.06, [0, 0.78, 0.06], IRON),
          ],
          RIGHT_BAY.angle,
          RIGHT_BAY.y,
        )
      : k > 0
        ? mount(crucible(), RIGHT_BAY.angle, RIGHT_BAY.y)
        : []),
    // La goulotte où coule le métal, ses colliers.
    ...mount(
      [
        ...[-0.19, 0.19].map((x) =>
          box(0.11, SPAN, 0.24, { ...IRON, at: [x, SPAN / 2, 0.08] }),
        ),
        box(0.3, SPAN, 0.12, {
          ...MOLTEN,
          top: '#ff8a1e',
          at: [0, SPAN / 2, 0.1],
        }),
        ...[0.55, 2.3].map((y) =>
          box(0.56, 0.13, 0.32, { ...BRASS, at: [0, y, 0.09] }),
        ),
      ],
      SPOUT,
      0,
    ),
    ...mount(
      [
        drum(0.17, 0.17, SPAN, 18, { ...BRASS, at: [0, SPAN / 2, 0.16] }),
        ...[0.2, 1.9].map((y) =>
          drum(0.23, 0.23, 0.12, 18, { ...IRON, at: [0, y, 0.16] }),
        ),
        ...(k % 2
          ? [
              hoop(0.2, 0.032, [0, 2.6, 0.42], {
                color: '#a8322a',
                top: '#f0705a',
              }),
              drum(0.03, 0.03, 0.26, 8, {
                ...IRON,
                at: [0, 2.6, 0.32],
                turn: [Math.PI / 2, 0, 0],
              }),
            ]
          : []),
      ],
      PIPE,
      0,
    ),
  ],
  porch: () => [
    drum(RADIUS + 0.75, RADIUS + 0.95, 0.3, 40, { ...COAL, at: [0, 0, 0] }),
    ...mount(firebox(1.05, 1.5), 0.42, 0.12),
    // Le bassin au pied de la coulée.
    ...mount(
      [
        hewn(1.1, 0.34, 0.85, 4, { ...COAL, at: [0, 0.2, 0.5] }),
        blob(
          0.4,
          1,
          0,
          { ...MOLTEN, at: [0, 0.38, 0.5], size: [1.05, 0.16, 0.8] },
          3,
        ),
      ],
      SPOUT,
      0,
    ),
    ...mount(
      anvil(1.2).map((g) => g.translate(0, 0.15, 0)),
      0.95,
      0,
      RADIUS + 0.55,
    ),
  ],
  crown: () => [
    ...brickRound(
      (y) => RADIUS + 0.02 + Math.max(0, y) * 0.55,
      0.75,
      0,
      40,
      0.25,
      true,
    ),
    drum(RADIUS + 0.45, RADIUS + 0.1, 0.72, 44, {
      color: '#5d2a26',
      at: [0, 0.34, 0],
    }),
    drum(RADIUS + 0.62, RADIUS + 0.5, 0.26, 48, { ...IRON, at: [0, 0.86, 0] }),
    ...ring(16, RADIUS + 0.42).map(([x, z, a]) =>
      box(0.34, 0.5, 0.52, { ...IRON, at: [x, 1.18, z], turn: [0, -a, 0] }),
    ),
    ...ring(8, RADIUS + 0.62, 0.2).map(([x, z]) =>
      blob(0.07, 1, 0, { ...BRASS, at: [x, 0.86, z] }, 2),
    ),
    drum(RADIUS + 0.2, RADIUS + 0.2, 0.05, 40, {
      ...MOLTEN,
      at: [0, 1, 0],
    }),
    // Quatre cornes de fer portent un anneau au-dessus du feu.
    ...ring(4, 1, Math.PI / 4).map(([x, z]) =>
      limb(
        [
          [x * 2.95, 1.1, z * 2.95],
          [x * 3.1, 2.3, z * 3.1],
          [x * 2.3, 3.5, z * 2.3],
          [x * 1.3, 4, z * 1.3],
        ],
        0.2,
        0.07,
        IRON,
      ),
    ),
    ...ring(4, 3.08, Math.PI / 4).map(([x, z]) =>
      drum(0.25, 0.25, 0.12, 16, { ...BRASS, at: [x, 1.9, z] }),
    ),
  ],
  tread: (i) => [
    box(0.4, 0.09, 0.78, {
      ...IRON,
      top: i % 2 ? IRON.top : '#9aa3b5',
      at: [0, 0, 0],
    }),
    box(0.4, 0.05, 0.05, { ...BRASS, at: [0, 0.035, 0.38] }),
  ],
  rail: { post: IRON, hand: BRASS },
  ledge: () => [
    drum(1.12, 1.02, 0.16, 6, {
      ...IRON,
      flat: true,
      turn: [0, Math.PI / 6, 0],
      at: [0, -0.2, 0],
    }),
    ...[-0.55, 0.55].map((x) =>
      limb(
        [
          [x, -0.24, 0.55],
          [x * 0.95, -0.75, -0.25],
          [x * 0.8, -1.25, -0.95],
        ],
        0.09,
        0.11,
        IRON,
      ),
    ),
    ...ring(6, 1.02).map(([x, z]) =>
      blob(0.045, 1, 0, { ...BRASS, at: [x, -0.13, z] }, 1),
    ),
    ...chain([0.5, -0.28, 0.75], 0.55, 1.1),
  ],
  lamp: (lit) => [
    drum(0.035, 0.045, 0.75, 10, { ...IRON, at: [0, 0.3, 0] }),
    drum(0.17, 0.09, 0.14, 14, { ...IRON, at: [0, 0.72, 0] }),
    ...(lit
      ? [
          blob(
            0.14,
            2,
            0.08,
            { ...MOLTEN, glow: 1, at: [0, 0.88, 0], size: [0.9, 1.5, 0.9] },
            3,
          ),
        ]
      : [
          blob(
            0.12,
            2,
            0.1,
            { ...COAL, at: [0, 0.8, 0], size: [1, 0.6, 1] },
            2,
          ),
        ]),
  ],
  life: (top) => [
    ...blaze(top),
    {
      id: 'cog',
      count: Math.floor(top / SPAN / 2),
      parts: [
        {
          geometry: fuse(
            gear(0.56, 0.14, BRASS).map((g) => g.rotateX(Math.PI / 2)),
          ),
        },
      ],
      pose: (i, t, out) => {
        const { angle, y } = RIGHT_BAY
        const r = RADIUS + 0.2
        out.x = Math.sin(angle) * r
        out.z = Math.cos(angle) * r
        out.y = (i * 2 + 1) * SPAN + y + 0.78
        out.yaw = angle
        out.roll = t * (i % 2 ? 0.7 : -0.7)
      },
    },
    {
      // Des gouttes plus claires, qui filent dans la goulotte.
      id: 'slug',
      count: 26,
      parts: [
        {
          geometry: blob(
            0.12,
            1,
            0,
            {
              color: '#ffcf4a',
              top: '#fff0b0',
              glow: 0.9,
              size: [0.8, 2.2, 0.35],
            },
            2,
          ),
        },
      ],
      pose: (i, t, out) => {
        const r = RADIUS + 0.165
        const lap = top
        out.y = lap - ((t * 1.5 + (i / 26) * lap) % lap)
        out.x = Math.sin(SPOUT) * r
        out.z = Math.cos(SPOUT) * r
        out.yaw = SPOUT
        out.size = 0.8 + hash(i, 2) * 0.5
      },
    },
    plume('tower-smoke', 12, [0, top + 2.6, -0.4], {
      seed: 5,
      paint: { color: '#6b4448', top: '#e8b48c', glow: 0.12 },
      rise: 3.6,
      drift: [6, -1.5],
      size: 1.5,
      speed: 0.05,
    }),
    motes(top, { color: '#ff8a2a', top: '#ffd76a', glow: 1 }, 0.045),
    // Des dragonnets, à trois hauteurs.
    ...[0.22, 0.55, 0.86].map((k, i) =>
      circling(
        `drake-${i}`,
        {
          body: { color: '#8f2a22', top: '#e8643a' },
          wing: { color: '#6b1f1c', top: '#c8452c' },
          tip: '#ff9a3c',
          beak: '#f0b43c',
          belly: '#ffc87a',
          bat: true,
          span: 0.74,
        },
        {
          count: 2,
          radius: 5.4 + i * 0.6,
          height: top * k,
          speed: 0.3,
          beat: 1.9,
          size: 1.5,
        },
      ),
    ),
  ],
  spire: (h, seed) => {
    const r = 0.75 + hash(seed, 1) * 0.35
    const wide = (y: number) => r * (1.25 - (y / h) * 0.4)
    return [
      drum(wide(h) - 0.1, wide(0) - 0.1, h, 18, {
        color: '#4a2622',
        at: [0, h / 2, 0],
      }),
      ...brickRound(wide, h, 0, 13, 0.42),
      ...Array.from({ length: Math.floor(h / 3.2) }, (_, i) =>
        drum(wide(i * 3.2 + 2) + 0.12, wide(i * 3.2 + 2) + 0.12, 0.2, 22, {
          ...IRON,
          at: [0, i * 3.2 + 2, 0],
        }),
      ),
      drum(wide(h) + 0.28, wide(h) + 0.1, 0.34, 22, {
        ...IRON,
        at: [0, h + 0.1, 0],
      }),
      blob(
        wide(h) * 0.9,
        2,
        0.05,
        { ...MOLTEN, at: [0, h + 0.24, 0], size: [1, 0.3, 1] },
        4,
      ),
      ...lantern([r + 0.5, h * 0.62, 0.3], 0.3),
      box(1, 0.09, 0.09, { ...IRON, at: [r + 0.1, h * 0.62, 0.3] }),
    ]
  },
  cloud: { color: '#a04a34', top: '#5d3a48', glow: 0.12 },
}
