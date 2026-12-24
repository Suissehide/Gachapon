// La Tour de Monolithe : des visages de pierre empilés jusqu'au ciel. Les
// runes s'y rallument, et un colosse veille au sommet.
import { crag, hewn } from '../../battle/grid/scenery/carving.ts'
import { type Actor, circling } from '../../battle/grid/scenery/life.ts'
import {
  blob,
  drum,
  foliage,
  fuse,
  isFine,
  limb,
  type Paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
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
  SPAN,
} from './kit.ts'

const DRY = { color: '#b98a34', top: '#f2d878' }
const LICHEN = { color: '#8a8a3a', top: '#dfd06a' }
const EMBER_LEAF = { color: '#c9451f', top: '#ffa63c' }
const GOLD_LEAF = { color: '#d98a1e', top: '#ffe06a' }
const BRONZE = { color: '#8f5a26', top: '#f0bd64' }

const COURSES = 4
const COURSE = SPAN / COURSES

/** Une assise de gros blocs, chacun un peu de travers. */
const course = (k: number, row: number) => {
  const n = 11
  const tint: Paint = row === 1 ? EARTH : TITAN
  return ring(n, 1).flatMap(([, , a], i) => {
    if (Math.cos(a) < BACK) {
      return []
    }
    const seed = k * 7 + row * 13 + i
    const out = (hash(seed, 1) - 0.5) * 0.14
    return hewn((TAU * RADIUS) / n - 0.05, COURSE - 0.05, 0.9, seed, {
      ...tint,
      color: hash(seed, 2) > 0.7 ? '#66594f' : tint.color,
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

const tablet = (k: number) => [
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

export const monolithTower: Architecture = {
  storey: (k) => [
    drum(RADIUS - 0.2, RADIUS - 0.2, SPAN, 24, {
      color: '#4f4038',
      at: [0, SPAN / 2, 0],
    }),
    ...Array.from({ length: COURSES }, (_, row) => course(k, row)).flat(),
    ...mount(
      k % 2
        ? tablet(k)
        : titanHead(1.12, k + 4).map((g) => g.translate(0, 0, 0.06)),
      LEFT_BAY.angle,
      LEFT_BAY.y,
    ),
    ...(k > 0
      ? mount(
          k % 2
            ? titanHead(1.02, k + 11).map((g) => g.translate(0, 0.1, 0.06))
            : tablet(k + 2),
          RIGHT_BAY.angle,
          RIGHT_BAY.y,
        )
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
  tread: (i) => [hewn(0.42, 0.16, 0.8, i + 2, i % 3 ? TITAN : EARTH)],
  rail: { post: BRONZE, hand: BRONZE },
  ledge: () => [
    hewn(1.95, 0.24, 1.75, 4, { ...TITAN, at: [0, -0.24, -0.05] }),
    hewn(1.4, 0.36, 1.2, 7, { ...EARTH, at: [0, -0.52, -0.35] }),
    hewn(0.95, 0.4, 0.8, 9, { ...TITAN, at: [0, -0.88, -0.65] }),
    ...glyph(3, 0.11, [-0.45, -0.24, 0.84]),
    ...glyph(1, 0.11, [0, -0.24, 0.84]),
    ...glyph(2, 0.11, [0.45, -0.24, 0.84]),
  ],
  lamp: (lit) => [
    hewn(0.22, 0.62, 0.2, 5, { ...TITAN, at: [0, 0.18, 0] }),
    drum(0.19, 0.1, 0.12, 12, { ...BRONZE, at: [0, 0.54, 0] }),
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
