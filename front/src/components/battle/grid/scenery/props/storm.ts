// Tempête : une lande d'ardoise battue par la pluie. Tout penche du même
// côté, et la tour attire la foudre au lieu de la craindre.
import { type BufferGeometry, TorusGeometry } from 'three'

import { crag, hewn, plank } from '../carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  foliage,
  isFine,
  limb,
  paint,
  rock,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, moss, rubble } from './blockers/parts.ts'
import {
  arch,
  blades,
  boulder,
  bridge,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
  TAU,
} from './shared.ts'

const SLATE = { color: '#4a5361', top: '#a4b0bb' }
const WET = { color: '#363d49', top: '#7f8c99' }
const BARK = { color: '#3a3431', top: '#7d7068' }
const NEEDLE = { color: '#23483f', top: '#76a07c' }
const IRON = { color: '#2b3038', top: '#7c8792' }
const COPPER = { color: '#2f7f74', top: '#8fd4bd' }
/** Ce que la foudre a laissé. */
const VOLT = { color: '#3fa4ff', top: '#e6fbff', glow: 0.8 }
const MOSS = '#6f8a5c'

/** Un pin que le vent a couché : tout le feuillage fuit d'un côté. */
const flagPine = (seed: number, h: number): PropModel => {
  const lean = (y: number): number => (y / h) ** 1.7 * 0.75
  return model(
    h + 0.3,
    [
      limb(
        [
          [0, -0.12, 0],
          [lean(h * 0.4), h * 0.4, 0.02],
          [lean(h * 0.75), h * 0.75, -0.02],
          [lean(h), h, 0],
        ],
        0.16,
        0.04,
        BARK,
      ),
      ...Array.from({ length: 5 }, (_, i) => {
        const y = h * (0.42 + i * 0.14)
        const long = 0.75 - i * 0.1
        const swing = (hash(i, seed) - 0.5) * 0.7
        return [
          limb(
            [
              [lean(y), y, 0],
              [lean(y) + long * 0.5, y + 0.08, swing * 0.5],
              [lean(y) + long, y + 0.06, swing],
            ],
            0.05,
            0.02,
            BARK,
          ),
          foliage(0.34 - i * 0.03, seed + i, 0.12, {
            ...NEEDLE,
            at: [lean(y) + long * 0.75, y + 0.12, swing * 0.8],
            size: [1.75, 0.5, 1.05],
          }),
        ]
      }).flat(),
      // Des chicots nus, au vent.
      ...[0.34, 0.52, 0.66].map((t, i) =>
        limb(
          [
            [lean(h * t), h * t, 0],
            [lean(h * t) - 0.16, h * t + 0.05, 0.05 * (i - 1)],
            [lean(h * t) - 0.28, h * t + 0.02, 0.08 * (i - 1)],
          ],
          0.03,
          0.008,
          BARK,
        ),
      ),
    ],
    true,
  )
}

/** Des aiguilles d'ardoise, dressées et penchées. */
const fangs = (seed: number): PropModel =>
  model(2.2, [
    ...ring(5, 0.36, seed).map(([x, z], i) => {
      const h = 1 + hash(i, seed) * 1.1
      return rock(0.32, seed + i, {
        ...SLATE,
        cap: i % 2 ? MOSS : undefined,
        at: [x, h * 0.36, z],
        size: [0.75, h * 1.5, 0.62],
        turn: [z * 0.3, i, -0.2 - x * 0.3],
      })
    }),
    boulder(seed, WET.color, WET.top).geometry.scale(0.7, 0.6, 0.7),
  ])

/** Un arbre foudroyé, encore parcouru d'étincelles. */
const struck = (): PropModel =>
  model(1.9, [
    limb(
      [
        [0, -0.1, 0],
        [0.05, 0.6, 0],
        [0.02, 1.05, 0],
      ],
      0.2,
      0.15,
      { color: '#231f20', top: '#5a504c' },
    ),
    ...[-1, 1].map((s) =>
      limb(
        [
          [s * 0.05, 0.95, 0],
          [s * 0.22, 1.4, 0.03],
          [s * 0.3 + 0.1, 1.85, 0],
        ],
        0.11,
        0.02,
        { color: '#231f20', top: '#5a504c' },
      ),
    ),
    ...ring(4, 1, 0.6).map(([x, z], i) =>
      limb(
        [
          [0, 0.6 + i * 0.12, 0],
          [x * 0.3, 0.85 + i * 0.1, z * 0.3],
          [x * 0.52, 1.15 + i * 0.1, z * 0.52],
        ],
        0.05,
        0.01,
        { color: '#231f20', top: '#5a504c' },
      ),
    ),
    limb(
      [
        [0.02, 1.25, 0.1],
        [-0.05, 0.95, 0.16],
        [0.07, 0.6, 0.19],
        [0, 0.2, 0.21],
      ],
      0.028,
      0.02,
      VOLT,
    ),
  ])

const menhir = (): PropModel => ({
  ...model(1.15, [
    hewn(0.42, 1.15, 0.26, 7, {
      ...SLATE,
      cap: MOSS,
      at: [0, 0.48, 0],
      turn: [0, 0, -0.07],
    }),
    // Trois runes en éclair, l'une sous l'autre.
    ...[0.84, 0.6, 0.36].map((y, i) =>
      limb(
        [
          [0.06, y + 0.09, 0.135],
          [-0.03, y + 0.01, 0.14],
          [0.045, y, 0.14],
          [-0.04, y - 0.09, 0.135],
        ],
        0.015,
        0.012,
        { ...VOLT, glow: 0.55 - i * 0.1 },
      ),
    ),
    ...rubble(SLATE, 5, 0.36).map((g) => g.translate(0, -0.13, 0)),
  ]),
  faces: true,
})

const heather = (): PropModel =>
  model(
    0.35,
    [
      foliage(0.24, 3, 0.15, {
        color: '#4a5a4a',
        top: '#8a93a0',
        at: [0, 0.08, 0],
        size: [1.4, 0.7, 1.1],
      }),
      ...ring(isFine() ? 16 : 7, 0.2).map(([x, z], i) =>
        blob(
          0.035,
          i,
          0,
          {
            color: '#7a5a9c',
            top: '#c9a6dd',
            at: [x * (0.5 + hash(i, 2)), 0.24 - hash(i, 3) * 0.06, z],
          },
          1,
        ),
      ),
    ],
    true,
  )

/** Un éclair : une ligne brisée, qui se divise. */
export const bolt = (seed: number, h: number): BufferGeometry[] => {
  const crackle = (from: At, to: At, n: number, k: number): At[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n
      const off = i > 0 && i < n ? 0.75 : 0
      return [
        from[0] + (to[0] - from[0]) * t + (hash(i, k) - 0.5) * off,
        from[1] + (to[1] - from[1]) * t,
        from[2] + (to[2] - from[2]) * t + (hash(i, k, 2) - 0.5) * off,
      ]
    })
  const strand = (points: At[], r: number) =>
    points.slice(1).map((to, i) => {
      const from = points[i]
      const mid = from.map((v, k) => (v + to[k]) / 2) as unknown as At
      return limb([from, mid, to], r, r * 0.8, {
        color: '#9fd8ff',
        top: '#ffffff',
        glow: 1,
      })
    })
  const main = crackle([0, 0, 0], [0.6, h, -0.6], 9, seed)
  return [
    ...strand(main, 0.045),
    ...[3, 5, 6].flatMap((i, k) => {
      const [x, y, z] = main[i]
      return strand(
        crackle(
          [x, y, z],
          [x + (k % 2 ? 1 : -1) * 0.9, y - 0.95, z + 0.4],
          4,
          seed + k + 5,
        ),
        0.02,
      )
    }),
  ]
}

/** La tour de guet, sa flèche de cuivre, et le paratonnerre qui crépite. */
const watchtower = (): PropModel => {
  const R = (y: number) => 0.92 - y * 0.085
  const courses = Array.from({ length: isFine() ? 12 : 6 }, (_, row) => {
    const step = isFine() ? 0.27 : 0.54
    const y = row * step
    const n = 13
    return Array.from({ length: n }, (_, i) => {
      const a = ((i + (row % 2) * 0.5) / n) * TAU
      // La brèche : des pierres manquent, en haut, côté vent.
      if (row > 9 && Math.sin(a + 0.8) > 0.72) {
        return []
      }
      return [
        hewn(((TAU * R(y)) / n) * 0.98, step * 0.96, 0.24, i + row * 13, {
          color: hash(i, row) > 0.6 ? '#59626f' : SLATE.color,
          top: hash(i, row) > 0.6 ? '#b6c0c8' : SLATE.top,
        })
          .translate(0, y + step / 2 - 0.1, R(y))
          .rotateY(a),
      ]
    }).flat()
  }).flat()
  const top = 3.2
  const slit = (a: number, y: number) =>
    [
      arch(0.3, 0.56, 0.1, { ...WET, at: [0, -0.06, 0] }),
      arch(0.17, 0.42, 0.13, { ...VOLT, glow: 0.45, at: [0, 0, 0] }),
    ].map((g) => g.translate(0, y, R(y) + 0.1).rotateY(a))
  return model(
    5.4,
    [
      drum(0.62, 0.85, 3.2, 24, { ...WET, at: [0, 1.5, 0] }),
      ...courses,
      // L'encorbellement et ses créneaux.
      ...Array.from({ length: 12 }, (_, i) =>
        [
          hewn(0.2, 0.3, 0.32, i, { ...WET, at: [0, top - 0.12, 0.76] }),
          hewn(0.42, 0.16, 0.36, i + 4, {
            ...SLATE,
            at: [0, top + 0.08, 0.84],
          }),
          ...(i % 2
            ? [
                hewn(0.3, 0.3, 0.22, i + 9, {
                  ...SLATE,
                  at: [0, top + 0.3, 0.88],
                }),
              ]
            : []),
        ].map((g) => g.rotateY((i / 12) * TAU)),
      ).flat(),
      drum(0.86, 0.86, 0.08, 24, { ...WET, at: [0, top + 0.12, 0] }),
      // Le toit de cuivre vert-de-gris, sur quatre poteaux.
      ...ring(6, 0.56).map(([x, z]) =>
        drum(0.045, 0.045, 0.75, 8, { ...BARK, at: [x, top + 0.5, z] }),
      ),
      ...Array.from(
        { length: isFine() ? 16 : 8 },
        (_, i, n = isFine() ? 16 : 8) =>
          cone(0.19, 1.05, 4, {
            ...COPPER,
            flat: true,
            size: [1, 1, 0.3],
            at: [0, 0, 0],
            turn: [-0.62, 0, 0],
          })
            .translate(0, top + 1.3, 0.42)
            .rotateY((i / n) * TAU),
      ),
      cone(0.78, 1.0, 16, { ...COPPER, at: [0, top + 1.32, 0] }),
      // Le paratonnerre : tige, anneaux, boule vive.
      drum(0.022, 0.035, 1, 10, { ...IRON, at: [0, top + 2.1, 0] }),
      ...[0, 1, 2].map((i) =>
        paint(
          new TorusGeometry(0.16 - i * 0.035, 0.018, 7, isFine() ? 24 : 10),
          {
            ...IRON,
            at: [0, top + 1.95 + i * 0.16, 0],
            turn: [Math.PI / 2, 0, 0],
          },
        ),
      ),
      blob(0.09, 1, 0, { ...VOLT, at: [0, top + 2.62, 0] }, 3),
      // Une lueur bleue dans la salle haute.
      blob(0.24, 2, 0.05, { ...VOLT, glow: 0.5, at: [0, top + 0.48, 0] }, 3),
      ...[0, 1.5, -1.35].flatMap((a, i) => slit(a, 1.35 + i * 0.45)),
      // La porte et son câble qui descend au sol.
      arch(0.72, 1.02, 0.14, { ...WET, at: [0, -0.12, 0.98] }),
      ...[-1.5, -0.5, 0.5, 1.5].map((k, i) =>
        plank(0.13, i % 3 ? 0.84 : 0.7, 0.06, i, {
          color: '#51392b',
          top: '#8a6a4e',
          at: [k * 0.135, i % 3 ? 0.31 : 0.24, 1.06],
        }),
      ),
      ...[0.12, 0.5].map((y) =>
        box(0.5, 0.045, 0.03, { ...IRON, at: [0, y, 1.1] }),
      ),
      limb(
        [
          [0.5, top + 1.1, 0.5],
          [0.72, top, 0.72],
          [0.66, 1.6, 0.7],
          [0.85, 0, 0.9],
          [1.5, -0.2, 1.3],
        ],
        0.025,
        0.025,
        COPPER,
      ),
      // Une bannière déchirée, couchée par le vent.
      limb(
        [
          [-0.75, top + 0.2, 0.45],
          [-0.8, top + 0.8, 0.48],
          [-0.84, top + 1.4, 0.5],
        ],
        0.025,
        0.02,
        BARK,
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        blade(
          [-0.83, top + 1.35 - i * 0.09, 0.5],
          [-0.1 + (i % 2) * 0.2, top + 1.42 - i * 0.12, 0.85],
          0.16,
          { color: '#7a2f3a', top: '#d0656a', tone: 0.8 + (i % 2) * 0.2 },
        ),
      ),
      ...rubble(SLATE, 11, 1.35),
      ...[0, 1, 2].map((i) =>
        crag(0.42 - i * 0.07, i + 4, {
          ...SLATE,
          cap: MOSS,
          at: [Math.cos(i * 2 + 2.4) * 1.5, 0, Math.sin(i * 2 + 2.4) * 1.4],
        }),
      ),
      ...moss([0.65, 0.35, 0.75], 0.18, 2),
      ...moss([-0.8, 0.9, 0.35], 0.16, 7),
    ],
    false,
    [
      {
        id: 'bolt',
        count: 2,
        parts: [{ geometry: model(1, bolt(4, 6)).geometry }],
        pose: (i, t, out) => {
          // Un coup bref de temps à autre ; il ne clignote pas, et le décor
          // figé (animations réduites) n'en montre aucun.
          const u = (t + 3 + i * 6.5) % 13
          out.y = top + 2.62
          out.yaw = Math.floor((t + 3 + i * 6.5) / 13) * 2.4 + i
          out.size = u < 0.32 ? 1 : 0
        },
      },
    ],
  )
}

export const storm = (): PropSet => ({
  tall: [
    flagPine(2, 2.3),
    flagPine(5, 1.9),
    flagPine(8, 2.7),
    fangs(3),
    struck(),
  ],
  low: [
    boulder(4, WET.color, SLATE.top, MOSS),
    boulder(9, WET.color, SLATE.top),
    boulder(12, WET.color, SLATE.top, MOSS),
    menhir(),
    heather(),
    heather(),
    heather(),
  ],
  cover: [
    model(
      0.3,
      blades(6, 0.34, 0.2, 0.028, { color: '#4a6257', top: '#a3b39a' }),
      true,
    ),
    pebbles('#4a5361', '#a4b0bb'),
  ],
  shore: [reeds('#4a6257', '#a3b39a', '#7a6552')],
  bridge: bridge({ ...SLATE, cap: MOSS }, true),
  landmark: watchtower(),
})
