// Trône : une île de marbre au-dessus des nuages. Tout y est blanc et or, et
// le siège attend au sommet des marches.
import { type BufferGeometry, TorusGeometry } from 'three'

import { hewn } from '../carving.ts'
import { circling } from '../life.ts'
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
  pillar,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import type { At } from './blockers/parts.ts'
import {
  arch,
  blades,
  boulder,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  petals,
  ring,
  TAU,
} from './shared.ts'

const MARBLE = { color: '#c3bcd0', top: '#ffffff' }
const GOLD = { color: '#c98a24', top: '#ffe593', glow: 0.14 }
const ROYAL = { color: '#4a3a9c', top: '#9f8cf0' }
const FLAME = { color: '#ffb23d', top: '#fff3c0', glow: 0.9 }

const hoop = (r: number, w: number, at: At, turn: At = [0, 0, 0]) =>
  paint(new TorusGeometry(r, w, 8, isFine() ? 40 : 14), { ...GOLD, at, turn })

/** Une colonne de marbre, cerclée d'or, un braséro ou un aigle au sommet. */
const goldColumn = (h: number, lit: boolean): PropModel =>
  model(h + 0.8, [
    box(0.72, 0.16, 0.72, { ...MARBLE, at: [0, 0.04, 0] }),
    drum(0.3, 0.34, 0.12, 24, { ...GOLD, at: [0, 0.18, 0] }),
    pillar(0.2, 0.25, h, { ...MARBLE, at: [0, 0.24 + h / 2, 0] }),
    drum(0.235, 0.235, 0.07, 24, { ...GOLD, at: [0, 0.24 + h * 0.3, 0] }),
    drum(0.36, 0.2, 0.2, 24, { ...GOLD, at: [0, h + 0.32, 0] }),
    box(0.66, 0.1, 0.66, { ...MARBLE, at: [0, h + 0.46, 0] }),
    ...(lit
      ? [
          drum(0.27, 0.12, 0.16, 20, { ...GOLD, at: [0, h + 0.58, 0] }),
          blob(0.17, 2, 0.08, {
            ...FLAME,
            at: [0, h + 0.78, 0],
            size: [1, 1.45, 1],
          }),
        ]
      : [
          blob(0.2, 1, 0, { ...GOLD, at: [0, h + 0.7, 0] }, 4),
          hoop(0.3, 0.02, [0, h + 0.7, 0], [1.2, 0.3, 0]),
        ]),
  ])

/** Un arbre d'or, au tronc clair. */
const goldenTree = (seed: number): PropModel =>
  model(
    2.5,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.08, 0.6, 0],
          [-0.03, 1.4, 0],
        ],
        0.15,
        0.08,
        { color: '#a89cb0', top: '#f2ecf4' },
      ),
      ...ring(4, 0.48, seed).map(([x, z], i) =>
        foliage(0.42, seed + i, 0.1, {
          color: '#e8961c',
          top: '#ffe04f',
          at: [x, 1.5 + (i % 2) * 0.18, z],
        }),
      ),
      foliage(0.55, seed + 6, 0.1, {
        color: '#e8961c',
        top: '#ffec7a',
        at: [0, 1.98, 0],
      }),
    ],
    true,
  )

const urn = (): PropModel =>
  model(0.85, [
    box(0.42, 0.12, 0.42, { ...MARBLE, at: [0, 0.02, 0] }),
    drum(0.08, 0.15, 0.12, 18, { ...GOLD, at: [0, 0.13, 0] }),
    drum(0.27, 0.1, 0.26, 24, { ...MARBLE, at: [0, 0.31, 0] }),
    drum(0.3, 0.28, 0.06, 24, { ...GOLD, at: [0, 0.46, 0] }),
    foliage(0.25, 3, 0.12, {
      color: '#5c8f5a',
      top: '#bfe08a',
      at: [0, 0.52, 0],
      size: [1.1, 0.7, 1.1],
    }),
    ...ring(6, 0.17).flatMap(([x, z], i) =>
      petals([x, 0.66, z], 0.07, i % 2 ? '#ffffff' : '#c9b6ff', '#ffd75e'),
    ),
  ])

const balustrade = (): PropModel =>
  model(0.6, [
    box(1.6, 0.09, 0.26, { ...MARBLE, at: [0, 0.03, 0] }),
    box(1.6, 0.08, 0.22, { ...MARBLE, at: [0, 0.5, 0] }),
    ...[-0.6, -0.36, -0.12, 0.12, 0.36, 0.6].flatMap((x) => [
      drum(0.035, 0.065, 0.2, 12, { ...MARBLE, at: [x, 0.17, 0] }),
      drum(0.06, 0.035, 0.18, 12, { ...MARBLE, at: [x, 0.36, 0] }),
    ]),
    ...[-0.82, 0.82].flatMap((x) => [
      box(0.24, 0.62, 0.28, { ...MARBLE, at: [x, 0.27, 0] }),
      blob(0.11, 1, 0, { ...GOLD, at: [x, 0.68, 0] }, 3),
    ]),
  ])

/** Une aile sculptée : trois rangs de plumes dorées. */
export const wing = (side: 1 | -1, long: number): BufferGeometry[] =>
  [0, 1, 2].flatMap((row) =>
    Array.from({ length: 8 - row }, (_, i) => {
      const t = i / 7
      const root: At = [
        side * (0.06 + t * long * 0.42),
        0.12 + t * long * 0.42,
        row * 0.035,
      ]
      const a = 0.25 + t * 0.95
      const reach = long * (0.95 - row * 0.27) * (0.62 + t * 0.4)
      return blade(
        root,
        [
          root[0] + side * Math.cos(a) * reach * 0.75,
          root[1] + Math.sin(a) * reach - 0.1,
          root[2] - 0.05,
        ],
        0.27,
        { ...(row === 1 ? MARBLE : GOLD), tone: 0.86 + (i % 2) * 0.18 },
      )
    }),
  )

const throneHall = (): PropModel => {
  const steps = [2.1, 1.75, 1.4, 1.08]
  const top = steps.length * 0.24
  return model(
    5.2,
    [
      ...steps.map((r, i) =>
        drum(r, r + 0.05, 0.24, 40, { ...MARBLE, at: [0, i * 0.24 + 0.02, 0] }),
      ),
      ...steps.map((r, i) =>
        hoop(r + 0.01, 0.022, [0, i * 0.24 + 0.13, 0], [Math.PI / 2, 0, 0]),
      ),
      // Le tapis descend les marches.
      ...steps.map((r, i) =>
        box(0.62, 0.03, 0.42, {
          ...ROYAL,
          at: [0, i * 0.24 + 0.155, r - 0.16],
        }),
      ),
      ...steps.map((r, i) =>
        box(0.62, 0.25, 0.03, {
          ...ROYAL,
          at: [0, i * 0.24 + 0.03, r + 0.05],
        }),
      ),
      box(0.62, 0.03, 1, { ...ROYAL, at: [0, top - 0.08, 0.5] }),
      // Le siège.
      ...[
        box(0.82, 0.34, 0.62, { ...MARBLE, at: [0, 0.17, 0] }),
        box(0.66, 0.1, 0.52, { ...ROYAL, at: [0, 0.38, 0.04] }),
        arch(0.86, 1.65, 0.16, { ...GOLD, at: [0, 0.3, -0.27] }),
        arch(0.62, 1.32, 0.12, { ...ROYAL, at: [0, 0.36, -0.2] }),
        ...[-1, 1].flatMap((s) => [
          box(0.14, 0.34, 0.6, { ...GOLD, at: [s * 0.42, 0.5, 0.02] }),
          blob(0.1, 1, 0, { ...GOLD, at: [s * 0.42, 0.68, 0.3] }, 3),
          drum(0.05, 0.06, 1.3, 14, { ...MARBLE, at: [s * 0.5, 0.95, -0.28] }),
          blob(0.085, 1, 0, { ...GOLD, at: [s * 0.5, 1.66, -0.28] }, 3),
          ...wing(s as 1 | -1, 1.05).map((g) =>
            g.translate(s * 0.34, 0.75, -0.4),
          ),
        ]),
        // La couronne au-dessus du dossier.
        ...ring(7, 0.15).map(([x, z]) =>
          cone(0.045, 0.2, 6, { ...GOLD, at: [x, 2.18, z - 0.27] }),
        ),
        drum(0.17, 0.16, 0.09, 24, { ...GOLD, at: [0, 2.06, -0.27] }),
        blob(
          0.075,
          1,
          0,
          {
            color: '#6a4be0',
            top: '#e2d6ff',
            glow: 0.6,
            at: [0, 1.74, -0.13],
          },
          3,
        ),
      ].map((g) => g.translate(0, top - 0.1, -0.25)),
      // Six colonnes portent un anneau ouvert sur le ciel.
      ...ring(6, 1.6, Math.PI / 6).flatMap(([x, z]) => [
        box(0.42, 0.14, 0.42, { ...MARBLE, at: [x, 0.42, z] }),
        pillar(0.12, 0.15, 2.35, { ...MARBLE, at: [x, 1.65, z] }),
        drum(0.23, 0.13, 0.16, 20, { ...GOLD, at: [x, 2.88, z] }),
        blob(0.13, 1, 0, { ...GOLD, at: [x, 3.28, z] }, 4),
      ]),
      ...[
        [1.6, 0.1, 3.02],
        [1.6, 0.075, 3.13],
      ].map(([r, w, y], i) =>
        paint(new TorusGeometry(r, w, 10, isFine() ? 64 : 20), {
          ...(i ? GOLD : MARBLE),
          at: [0, y, 0],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      // Le soleil derrière le dossier : un disque, et ses rayons alternés.
      ...[
        drum(0.62, 0.62, 0.08, 40, { ...GOLD, turn: [Math.PI / 2, 0, 0] }),
        hoop(0.66, 0.05, [0, 0, 0.02]),
        ...Array.from({ length: 20 }, (_, i) => {
          const long = i % 2 ? 0.34 : 0.56
          return cone(0.075, long, 4, {
            ...GOLD,
            glow: 0.3,
            flat: true,
            at: [0, 0.72 + long / 2, 0],
            size: [1, 1, 0.5],
          }).rotateZ((i / 20) * TAU)
        }),
      ].map((g) => g.translate(0, top + 1.75, -0.85)),
    ],
    false,
    [
      circling(
        'dove',
        {
          body: { color: '#e9e4da', top: '#ffffff' },
          wing: { color: '#dfe6ee', top: '#ffffff' },
          beak: '#e58a24',
          tip: '#c4cfdb',
          belly: '#ffffff',
        },
        { count: 5, radius: 2.5, height: 3.4, speed: 0.4 },
      ),
    ],
  )
}

/** Une île volante : un bloc de marbre, ses racines de roche, un arbre d'or. */
export const isle = (): BufferGeometry[] => [
  cone(0.6, 0.95, 9, {
    color: '#8c84a8',
    top: '#cfc8dc',
    at: [0, -0.5, 0],
    turn: [Math.PI, 0, 0],
  }),
  drum(0.62, 0.55, 0.16, 18, {
    color: '#b9b0cc',
    top: '#ffffff',
    cap: '#a8cf78',
    at: [0, 0.02, 0],
  }),
  limb(
    [
      [0.1, 0.05, 0],
      [0.15, 0.3, 0],
      [0.08, 0.55, 0],
    ],
    0.05,
    0.03,
    { color: '#a89cb0', top: '#f2ecf4' },
  ),
  foliage(0.27, 3, 0.1, {
    color: '#e8961c',
    top: '#ffe04f',
    at: [0.08, 0.68, 0],
  }),
  ...[0, 1, 2].map((i) =>
    hewn(0.14, 0.12, 0.13, i, {
      ...MARBLE,
      at: [-0.3 + i * 0.1, 0.14, 0.25 - hash(i, 2) * 0.4],
    }),
  ),
]

export const throne = (): PropSet => ({
  tall: [
    goldColumn(1.7, true),
    goldColumn(2.1, false),
    goldenTree(2),
    goldenTree(6),
    goldenTree(9),
  ],
  low: [
    urn(),
    balustrade(),
    boulder(5, '#a9a2ba', '#ffffff', '#b5d884'),
    boulder(8, '#a9a2ba', '#ffffff'),
  ],
  cover: [
    pebbles('#b9b2c8', '#ffffff'),
    model(
      0.25,
      blades(6, 0.24, 0.13, 0.028, { color: '#7aa860', top: '#e6f09c' }),
      true,
    ),
  ],
  landmark: throneHall(),
})
