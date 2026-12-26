// La Tour de Monolithe : des visages de pierre empilés jusqu'au ciel. Les
// runes s'y rallument, et un colosse veille au sommet.
import { type BufferGeometry, TorusGeometry } from 'three'

import { crag, hewn } from '../../battle/grid/scenery/carving.ts'
import { type Actor, circling } from '../../battle/grid/scenery/life.ts'
import {
  blade,
  blob,
  box,
  drum,
  foliage,
  fuse,
  isFine,
  limb,
  type Paint,
  paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
  candle,
  moss,
  tuft,
  vine,
} from '../../battle/grid/scenery/props/blockers/parts.ts'
import { BACK } from '../../battle/grid/scenery/props/forge.ts'
import {
  EARTH,
  glyph,
  RUNE,
  TITAN,
  titanHead,
} from '../../battle/grid/scenery/props/monolith.ts'
import { ring, TAU } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import {
  type Architecture,
  LEFT_BAY,
  motes,
  mount,
  RIGHT_BAY,
  rightOf,
  SPAN,
} from './kit.ts'
import { BRONZE, giantHand, gong, shrine, sunDisc } from './monolithParts.ts'

const DRY = { color: '#b98a34', top: '#f2d878' }
const LICHEN = { color: '#8a8a3a', top: '#dfd06a' }
const EMBER_LEAF = { color: '#c9451f', top: '#ffa63c' }
const GOLD_LEAF = { color: '#d98a1e', top: '#ffe06a' }

const COURSES = 4
const COURSE = SPAN / COURSES

const SAND = { color: '#a88452', top: '#f0d8a4', skin: 'stone' as const }
const DUSK = { color: '#6a5c72', top: '#cbb8cc', skin: 'stone' as const }
/** Les strates : la pierre d'un tronçon, celle de son filon, et où il passe. */
const STRATA: readonly (readonly [Paint, Paint, number])[] = [
  [TITAN, EARTH, 1],
  [SAND, TITAN, 3],
  [EARTH, SAND, 0],
  [DUSK, EARTH, 2],
]
const DARKER = ['#66594f', '#94713f', '#84452a', '#594d62']

/** Une assise de gros blocs, chacun un peu de travers. */
const course = (k: number, row: number) => {
  const n = 11
  const [stone, accent, at] = STRATA[k % STRATA.length]
  const tint: Paint = row === at ? accent : stone
  return ring(n, 1).flatMap(([, , a], i) => {
    if (Math.cos(a) < BACK) {
      return []
    }
    const seed = k * 7 + row * 13 + i
    const out = (hash(seed, 1) - 0.5) * 0.14
    return hewn((TAU * RADIUS) / n - 0.05, COURSE - 0.05, 0.9, seed, {
      ...tint,
      glow: 0.12,
      color: hash(seed, 2) > 0.7 ? DARKER[k % STRATA.length] : tint.color,
    })
      .rotateY((hash(seed, 3) - 0.5) * 0.05)
      .translate(0, 0, RADIUS - 0.4 + out)
      .rotateY(a + (row % 2) * (Math.PI / n))
      .translate(0, (row + 0.5) * COURSE, 0)
  })
}

/** Un petit érable cramponné au mur. */
const ledgeMaple = (p: Paint, seed: number) => [
  limb(
    [
      [0, 0, -0.1],
      [0.1, 0.25, 0.45],
      [0, 0.8, 0.7],
    ],
    0.13,
    0.06,
    { color: '#5d4030', top: '#8a6446' },
  ),
  ...ring(3, 0.42, seed).map(([x, z], i) =>
    foliage(0.42 + hash(i, seed) * 0.12, seed + i, 0.12, {
      ...p,
      at: [x, 1.02 + i * 0.1, 0.72 + z * 0.8],
      size: [1.15, 0.7, 1.1],
    }),
  ),
]

/** Une offrande au pied d'une stèle : des bougies, un bol, des galets. */
const offering = () => [
  hewn(1.05, 0.12, 0.42, 4, { ...EARTH, at: [0, -0.06, 0.2] }),
  ...candle(-0.36, 0, 0.26, 0.17),
  ...candle(-0.22, 0, 0.31, 0.1),
  ...candle(0.38, 0, 0.25, 0.13),
  drum(0.12, 0.07, 0.09, 16, { ...BRONZE, at: [0.12, 0.05, 0.3] }),
  blob(0.09, 1, 0, { ...RUNE, at: [0.12, 0.1, 0.3], size: [1, 0.4, 1] }, 2),
]

/** Une parure de bronze sur un visage de pierre : bandeau, anneaux, barbe. */
const regalia = (k: number, seed: number) => [
  box(1.02 * k, 0.1 * k, 0.09, { ...BRONZE, at: [0, 1.21 * k, 0.45 * k] }),
  ...[-0.42, -0.21, 0.21, 0.42].map((x) =>
    blob(0.035 * k, 1, 0, { ...RUNE, at: [x * k, 1.21 * k, 0.5 * k] }, 1),
  ),
  drum(0.12 * k, 0.12 * k, 0.07, 6, {
    ...BRONZE,
    flat: true,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 1.21 * k, 0.49 * k],
  }),
  ...[-1, 1].map((s) =>
    paint(new TorusGeometry(0.1 * k, 0.026 * k, 8, 18), {
      ...BRONZE,
      at: [s * 0.58 * k, 0.43 * k, 0.06 * k],
      turn: [0, s * 0.5, 0],
    }),
  ),
  // Une barbe de lichen sous le menton.
  ...Array.from({ length: isFine() ? 17 : 6 }, (_, i) => {
    const x = (i / (isFine() ? 16 : 5) - 0.5) * 0.7 * k
    return blade(
      [x, 0.2 * k, 0.49 * k],
      [
        x * 0.7,
        (-0.08 - hash(i, seed) * 0.12 - (0.35 - Math.abs(x / k)) * 0.45) * k,
        0.5 * k,
      ],
      0.1 * k,
      { ...LICHEN, tone: 0.8 + hash(i, seed, 2) * 0.4 },
    )
  }),
]

const tablet = (k: number) => [
  ...offering(),
  // Un cadre taillé, quatre clous de bronze, une lézarde moussue.
  ...[-0.47, 0.47].map((x) =>
    hewn(0.12, 1.42, 0.16, k + 9, { ...EARTH, at: [x, 0.76, 0.17] }),
  ),
  hewn(1.2, 0.16, 0.42, k + 5, { ...EARTH, at: [0, 1.53, 0.08] }),
  ...[-0.47, 0.47].flatMap((x) =>
    [0.16, 1.36].map((y) =>
      drum(0.055, 0.055, 0.05, 6, {
        ...BRONZE,
        flat: true,
        turn: [Math.PI / 2, 0, 0],
        at: [x, y, 0.27],
      }),
    ),
  ),
  paint(new TorusGeometry(0.45, 0.032, 8, 6), {
    ...BRONZE,
    at: [0, 0.8, 0.24],
    turn: [0, 0, Math.PI / 6],
  }),
  ...ring(6, 0.35, Math.PI / 6).map(([x, y]) =>
    blob(0.028, 1, 0, { ...RUNE, at: [x, 0.8 + y, 0.26] }, 1),
  ),
  ...moss([0.36, 1.62, 0.1], 0.17, k + 2, LICHEN),
  hewn(1.05, 1.5, 0.3, k + 3, { ...TITAN, at: [0, 0.75, 0.05] }),
  drum(0.42, 0.42, 0.08, 6, {
    ...BRONZE,
    flat: true,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0.8, 0.21],
  }),
  ...glyph(k, 0.24, [0, 0.8, 0.27]),
  ...glyph(k + 1, 0.075, [-0.36, 0.2, 0.22]),
  ...glyph(k + 2, 0.075, [0, 0.2, 0.22]),
  ...glyph(k + 3, 0.075, [0.36, 0.2, 0.22]),
]

const orbit = (top: number): Actor[] => {
  const stone = hewn(0.62, 0.9, 0.24, 3, TITAN)
  const mark = fuse(glyph(1, 0.22, [0, 0, 0.14]))
  return [
    {
      id: 'orbit',
      count: 9,
      parts: [{ geometry: stone }, { geometry: mark }],
      pose: (i, t, out) => {
        const a = (i / 9) * TAU + t * 0.14
        out.x = Math.sin(a) * 3.9
        out.z = Math.cos(a) * 3.3
        out.y = top + 2.6 + Math.sin(t * 0.8 + i * 1.7) * 0.2
        out.yaw = a
        out.roll = Math.sin(t * 0.5 + i) * 0.09
      },
    },
    {
      // Des blocs que la tour n'a jamais laissés tomber.
      id: 'drifting-block',
      count: 14,
      parts: [
        {
          geometry: crag(0.42, 5, {
            ...EARTH,
            cracks: 3,
            seam: { color: RUNE.top, glow: 0.8 },
            detail: 8,
          }),
        },
      ],
      pose: (i, t, out) => {
        const a = hash(i, 1) * TAU + t * 0.03
        const r = 4.9 + hash(i, 2) * 3.4
        out.x = Math.sin(a) * r
        out.z = Math.cos(a) * r * 0.55 - 1
        out.y = 3 + (i / 14) * top + Math.sin(t * 0.6 + i * 2) * 0.25
        out.yaw = t * 0.12 + i
        out.roll = Math.sin(t * 0.3 + i) * 0.3
        out.size = 0.55 + hash(i, 3) * 0.95
      },
    },
  ]
}

const mask = (k: number, size: number, seed: number) =>
  [...titanHead(size, seed), ...regalia(size, k)].map((g) =>
    g.translate(0, 0.02, 0.06),
  )
const LEFT_PIECES = [
  (k: number) => mask(k, 1.12, k + 4),
  () => gong(),
  (k: number) => shrine(k),
  (k: number) => tablet(k),
] as const
const RIGHT_PIECES = [
  (k: number) => tablet(k + 2),
  (k: number) => giantHand(k),
  (k: number) => sunDisc(k),
  (k: number) => mask(k + 5, 1.02, k + 11),
] as const

/** Ce qui court autour d'un tronçon : des runes, du bronze, des dents. */
const frieze = (k: number): BufferGeometry[] => {
  const y = COURSE * 2
  const around = (n: number, build: (i: number) => BufferGeometry[]) =>
    ring(n, 1, 0.1).flatMap(([, , a], i) =>
      Math.cos(a) < -0.2 ? [] : mount(build(i), a, y, RADIUS + 0.06),
    )
  switch (k % 3) {
    case 1:
      return [
        drum(RADIUS + 0.12, RADIUS + 0.12, 0.34, 48, {
          ...EARTH,
          at: [0, y, 0],
        }),
        ...[-0.2, 0.2].map((d) =>
          drum(RADIUS + 0.16, RADIUS + 0.16, 0.06, 48, {
            ...BRONZE,
            at: [0, y + d, 0],
          }),
        ),
        ...around(22, (i) => glyph(k + i, 0.095, [0, 0, 0.08])),
      ]
    case 2:
      return around(18, (i) => [
        hewn(0.44, 0.3, 0.42, k + i, {
          ...(i % 2 ? TITAN : EARTH),
          at: [0, 0, 0.06],
        }),
        drum(0.075, 0.075, 0.05, 6, {
          ...BRONZE,
          flat: true,
          turn: [Math.PI / 2, 0, 0],
          at: [0, 0, 0.28],
        }),
      ])
    default:
      return []
  }
}

export const monolithTower: Architecture = {
  storey: (k) => [
    drum(RADIUS - 0.2, RADIUS - 0.2, SPAN, 24, {
      color: '#4f4038',
      at: [0, SPAN / 2, 0],
    }),
    ...Array.from({ length: COURSES }, (_, row) => course(k, row)).flat(),
    ...frieze(k),
    ...mount(LEFT_PIECES[k % 4](k), LEFT_BAY.angle, LEFT_BAY.y),
    ...(k > 0
      ? mount(RIGHT_PIECES[rightOf(k)](k), RIGHT_BAY.angle, RIGHT_BAY.y)
      : []),
    ...mount(
      ledgeMaple(k % 2 ? GOLD_LEAF : EMBER_LEAF, k + 2),
      k % 2 ? 1.32 : -1.32,
      2.5,
    ),
    ...vine(
      Array.from({ length: 5 }, (_, i) => {
        const y = (i / 4) * SPAN
        const a = 1.02 + Math.sin(y * 1.5 + k) * 0.08
        const r = RADIUS + 0.12
        return [Math.sin(a) * r, y, Math.cos(a) * r] as const
      }),
      0.16,
      { color: '#a8481f', top: '#ffac48' },
    ),
    ...mount(moss([0, 0, 0], 0.26, k + 3, LICHEN), -0.95, 0.95, RADIUS + 0.08),
  ],
  porch: () => [
    ...ring(12, RADIUS + 0.75, 0.2).map(([x, z], i) =>
      crag(0.42 + hash(i, 3) * 0.28, i + 5, {
        ...(i % 3 ? TITAN : EARTH),
        detail: 8,
        at: [x, -0.08, z],
      }),
    ),
    // La bouche d'un géant sert de porte.
    ...mount(
      [
        ...titanHead(1.55, 6).map((g) => g.translate(0, 0.3, 0.02)),
        drum(0.34, 0.4, 0.7, 6, { color: '#1f1a1c', at: [0, 0.3, 0.55] }),
      ],
      0.42,
      -0.3,
      RADIUS + 0.05,
    ),
    ...tuft(-2.3, 2.5, DRY, 0),
    ...tuft(2.9, 2, DRY, 0),
  ],
  crown: () => [
    ...ring(10, RADIUS + 0.06).map(([x, z, a], i) =>
      hewn(1.5, 0.5, 0.9, i + 40, {
        ...EARTH,
        at: [x, 0.22, z],
        turn: [0, -a + Math.PI / 2, 0],
      }),
    ),
    // Le buste du veilleur.
    crag(1.75, 8, {
      ...TITAN,
      detail: isFine() ? 18 : 6,
      at: [0, 1.15, -0.25],
      size: [1.25, 0.8, 0.95],
    }),
    ...[-1, 1].flatMap((s) => [
      crag(0.98, 14 + s, {
        ...TITAN,
        detail: isFine() ? 13 : 5,
        at: [s * 2.15, 1.5, -0.1],
      }),
      hewn(0.8, 1.35, 0.85, 18 + s, {
        ...TITAN,
        at: [s * 2.35, 0.55, 0.55],
        turn: [-0.35, 0, s * 0.12],
      }),
      ...glyph(s + 2, 0.24, [s * 2.2, 1.55, 0.88]),
      ...moss([s * 2.2, 2.3, -0.1], 0.5, 4 + s, LICHEN),
    ]),
    hewn(1.1, 1, 0.5, 21, { ...TITAN, at: [0, 1.2, 1.2] }),
    ...glyph(1, 0.36, [0, 1.2, 1.47]),
    ...titanHead(2, 9).map((g) => g.rotateX(0.1).translate(0, 2.05, 0.1)),
    ...ledgeMaple(EMBER_LEAF, 3).map((g) =>
      g.scale(1.5, 1.5, 1.5).translate(-2.3, 2, -0.7),
    ),
    ...ledgeMaple(GOLD_LEAF, 6).map((g) =>
      g.scale(1.3, 1.3, 1.3).translate(2.35, 2.1, -0.7),
    ),
    ...moss([0.3, 4.75, 0], 0.55, 6, LICHEN),
  ],
  tread: (i) => [
    hewn(0.42, 0.16, 0.8, i + 2, i % 3 ? TITAN : EARTH),
    ...(i % 5 === 2 ? glyph(i, 0.07, [0, 0, 0.4]) : []),
    ...(i % 4 === 1 ? moss([0.1, 0.07, 0.28], 0.08, i, LICHEN) : []),
  ],
  rail: { post: BRONZE, hand: BRONZE },
  ledge: () => [
    hewn(1.95, 0.24, 1.75, 4, { ...TITAN, at: [0, -0.24, -0.05] }),
    hewn(1.4, 0.36, 1.2, 7, { ...EARTH, at: [0, -0.52, -0.35] }),
    hewn(0.95, 0.4, 0.8, 9, { ...TITAN, at: [0, -0.88, -0.65] }),
    // Des coins ferrés de bronze, du lichen, des lianes qui pendent.
    ...[-1, 1].flatMap((s) => [
      box(0.24, 0.27, 0.1, { ...BRONZE, at: [s * 0.88, -0.24, 0.79] }),
      box(0.1, 0.27, 0.28, { ...BRONZE, at: [s * 0.95, -0.24, 0.68] }),
      blob(0.035, 1, 0, { ...RUNE, at: [s * 0.88, -0.24, 0.85] }, 1),
    ]),
    box(1.5, 0.045, 0.05, { ...BRONZE, at: [0, -0.35, 0.82] }),
    ...moss([-0.6, -0.12, 0.72], 0.13, 5, LICHEN),
    ...vine(
      [
        [0.62, -0.3, 0.8],
        [0.66, -0.55, 0.84],
        [0.6, -0.85, 0.8],
      ],
      0.11,
      { color: '#a8481f', top: '#ffac48' },
    ),
    ...vine(
      [
        [-0.72, -0.3, 0.78],
        [-0.7, -0.5, 0.82],
        [-0.74, -0.68, 0.78],
      ],
      0.1,
      { color: '#a8481f', top: '#ffac48' },
    ),
    ...glyph(3, 0.11, [-0.45, -0.24, 0.84]),
    ...glyph(1, 0.11, [0, -0.24, 0.84]),
    ...glyph(2, 0.11, [0.45, -0.24, 0.84]),
  ],
  lamp: (lit) => [
    hewn(0.22, 0.62, 0.2, 5, { ...TITAN, at: [0, 0.18, 0] }),
    drum(0.19, 0.1, 0.12, 12, { ...BRONZE, at: [0, 0.54, 0] }),
    // Le socle, deux bagues, et les quatre griffes de la vasque.
    hewn(0.32, 0.12, 0.3, 8, { ...EARTH, at: [0, -0.06, 0] }),
    ...[0.08, 0.4].map((y) =>
      box(0.24, 0.045, 0.22, { ...BRONZE, at: [0, y, 0] }),
    ),
    ...ring(4, 1, 0.5).map(([x, z]) =>
      limb(
        [
          [x * 0.17, 0.58, z * 0.17],
          [x * 0.21, 0.72, z * 0.21],
          [x * 0.13, 0.88, z * 0.13],
        ],
        0.02,
        0.011,
        BRONZE,
      ),
    ),
    ...(lit ? glyph(2, 0.06, [0, 0.24, 0.11]) : []),
    blob(
      0.13,
      2,
      0.05,
      {
        ...(lit ? { ...RUNE, glow: 1 } : { color: '#5a4f48', top: '#8f8276' }),
        at: [0, 0.68, 0],
        size: [0.9, lit ? 1.5 : 0.7, 0.9],
      },
      3,
    ),
  ],
  life: (top) => [
    ...orbit(top),
    motes(top, { color: '#17c4b0', top: '#c9fff4', glow: 1 }, 0.045),
    ...[0.28, 0.72].map((k, i) =>
      circling(
        `tower-eagle-${i}`,
        {
          body: { color: '#5a3a26', top: '#9a6b42' },
          wing: { color: '#4a2f20', top: '#8a5c38' },
          beak: '#f0b43c',
          tip: '#2a1a14',
          belly: '#d9b98a',
          span: 0.78,
        },
        {
          count: 2,
          radius: 5.8,
          height: top * k,
          speed: 0.28,
          beat: 1.4,
          size: 1.45,
        },
      ),
    ),
  ],
  spire: (h, seed) => {
    const rows = Math.round(h / 1.1)
    const r = 0.95 + hash(seed, 1) * 0.35
    return [
      ...Array.from({ length: rows }, (_, i) =>
        crag(r * (1.1 - (i / rows) * 0.3), seed + i, {
          ...(i % 3 === 1 ? EARTH : TITAN),
          cracks: 2,
          detail: isFine() ? 8 : 3,
          at: [
            (hash(i, seed, 2) - 0.5) * 0.3,
            (i + 0.4) * 1.1,
            (hash(i, seed, 3) - 0.5) * 0.3,
          ],
          size: [1, 0.86, 1],
        }),
      ),
      ...ledgeMaple(seed % 2 ? GOLD_LEAF : EMBER_LEAF, seed).map((g) =>
        g.scale(1.7, 1.7, 1.7).translate(0, h, -0.6),
      ),
      ...(seed % 3 === 0
        ? titanHead(0.9, seed).map((g) => g.translate(0, h * 0.6, r * 0.75))
        : []),
    ]
  },
  cloud: { color: '#f0cfc0', top: '#fff6ea', glow: 0.14 },
}
