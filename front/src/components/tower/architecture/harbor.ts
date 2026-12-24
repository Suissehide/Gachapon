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
import { arch, ring } from '../../battle/grid/scenery/props/shared.ts'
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
  ...ring(10, 0.57).map(([x, y]) =>
    blob(0.035, 1, 0, { ...SLATE, at: [x, 0.75 + y, 0.11] }, 1),
  ),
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
  ],
  life: (top) => [
    beams('tower-beam', top + 2.4, 19),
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
