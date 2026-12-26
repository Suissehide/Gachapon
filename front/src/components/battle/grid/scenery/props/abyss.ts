// Abysses : le fond de la mer. Du sable bleu, des forêts d'algues, des coraux
// qui luisent, et une épave que plus personne ne cherche.
import { type BufferGeometry, TorusGeometry } from 'three'

import { plank } from '../carving.ts'
import type { Actor } from '../life.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
  paint,
  rock,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, rubble } from './blockers/parts.ts'
import {
  boulder,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  ring,
} from './shared.ts'

const HULL = { color: '#3d3a3f', top: '#8d8272', cap: '#4f8f86' }
const REEF = { color: '#3a4c6e', top: '#7f9bb5' }
const GLOW = { color: '#21c7c9', top: '#d2fff4', glow: 0.65 }

/** Une laminaire : une tige souple, des rubans par paires. */
const kelp = (seed: number, h: number, p: Paint): PropModel =>
  model(
    h,
    ring(3, 0.16, seed).flatMap(([x, z], k) => {
      const tall = h * (0.7 + k * 0.15)
      const at = (t: number): At => [
        x + Math.sin(t * 4 + k * 2 + seed) * 0.13,
        t * tall - 0.1,
        z + Math.cos(t * 3 + k + seed) * 0.13,
      ]
      const n = isFine() ? 15 : 7
      return [
        limb([at(0), at(0.33), at(0.66), at(1)], 0.03, 0.012, p),
        ...Array.from({ length: n }, (_, i) => {
          const t = 0.1 + (i / n) * 0.9
          const a = i * 2.4 + seed
          const long = 0.42 * (1.1 - t * 0.6)
          const [px, py, pz] = at(t)
          return blade(
            [px, py, pz],
            [
              px + Math.cos(a) * long,
              py + long * 0.75,
              pz + Math.sin(a) * long,
            ],
            isFine() ? 0.13 : 0.22,
            { ...p, tone: 0.8 + hash(i, seed) * 0.4 },
          )
        }),
      ]
    }),
    true,
  )

/** Des éponges-tubes, ouvertes au sommet. */
const tubes = (p: Paint): PropModel =>
  model(1.2, [
    ...(
      [
        [0, 0, 1, 0.15],
        [0.27, 0.08, 0.7, 0.12],
        [-0.22, 0.14, 0.82, 0.12],
        [0.06, -0.26, 0.55, 0.1],
        [0.08, 0.29, 0.42, 0.09],
      ] as const
    ).flatMap(([x, z, h, r]) => [
      limb(
        [
          [x * 0.5, -0.1, z * 0.5],
          [x * 0.9, h * 0.5, z * 0.9],
          [x * 1.25, h, z * 1.25],
        ],
        r * 0.7,
        r,
        p,
      ),
      paint(new TorusGeometry(r * 0.86, r * 0.24, 7, isFine() ? 18 : 8), {
        ...p,
        color: p.top ?? p.color,
        at: [x * 1.25, h, z * 1.25],
        turn: [Math.PI / 2, 0, 0],
      }),
      drum(r * 0.76, r * 0.76, 0.02, 12, {
        color: '#1b2440',
        at: [x * 1.25, h + 0.005, z * 1.25],
      }),
    ]),
  ])

/** Une gorgone : un éventail de branches dans un plan. */
const seaFan = (p: Paint): PropModel => {
  const grow = (
    [x, y]: readonly [number, number],
    a: number,
    long: number,
    r: number,
    depth: number,
  ): BufferGeometry[] => {
    const to = [x + Math.sin(a) * long, y + Math.cos(a) * long] as const
    return [
      limb(
        [
          [x, y, 0],
          [(x + to[0]) / 2, (y + to[1]) / 2, 0.02],
          [to[0], to[1], 0],
        ],
        r,
        r * 0.7,
        p,
      ),
      ...(depth
        ? [-0.5, 0.05, 0.55].flatMap((turn) =>
            grow(to, a + turn, long * 0.72, r * 0.68, depth - 1),
          )
        : []),
    ]
  }
  return {
    ...model(1.1, grow([0, -0.08], 0, 0.42, 0.05, isFine() ? 3 : 2)),
    faces: true,
  }
}

const anemone = (p: Paint): PropModel =>
  model(
    0.45,
    [
      drum(0.2, 0.25, 0.2, 18, {
        color: '#5b3a6e',
        top: p.color,
        at: [0, 0.08, 0],
      }),
      ...[0.18, 0.1].flatMap((r, k) =>
        ring(isFine() ? 13 - k * 4 : 7, r, k).map(([x, z], i) =>
          limb(
            [
              [x * 0.8, 0.16, z * 0.8],
              [x * 1.35, 0.32, z * 1.35],
              [x * (1.5 + (i % 2) * 0.25), 0.46 + k * 0.05, z * 1.6],
            ],
            0.03,
            0.018,
            p,
          ),
        ),
      ),
    ],
    true,
  )

const starfish = (): PropModel =>
  model(0.08, [
    ...ring(5, 0.08).map(([x, z, a]) =>
      cone(0.05, 0.18, 5, {
        color: '#d9567a',
        top: '#ffb0a0',
        at: [x, 0.03, z],
        turn: [Math.PI / 2, 0, a - Math.PI / 2],
        size: [1, 1, 0.5],
      }),
    ),
  ])

/** L'épave d'un galion, couchée, sa coque ouverte sur ses membrures. */
const wreck = (): PropModel => {
  const L = 2.5
  // La demi-largeur et la quille, le long de la coque.
  const beam = (u: number) => 0.95 * (1 - Math.abs(u) ** 2.6 * 0.86)
  const keel = (u: number) => 0.02 + Math.abs(u) ** 3 * 0.5
  const rail = (u: number) => 1.25 + u * u * 0.5 + Math.max(0, u - 0.4) * 0.7
  const side = (u: number, t: number, s: number): At => [
    u * L,
    keel(u) + (rail(u) - keel(u)) * t,
    s * beam(u) * Math.sin(Math.min(1, t * 1.35) * (Math.PI / 2)) ** 0.8,
  ]
  const ROWS = 7
  const STEP = isFine() ? 9 : 5
  const strakes = [-1, 1].flatMap((s) =>
    Array.from({ length: ROWS }, (_, row) =>
      Array.from({ length: STEP }, (_, i) => {
        const [u0, u1] = [i, i + 1].map((k) => -1 + (k / STEP) * 2)
        // Le flanc tourné vers nous est crevé au milieu.
        if (s > 0 && row > 1 && row < 6 && Math.abs(u0 + 0.12) < 0.36) {
          return []
        }
        if (hash(i, row, s + 4) < 0.07) {
          return []
        }
        const t = (row + 0.5) / ROWS
        const [a, b] = [side(u0, t, s), side(u1, t, s)]
        const d = b.map((v, k) => v - a[k])
        const long = Math.hypot(...d)
        return [
          plank(long * 1.02, 0.2, 0.05, i + row * 9, {
            ...HULL,
            cap: undefined,
            at: [0, 1, 2].map((k) => (a[k] + b[k]) / 2) as unknown as At,
            turn: [
              s * (0.75 - t * 0.7),
              -Math.atan2(d[2], d[0]),
              Math.atan2(d[1], Math.hypot(d[0], d[2])),
            ],
          }),
        ]
      }).flat(),
    ).flat(),
  )
  const ribs = Array.from({ length: 9 }, (_, i) => {
    const u = -0.8 + i * 0.2
    return [-1, 1].map((s) =>
      limb(
        [side(u, 0, s), side(u, 0.35, s), side(u, 0.7, s), side(u, 1.12, s)],
        0.06,
        0.045,
        { color: '#2f2b30', top: '#756a5c' },
      ),
    )
  }).flat()
  const lean = (g: BufferGeometry) =>
    g.rotateX(0.32).rotateZ(-0.1).translate(0, -0.35, 0)
  return model(
    4.2,
    [
      ...[
        ...strakes,
        ...ribs,
        // Le pont qui reste, à l'arrière, et le château.
        ...Array.from({ length: 7 }, (_, i) =>
          plank(0.9, 0.05, 0.22, i, {
            ...HULL,
            at: [1.65, 1.35, -0.66 + i * 0.22],
          }),
        ),
        box(0.1, 0.75, 1.35, { ...HULL, at: [1.24, 1.1, 0] }),
        box(0.9, 0.08, 1.4, { ...HULL, at: [1.95, 1.85, 0] }),
        ...[-0.42, 0, 0.42].map((z) =>
          box(0.13, 0.3, 0.24, { ...GLOW, glow: 0.4, at: [1.2, 1.2, z] }),
        ),
        // Le grand mât, brisé, sa hune et des haubans.
        limb(
          [
            [0.15, 0.3, 0],
            [0.05, 1.8, 0.02],
            [-0.15, 3.2, 0.1],
          ],
          0.12,
          0.08,
          HULL,
        ),
        drum(0.34, 0.26, 0.2, 16, { ...HULL, at: [-0.1, 2.75, 0.07] }),
        limb(
          [
            [-0.1, 2.35, -1],
            [-0.08, 2.4, 0.05],
            [-0.05, 2.2, 1.15],
          ],
          0.05,
          0.04,
          HULL,
        ),
        // Une voile en loques.
        ...Array.from({ length: 9 }, (_, i) =>
          blade(
            [-0.08, 2.32, -0.9 + i * 0.22],
            [0.05, 1.35 + hash(i, 4) * 0.6, -0.9 + i * 0.225],
            0.3,
            { color: '#5f7f88', top: '#b9cfc6', tone: 0.8 + (i % 2) * 0.2 },
          ),
        ),
        limb(
          [
            [-2.35, 1.5, 0],
            [-2.9, 1.85, 0],
            [-3.4, 2.05, 0],
          ],
          0.08,
          0.04,
          HULL,
        ),
        ...[-1, 1].map((s) =>
          limb(
            [
              [-0.1, 2.7, 0.07],
              [-0.6, 1.95, s * 0.55],
              [-1.1, 1.3, s * 0.85],
            ],
            0.012,
            0.012,
            { color: '#8a8064' },
          ),
        ),
      ].map(lean),
      // Ce que la mer a posé dessus et autour.
      tubes({ color: '#c7477e', top: '#ff9fb0' })
        .geometry.scale(0.6, 0.6, 0.6)
        .translate(-1.5, 0.85, 0.85),
      seaFan({ color: '#c98a2e', top: '#ffe28a' })
        .geometry.scale(0.7, 0.7, 0.7)
        .translate(1.9, 1.35, 0.6),
      ...ring(9, 1, 0.4).map(([x, z], i) =>
        blob(
          0.6,
          i,
          0.06,
          {
            color: '#4f7f9f',
            top: '#a7cdd0',
            at: [x * 2.2, -0.32, z * 1.2],
            size: [1.3, 0.45, 1],
          },
          3,
        ),
      ),
      ...rubble(REEF, 7, 2),
    ],
    false,
    [school('bream', ['#e8a13a', '#fff0b0'], 9, 1.9, 2.3)],
  )
}

/** Un banc de petits poissons, qui tourne autour d'un point. */
const school = (
  id: string,
  [color, top]: [string, string],
  count: number,
  radius: number,
  height: number,
): Actor => ({
  id,
  count,
  parts: [{ geometry: fish(color, top) }],
  pose: (i, t, out) => {
    const a = -t * 0.42 + i * 0.24 + Math.sin(i * 7) * 0.12
    const r = radius * (0.85 + hash(i, 3) * 0.35)
    out.x = Math.cos(a) * r
    out.z = Math.sin(a) * r
    out.y = height + (hash(i, 5) - 0.5) * 0.8 + Math.sin(t * 0.9 + i) * 0.08
    out.yaw = Math.PI - a + Math.sin(t * 9 + i) * 0.14
    out.roll = Math.sin(t * 9 + i) * 0.05
    out.size = 0.8 + hash(i, 6) * 0.4
  },
})

export const fish = (color: string, top: string): BufferGeometry =>
  model(0.2, [
    blob(0.11, 1, 0, { color, top, size: [0.5, 0.85, 1.6] }, 3),
    ...[-1, 1].flatMap((s) => [
      blade([0, 0, -0.14], [0, s * 0.11, -0.29], 0.1, { color: top }),
      blade([s * 0.04, -0.01, 0.04], [s * 0.13, -0.05, -0.05], 0.07, {
        color: top,
      }),
      blob(0.019, 1, 0, { color: '#10131f', at: [s * 0.045, 0.02, 0.12] }, 1),
    ]),
    blade([0, 0.08, 0.05], [0, 0.17, -0.09], 0.05, { color: top }),
  ]).geometry

/** Un piton rocheux colonisé, avec ses coraux qui luisent. */
const spire = (seed: number): PropModel =>
  model(1.9, [
    rock(0.5, seed, { ...REEF, at: [0, 0.2, 0], size: [1, 1.1, 1] }),
    rock(0.38, seed + 2, { ...REEF, at: [0.06, 0.85, 0], size: [1, 1.3, 1] }),
    rock(0.26, seed + 5, { ...REEF, at: [0, 1.42, 0.04], size: [1, 1.5, 1] }),
    ...ring(7, 1, seed).map(([x, z], i) => {
      const y = 0.25 + i * 0.2
      const out = 0.5 - i * 0.035
      return limb(
        [
          [x * out * 0.7, y, z * out * 0.7],
          [x * out * 1.15, y + 0.12, z * out * 1.15],
          [x * out * 1.2, y + 0.3, z * out * 1.2],
        ],
        0.045,
        0.03,
        i % 2 ? GLOW : { color: '#b04a8c', top: '#ff9fd0' },
      )
    }),
  ])

export const abyss = (): PropSet => ({
  tall: [
    kelp(1, 2.5, { color: '#1f6f5c', top: '#8fd17a' }),
    kelp(4, 2.1, { color: '#2a7a4c', top: '#bfd96a' }),
    kelp(7, 2.8, { color: '#1c5f6a', top: '#6fcfa8' }),
    spire(3),
  ],
  low: [
    tubes({ color: '#8a48b8', top: '#e0a6ff' }),
    tubes({ color: '#d0673a', top: '#ffc27a' }),
    seaFan({ color: '#c23a68', top: '#ff9a9f' }),
    seaFan({ color: '#c98a2e', top: '#ffe28a' }),
    anemone({ color: '#2fa8b8', top: '#c9fff0', glow: 0.3 }),
    boulder(4, '#3a4c6e', '#86a2ba', '#4f9a94'),
  ],
  cover: [
    pebbles('#5f7f9a', '#c2d8d6'),
    starfish(),
    model(
      0.3,
      ring(5, 0.05).map(([x, z], i) =>
        blade([x, 0, z], [x * 2.4, 0.28 + (i % 3) * 0.07, z * 2.4], 0.06, {
          color: '#2f8a6a',
          top: '#a5dc86',
        }),
      ),
      true,
    ),
  ],
  landmark: wreck(),
})
