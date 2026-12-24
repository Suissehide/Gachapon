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

const VOUSSOIR = { color: '#6b3a30', top: '#c98a6a', skin: 'stone' as const }
const STEEL = { color: '#4a5060', top: '#98a2b4', skin: 'metal' as const }

/** Une plaque de fer boulonnée à ses quatre coins. */
const plate = (w: number, h: number, at: readonly [number, number, number]) => [
  box(w, h, 0.07, { ...IRON, at }),
  ...[-1, 1].flatMap((sx) =>
    [-1, 1].map((sy) =>
      blob(
        0.032,
        1,
        0,
        {
          ...BRASS,
          at: [
            at[0] + sx * (w / 2 - 0.06),
            at[1] + sy * (h / 2 - 0.06),
            at[2] + 0.04,
          ],
        },
        1,
      ),
    ),
  ),
]

/** La fenêtre de la fournaise : un arc appareillé, une grille, des braises. */
const furnaceWindow = (w: number, h: number) => [
  ...firebox(w, h),
  // Les claveaux suivent l'ogive, la clef dépasse.
  ...[-1, 1].flatMap((s) =>
    [0.1, 0.3, 0.5, 0.69, 0.86].map((t, i) => {
      const x = s * w * 0.62 * Math.sqrt(1 - Math.max(0, t - 0.42) ** 2 * 2.6)
      return box(w * 0.2, h * 0.2, 0.2, {
        ...VOUSSOIR,
        color: i % 2 ? VOUSSOIR.color : '#7d4a3c',
        at: [x, h * t * 1.16, 0.04],
        turn: [0, 0, s * Math.max(0, t - 0.42) * 1.5],
      })
    }),
  ),
  drum(w * 0.15, w * 0.1, h * 0.27, 4, {
    ...VOUSSOIR,
    flat: true,
    turn: [0, Math.PI / 4, 0],
    at: [0, h * 1.16, 0.08],
    size: [1, 1, 0.9],
  }),
  // Les volutes de la grille, les braises sur l'appui.
  ...[-1, 1].map((s) =>
    hoop(w * 0.085, 0.014, [s * w * 0.135, h * 0.62, 0.14], IRON),
  ),
  ...[-0.3, -0.12, 0.08, 0.27].map((x, i) =>
    blob(
      0.055 + (i % 2) * 0.02,
      i,
      0.16,
      {
        ...(i % 2 ? COAL : MOLTEN),
        at: [x * w * 1.2, 0.1, 0.17],
      },
      2,
    ),
  ),
  ...[-0.55, 0.55].map((x) =>
    drum(0.05, 0.09, 0.2, 10, { ...IRON, at: [x * w, -0.13, 0.12] }),
  ),
]

/** Un manomètre : son cadran, ses graduations, l'aiguille dans le rouge. */
const gauge = (at: readonly [number, number, number], r: number) =>
  [
    drum(r, r, 0.08, 24, {
      color: '#fff4dc',
      turn: [Math.PI / 2, 0, 0],
    }),
    hoop(r, r * 0.17, [0, 0, 0.03], BRASS),
    ...[-2, -1, 0, 1, 2].map((i) =>
      box(r * 0.07, r * 0.2, 0.012, {
        color: i > 0 ? '#c8362a' : '#3a3038',
        at: [
          Math.sin(i * 0.75) * r * 0.66,
          Math.cos(i * 0.75) * r * 0.66,
          0.045,
        ],
        turn: [0, 0, -i * 0.75],
      }),
    ),
    box(r * 0.09, r * 0.62, 0.014, {
      color: '#c8362a',
      at: [r * 0.16, r * 0.2, 0.052],
      turn: [0, 0, -0.65],
    }),
    blob(r * 0.13, 1, 0, { ...IRON, at: [0, 0, 0.05] }, 1),
  ].map((g) => g.translate(...at))

const crucible = () => [
  // La console et son tirant, la poulie, les rivets du creuset.
  ...plate(0.34, 0.5, [0, 1.62, 0.02]),
  limb(
    [
      [0, 1.42, 0.03],
      [0, 1.5, 0.3],
      [0, 1.72, 0.52],
    ],
    0.035,
    0.03,
    IRON,
  ),
  hoop(0.1, 0.03, [0, 1.72, 0.42], BRASS, [0, Math.PI / 2, 0]),
  drum(0.29, 0.27, 0.07, 22, { ...STEEL, at: [0, 0.5, 0.42] }),
  ...ring(10, 0.295).map(([x, z]) =>
    blob(0.024, 1, 0, { ...BRASS, at: [x, 0.5, 0.42 + z] }, 1),
  ),
  ...[-1, 1].map((s) =>
    drum(0.05, 0.05, 0.08, 12, {
      ...BRASS,
      at: [s * 0.34, 0.76, 0.42],
      turn: [0, 0, Math.PI / 2],
    }),
  ),
  // Le trop-plein qui goutte.
  limb(
    [
      [0.12, 0.76, 0.76],
      [0.13, 0.6, 0.79],
      [0.12, 0.42, 0.76],
    ],
    0.045,
    0.02,
    MOLTEN,
  ),
  blob(0.04, 1, 0, { ...MOLTEN, at: [0.12, 0.34, 0.76], size: [1, 1.4, 1] }, 2),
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
    fixture: true,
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
    brickRound(() => RADIUS + 0.02, SPAN),
    ...strap(RADIUS + 0.06, 0.04),
    // Une ceinture de fer doublée, tenue par des plaques.
    drum(RADIUS + 0.045, RADIUS + 0.045, 0.05, 48, {
      ...BRASS,
      at: [0, 0.14, 0],
    }),
    ...[-0.78, 0, 0.78].flatMap((a) =>
      mount(plate(0.34, 0.3, [0, 0, 0.07]), a, 0.06),
    ),
    ...mount(furnaceWindow(0.78, 1.16), LEFT_BAY.angle, LEFT_BAY.y),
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
            hoop(0.75, 0.025, [0, 0.78, 0.04], BRASS),
            ...ring(12, 0.7).map(([x, y]) =>
              blob(0.036, 1, 0, { ...BRASS, at: [x, 0.78 + y, 0.12] }, 1),
            ),
            // Un pignon d'acier, pris dans les dents du grand.
            ...gear(0.21, 0.1, STEEL).map((g) =>
              g.rotateX(Math.PI / 2).translate(0.6, 0.2, 0.14),
            ),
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
        ...[0.55, 2.3].flatMap((y) => [
          box(0.56, 0.13, 0.32, { ...BRASS, at: [0, y, 0.09] }),
          ...[-0.19, 0, 0.19].map((x) =>
            blob(0.028, 1, 0, { ...IRON, at: [x, y, 0.26] }, 1),
          ),
        ]),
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
        // Les écrous des brides, un manomètre un tronçon sur deux.
        ...[0.2, 1.9].flatMap((y) =>
          ring(7, 0.2).map(([x, z]) =>
            blob(0.028, 1, 0, { ...BRASS, at: [x, y + 0.07, 0.16 + z] }, 1),
          ),
        ),
        ...(k % 2 ? [] : gauge([0, 1.15, 0.38], 0.2)),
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
    ...mount(furnaceWindow(1.05, 1.5), 0.42, 0.12),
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
    brickRound((y) => RADIUS + 0.02 + y * 0.57, 0.75),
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
    // Une marche en caillebotis : trois fentes, deux rivets.
    ...[-0.16, 0.02, 0.2].map((z) =>
      box(0.27, 0.012, 0.055, { color: '#17181f', at: [0, 0.046, z] }),
    ),
    ...[-0.15, 0.15].map((x) =>
      blob(0.022, 1, 0, { ...BRASS, at: [x, 0.05, 0.31] }, 1),
    ),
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
    drum(1.17, 1.15, 0.05, 6, {
      ...BRASS,
      flat: true,
      turn: [0, Math.PI / 6, 0],
      at: [0, -0.24, 0],
    }),
    ...ring(6, 1.02).map(([x, z]) =>
      blob(0.045, 1, 0, { ...BRASS, at: [x, -0.13, z] }, 1),
    ),
    ...ring(18, 0.97).map(([x, z]) =>
      blob(0.024, 1, 0, { ...STEEL, at: [x, -0.3, z] }, 1),
    ),
    // Les goussets des consoles, le crochet et la pince au bout de la chaîne.
    ...[-0.55, 0.55].flatMap((x) => [
      box(0.05, 0.34, 0.34, {
        ...IRON,
        at: [x * 0.95, -0.42, 0.12],
        turn: [Math.PI / 4, 0, 0],
      }),
      blob(0.05, 1, 0, { ...BRASS, at: [x, -0.32, 0.55] }, 1),
    ]),
    ...chain([0.5, -0.28, 0.75], 0.55, 1.1),
    hoop(0.07, 0.02, [0.5, -0.9, 0.75], BRASS),
    ...[-1, 1].map((s) =>
      limb(
        [
          [0.5 + s * 0.02, -0.95, 0.75],
          [0.5 + s * 0.09, -1.1, 0.75],
          [0.5 + s * 0.015, -1.28, 0.75],
        ],
        0.024,
        0.016,
        STEEL,
      ),
    ),
  ],
  lamp: (lit) => [
    drum(0.035, 0.045, 0.75, 10, { ...IRON, at: [0, 0.3, 0] }),
    drum(0.17, 0.09, 0.14, 14, { ...IRON, at: [0, 0.72, 0] }),
    // Le pied, la bague, et les griffes qui tiennent le feu.
    drum(0.07, 0.13, 0.07, 14, { ...IRON, at: [0, -0.04, 0] }),
    drum(0.06, 0.06, 0.05, 12, { ...BRASS, at: [0, 0.42, 0] }),
    hoop(0.175, 0.018, [0, 0.79, 0], BRASS, [Math.PI / 2, 0, 0]),
    ...ring(5, 1).map(([x, z]) =>
      limb(
        [
          [x * 0.16, 0.76, z * 0.16],
          [x * 0.2, 0.9, z * 0.2],
          [x * 0.13, 1.03, z * 0.13],
        ],
        0.017,
        0.01,
        IRON,
      ),
    ),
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
      fixture: true,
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
      brickRound(wide, h),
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
