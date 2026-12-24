// La Tour de Prisme : un phare démesuré, une couleur du spectre par tronçon.
// Au sommet, la grande lentille balaie le ciel.
import { bole, crag, plank } from '../../battle/grid/scenery/carving.ts'
import { circling } from '../../battle/grid/scenery/life.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
  BRASS,
  beams,
  CORAL,
  coil,
  DRIFTWOOD,
  lens,
  ROPE,
  SLATE,
  SPECTRUM,
  torus,
  WHITEWASH,
} from '../../battle/grid/scenery/props/harbor.ts'
import { arch, petals, ring } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import {
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
  SPAN,
} from './kit.ts'

/** Le même spectre, assourdi : une couleur de façade, pas un néon. */
const COAT: readonly Paint[] = [
  { color: '#c04a45', top: '#f0857a' },
  { color: '#c97a34', top: '#ffb872' },
  { color: '#c9a032', top: '#ffe07a' },
  { color: '#3f9a6c', top: '#8fdca8' },
  { color: '#2f86b0', top: '#86d0ee' },
  { color: '#6a5cc0', top: '#b6a8f4' },
]
const LAMPLIGHT = { color: '#ffb84a', top: '#fff0b8', glow: 0.65 }

/** Une assise de pierres à joints fins, d'un bloc. */
const wall = (from: number, to: number, p: Paint) =>
  bole(
    [
      [0, from, 0],
      [0, (from + to) / 2, 0],
      [0, to, 0],
    ],
    {
      sides: isFine() ? 112 : 36,
      rings: isFine() ? 28 : 6,
      radius: (t, a) => {
        const y = from + t * (to - from)
        const row = Math.floor(y / 0.35)
        const joint = Math.abs((y / 0.35) % 1) < 0.1
        const seam = Math.abs(((a / 0.224 + (row % 2) / 2) % 1) - 0.5) > 0.44
        return RADIUS - (joint || seam ? 0.022 : 0)
      },
      shade: (t, a) => {
        const y = from + t * (to - from)
        const row = Math.floor(y / 0.35)
        const stone = Math.floor(a / 0.224 + (row % 2) / 2)
        return 0.93 + hash(stone, row, 4) * 0.12
      },
    },
    p,
  )

const casement = (tint: Paint) => [
  // L'appui, la clef, les gonds, un cœur ajouré dans chaque volet.
  box(1.12, 0.09, 0.3, { ...SLATE, at: [0, -0.13, 0.08] }),
  ...[-0.42, 0.42].map((x) =>
    drum(0.06, 0.03, 0.18, 8, { ...SLATE, at: [x, -0.24, 0.08] }),
  ),
  drum(0.13, 0.09, 0.26, 4, {
    ...SLATE,
    flat: true,
    turn: [0, Math.PI / 4, 0],
    at: [0, 1.42, 0.06],
  }),
  ...[-1, 1].flatMap((s) => [
    ...[0.24, 0.96].map((y) =>
      box(0.22, 0.045, 0.03, {
        ...BRASS,
        at: [s * 0.58, y, 0.1],
        turn: [0, s * 0.26, 0],
      }),
    ),
    blob(0.03, 1, 0, { ...BRASS, at: [s * 0.79, 0.6, 0.04] }, 1),
    // Les rideaux, retenus de chaque côté.
    ...[0, 1].map((i) =>
      limb(
        [
          [s * (0.24 - i * 0.09), 1 + i * 0.1, 0.12],
          [s * (0.25 - i * 0.05), 0.72, 0.13],
          [s * 0.3, 0.42, 0.12],
        ],
        0.05,
        0.035,
        { color: '#e8b8a8', top: '#fff4ea' },
      ),
    ),
  ]),
  arch(0.92, 1.45, 0.16, WHITEWASH),
  arch(0.68, 1.22, 0.2, LAMPLIGHT).translate(0, 0.08, 0.01),
  box(0.045, 1.2, 0.05, { ...SLATE, at: [0, 0.66, 0.12] }),
  ...[0.45, 0.8].map((y) =>
    box(0.66, 0.045, 0.05, { ...SLATE, at: [0, y, 0.12] }),
  ),
  // Les volets, ouverts de chaque côté.
  ...[-1, 1].flatMap((s) => [
    box(0.32, 0.95, 0.06, {
      ...tint,
      at: [s * 0.66, 0.6, 0.03],
      turn: [0, s * 0.26, 0],
    }),
    ...[0.35, 0.6, 0.85].map((y) =>
      box(0.24, 0.045, 0.08, {
        ...WHITEWASH,
        at: [s * 0.66, y, 0.04],
        turn: [0, s * 0.26, 0],
      }),
    ),
  ]),
  // La jardinière.
  box(0.95, 0.17, 0.26, { ...DRIFTWOOD, at: [0, -0.02, 0.14] }),
  ...[-0.34, -0.17, 0, 0.17, 0.34].flatMap((x, i) => [
    ...petals(
      [x + 0.05, 0.19 + (i % 2) * 0.05, 0.23],
      0.075,
      SPECTRUM[(i + 2) % 6],
      '#ffe07a',
    ),
    // Une tige qui retombe par-dessus la jardinière.
    blade([x, 0.06, 0.27], [x + 0.04, -0.16 - (i % 2) * 0.08, 0.31], 0.07, {
      color: '#3f8a5a',
      top: '#9fdc8a',
    }),
    blob(
      0.1,
      i,
      0.1,
      { color: '#3f8a5a', top: '#9fdc8a', at: [x, 0.11, 0.17] },
      2,
    ),
    blob(
      0.05,
      1,
      0,
      { color: SPECTRUM[i % 6], top: '#ffffff', at: [x, 0.2, 0.22] },
      1,
    ),
  ]),
]

/** Un œil de verre taillé dans son hublot de laiton. */
const porthole = () => [
  drum(0.64, 0.64, 0.14, 32, {
    ...BRASS,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0.75, 0.03],
  }),
  torus(0.66, 0.045, { ...BRASS, at: [0, 0.75, 0.06] }),
  torus(0.5, 0.028, { ...WHITEWASH, at: [0, 0.75, 0.12] }),
  ...ring(12, 0.575).map(([x, y]) =>
    blob(0.036, 1, 0, { ...SLATE, at: [x, 0.75 + y, 0.115] }, 1),
  ),
  // La charnière à gauche, le loquet à droite.
  ...[-0.12, 0.12].map((y) =>
    box(0.2, 0.08, 0.08, { ...SLATE, at: [-0.68, 0.75 + y, 0.09] }),
  ),
  drum(0.035, 0.035, 0.4, 10, { ...BRASS, at: [-0.76, 0.75, 0.1] }),
  box(0.2, 0.07, 0.06, {
    ...BRASS,
    at: [0.66, 0.75, 0.12],
    turn: [0, 0, 0.5],
  }),
  ...SPECTRUM.map((tint, i) =>
    drum(0.48 - i * 0.075, 0.48 - i * 0.075, 0.06, 12, {
      color: tint,
      top: '#ffffff',
      glow: 0.4,
      flat: true,
      turn: [Math.PI / 2, 0, 0],
      at: [0, 0.75, 0.1 + i * 0.028],
    }),
  ),
]

/** Une guirlande de pavillons, tendue le long du mur. */
const bunting = (angle: number, k: number) => {
  const r = RADIUS + 0.12
  const at = (y: number) =>
    [
      Math.sin(angle + Math.sin(y * 1.8) * 0.05) * r,
      y,
      Math.cos(angle + Math.sin(y * 1.8) * 0.05) * r,
    ] as const
  return [
    limb(
      [at(0), at(SPAN / 3), at((SPAN * 2) / 3), at(SPAN)],
      0.018,
      0.018,
      ROPE,
    ),
    ...Array.from({ length: 7 }, (_, i) => {
      const [x, y, z] = at(0.25 + i * 0.5)
      const s = Math.sign(angle)
      return blade([x, y, z], [x + s * 0.42, y - 0.12, z + 0.05], 0.3, {
        color: SPECTRUM[(i + k) % 6],
        tone: 1,
      })
    }),
  ]
}

export const harborTower: Architecture = {
  storey: (k) => {
    const coat = COAT[k % 6]
    return [
      wall(0, SPAN * 0.52, WHITEWASH),
      wall(SPAN * 0.52, SPAN, coat),
      ...[0.02, SPAN * 0.52].map((y) =>
        drum(RADIUS + 0.09, RADIUS + 0.09, 0.13, 56, {
          ...SLATE,
          at: [0, y, 0],
        }),
      ),
      // La corniche repose sur des corbeaux ; une corde court dessous.
      ...ring(30, RADIUS + 0.06, 0.05).flatMap(([x, z, a]) =>
        z < -1
          ? []
          : [
              box(0.16, 0.15, 0.13, {
                ...WHITEWASH,
                at: [x, SPAN * 0.52 - 0.13, z],
                turn: [0, -a, 0],
              }),
            ],
      ),
      torus(RADIUS + 0.05, 0.03, {
        ...ROPE,
        at: [0, 0.14, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...mount(casement(COAT[(k + 3) % 6]), LEFT_BAY.angle, LEFT_BAY.y),
      ...(k > 0 ? mount(porthole(), RIGHT_BAY.angle, RIGHT_BAY.y) : []),
      ...bunting(1.25, k),
      ...bunting(-1.25, k + 3),
      // Le tronçon du bas porte encore la marque des marées.
      ...(k === 0
        ? Array.from({ length: isFine() ? 46 : 14 }, (_, i) => {
            const a = (hash(i, 2) - 0.5) * 3
            const y = 0.15 + hash(i, 3) ** 2 * 0.9
            return blob(
              0.05 + hash(i, 4) * 0.05,
              1,
              0,
              {
                color: i % 3 ? '#e8ddc8' : '#3f7a68',
                top: i % 3 ? '#ffffff' : '#8fd0a8',
                at: [
                  Math.sin(a) * (RADIUS + 0.02),
                  y,
                  Math.cos(a) * (RADIUS + 0.02),
                ],
                size: [1, 1, 0.7],
              },
              1,
            )
          })
        : []),
    ]
  },
  porch: () => [
    drum(RADIUS + 0.7, RADIUS + 1, 0.34, 48, { ...SLATE, at: [0, 0, 0] }),
    ...ring(11, RADIUS + 1.05, 0.2).map(([x, z], i) =>
      crag(0.42 + hash(i, 3) * 0.3, i + 3, {
        ...SLATE,
        detail: 8,
        at: [x, -0.15, z],
      }),
    ),
    ...mount(
      [
        arch(1.15, 1.6, 0.22, SLATE),
        arch(0.88, 1.38, 0.28, CORAL).translate(0, 0.02, 0),
        ...[-0.22, 0, 0.22].map((x) =>
          box(0.03, 1.1, 0.03, { color: '#8f2f24', at: [x, 0.58, 0.15] }),
        ),
        torus(0.08, 0.02, { ...BRASS, at: [0.24, 0.62, 0.18] }),
      ],
      0.42,
      0.12,
    ),
    ...coil([-1.9, 0.18, 2.35], 0.24),
  ],
  crown: () => [
    drum(RADIUS + 0.75, RADIUS + 0.05, 0.5, 56, { ...SLATE, at: [0, 0.22, 0] }),
    drum(RADIUS + 0.8, RADIUS + 0.8, 0.12, 56, { ...BRASS, at: [0, 0.5, 0] }),
    ...ring(26, RADIUS + 0.66).map(([x, z]) =>
      drum(0.028, 0.028, 0.6, 8, { ...BRASS, at: [x, 0.85, z] }),
    ),
    ...[0.82, 1.14].map((y) =>
      torus(RADIUS + 0.66, 0.035, {
        ...BRASS,
        at: [0, y, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    drum(1.75, 1.85, 0.5, 40, { ...WHITEWASH, at: [0, 0.75, 0] }),
    ...lens(1.35, 2.7).map((g) => g.translate(0, 1.05, 0)),
    ...ring(10, 1.66).map(([x, z]) =>
      drum(0.055, 0.055, 2.75, 10, { ...BRASS, at: [x, 2.35, z] }),
    ),
    ...[1.75, 2.95].map((y) =>
      torus(1.66, 0.045, {
        ...BRASS,
        at: [0, y, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    drum(2.05, 2.15, 0.2, 40, { ...BRASS, at: [0, 3.75, 0] }),
    cone(2.1, 1.35, 40, { ...CORAL, at: [0, 4.5, 0] }),
    ...ring(12, 1).map(([x, z]) =>
      limb(
        [
          [x * 2.08, 3.86, z * 2.08],
          [x * 1.06, 4.52, z * 1.06],
          [x * 0.1, 5.15, z * 0.1],
        ],
        0.035,
        0.03,
        WHITEWASH,
      ),
    ),
    blob(0.24, 1, 0, { ...BRASS, at: [0, 5.3, 0] }, 4),
    drum(0.03, 0.04, 0.8, 8, { ...BRASS, at: [0, 5.75, 0] }),
  ],
  tread: (i) => [
    plank(0.38, 0.1, 0.8, i, {
      ...DRIFTWOOD,
      color: i % 3 ? DRIFTWOOD.color : '#8f7460',
    }),
    ...[-0.3, 0.3].flatMap((z) =>
      [-0.1, 0.1].map((x) =>
        blob(0.018, 1, 0, { ...SLATE, at: [x, 0.052, z] }, 1),
      ),
    ),
  ],
  rail: { post: WHITEWASH, hand: ROPE },
  ledge: () => [
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x, i) =>
      plank(0.37, 0.11, 2.05 - Math.abs(x) * 0.75, i + 3, {
        ...DRIFTWOOD,
        at: [x, -0.2, 0],
      }),
    ),
    ...[-0.55, 0.55].map((x) =>
      limb(
        [
          [x, -0.25, 0.6],
          [x * 0.95, -0.7, -0.2],
          [x * 0.85, -1.2, -0.95],
        ],
        0.075,
        0.085,
        WHITEWASH,
      ),
    ),
    // Une traverse chevillée, une corde nouée aux deux bouts.
    plank(1.9, 0.09, 0.12, 8, { ...DRIFTWOOD, at: [0, -0.3, 0.6] }),
    ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) =>
      blob(
        0.03,
        1,
        0,
        { ...SLATE, at: [x, -0.14, 0.76 - Math.abs(x) * 0.3] },
        1,
      ),
    ),
    limb(
      [
        [-0.95, -0.24, 0.62],
        [-0.5, -0.42, 0.98],
        [0, -0.3, 1.06],
        [0.5, -0.45, 0.98],
        [0.95, -0.24, 0.62],
      ],
      0.026,
      0.026,
      ROPE,
    ),
    ...[-0.95, 0, 0.95].map((x) =>
      blob(
        0.055,
        3,
        0.1,
        { ...ROPE, at: [x, x ? -0.24 : -0.3, x ? 0.62 : 1.06] },
        2,
      ),
    ),
    // Une étoile de mer et des coquillages.
    ...ring(5, 0.13, 0.3).map(([x, y]) =>
      limb(
        [
          [0.5, -0.27, 0.93],
          [0.5 + x * 0.6, -0.27 + y * 0.6, 0.94],
          [0.5 + x, -0.27 + y, 0.92],
        ],
        0.036,
        0.014,
        { color: '#e0662f', top: '#ffb070' },
      ),
    ),
    ...[0, 1, 2].map((i) =>
      blob(
        0.05 - i * 0.008,
        i,
        0.05,
        {
          color: '#d8b8a8',
          top: '#fff6ee',
          at: [0.1 + i * 0.1, -0.23, 0.97 - i * 0.02],
          size: [1, 0.8, 0.7],
        },
        2,
      ),
    ),
    torus(0.2, 0.06, { ...CORAL, at: [-0.62, -0.46, 0.86] }),
    ...ring(4, 0.2, 0.4).map(([x, y, a]) =>
      box(0.07, 0.14, 0.14, {
        ...WHITEWASH,
        at: [-0.62 + x, -0.46 + y, 0.86],
        turn: [0, 0, a],
      }),
    ),
  ],
  lamp: (lit) => [
    drum(0.03, 0.045, 0.8, 10, { ...WHITEWASH, at: [0, 0.32, 0] }),
    drum(0.11, 0.09, 0.05, 12, { ...BRASS, at: [0, 0.72, 0] }),
    drum(0.085, 0.085, 0.2, 10, {
      ...(lit
        ? { ...LAMPLIGHT, glow: 1 }
        : { color: '#4a5a68', top: '#8fa3ad' }),
      at: [0, 0.84, 0],
    }),
    cone(0.14, 0.13, 14, { ...CORAL, at: [0, 1, 0] }),
    // La cage du fanal, sa boule, l'embase et une bague de cuivre.
    ...ring(5, 0.096).map(([x, z]) =>
      drum(0.009, 0.009, 0.21, 5, { ...BRASS, at: [x, 0.84, z] }),
    ),
    drum(0.13, 0.13, 0.025, 14, { ...BRASS, at: [0, 0.94, 0] }),
    blob(0.03, 1, 0, { ...BRASS, at: [0, 1.09, 0] }, 2),
    drum(0.07, 0.12, 0.08, 14, { ...SLATE, at: [0, -0.04, 0] }),
    drum(0.055, 0.055, 0.04, 12, { ...CORAL, at: [0, 0.4, 0] }),
    ...coil([0, 0.02, 0], 0.13).slice(0, 2),
  ],
  life: (top) => [
    { ...beams('tower-beam', top + 2.4, 19), fixture: true },
    motes(top, { color: '#ffffff', top: '#dff6ff', glow: 0.6 }, 0.035),
    ...[0.15, 0.42, 0.68, 0.93].map((k, i) =>
      circling(
        `tower-gull-${i}`,
        {
          body: { color: '#e6ebee', top: '#ffffff' },
          wing: { color: '#aebcc6', top: '#e8eef2' },
          beak: '#f0a030',
          tip: '#2b3038',
          belly: '#ffffff',
          span: 0.62,
        },
        {
          count: 3,
          radius: 5.2 + (i % 2),
          height: top * k,
          speed: 0.34,
          size: 1.25,
        },
      ),
    ),
  ],
  spire: (h, seed) => {
    const rows = Math.round(h / 0.95)
    const r = 0.95 + hash(seed, 1) * 0.4
    const [house, roof] = [COAT[seed % 6], seed % 2 ? CORAL : SLATE]
    return [
      // Une aiguille d'ardoise, une maison perchée dessus.
      ...Array.from({ length: rows }, (_, i) =>
        crag(r * (1.15 - (i / rows) * 0.4), seed + i, {
          ...SLATE,
          cracks: 2,
          detail: isFine() ? 7 : 3,
          at: [
            (hash(i, seed, 2) - 0.5) * 0.35,
            (i + 0.4) * 0.95,
            (hash(i, seed, 3) - 0.5) * 0.3,
          ],
          size: [1, 0.8, 1],
        }),
      ),
      drum(r * 0.92, r * 0.8, 0.22, 18, {
        color: '#6d9a6a',
        top: '#c9e6a0',
        at: [0, h + 0.18, 0],
      }),
      drum(0.36, 0.42, 1, 20, { ...house, at: [0, h + 0.75, 0] }),
      drum(0.38, 0.38, 0.1, 20, { ...WHITEWASH, at: [0, h + 1.28, 0] }),
      cone(0.52, 0.55, 20, { ...roof, at: [0, h + 1.6, 0] }),
      box(0.18, 0.24, 0.05, { ...LAMPLIGHT, at: [0.02, h + 0.85, 0.39] }),
    ]
  },
  cloud: { color: '#d5e6f2', top: '#ffffff', glow: 0.14 },
}
