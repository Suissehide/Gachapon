// Sanctuaire : un jardin de temple au printemps. Cerisiers, bambous, pierres
// levées une à une, et une pagode qui domine l'étang aux carpes.
import type { BufferGeometry } from 'three'

import { hewn, plank } from '../carving.ts'
import {
  blade,
  blob,
  box,
  drum,
  foliage,
  isFine,
  limb,
  type Paint,
  rock,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import { type At, moss } from './blockers/parts.ts'
import {
  blades,
  boulder,
  bridge,
  lilies,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  petals,
  reeds,
  ring,
} from './shared.ts'

const RED = { color: '#a82f28', top: '#ec6a4c' }
const TILE = { color: '#34495a', top: '#7f9cab' }
const WALL = { color: '#dccfb2', top: '#fff8e6' }
const STONE = { color: '#7f8179', top: '#cfd0c2' }
const BARK = { color: '#4a332c', top: '#86604e' }
const GOLD = { color: '#c98a24', top: '#ffe08a', glow: 0.12 }
const LIT = { color: '#ffb04a', top: '#ffedb0', glow: 0.75 }
const MOSS = '#8aa551'

/** Un cerisier étalé, en nuages de fleurs superposés. */
const cherry = (seed: number, p: Paint): PropModel =>
  model(
    2.7,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.16, 0.5, 0.05],
          [-0.06, 1.05, 0],
          [0.1, 1.6, 0.03],
        ],
        0.17,
        0.08,
        BARK,
      ),
      ...ring(4, 1, seed).map(([x, z], i) =>
        limb(
          [
            [0.02, 0.85 + i * 0.16, 0],
            [x * 0.45, 1.25 + i * 0.12, z * 0.45],
            [x * 0.9, 1.5 + i * 0.16, z * 0.9],
          ],
          0.08,
          0.03,
          BARK,
        ),
      ),
      ...ring(4, 0.85, seed).map(([x, z], i) =>
        foliage(0.44 + (i % 2) * 0.08, seed + i, 0.12, {
          ...p,
          at: [x, 1.62 + i * 0.17, z],
          size: [1.25, 0.62, 1.25],
        }),
      ),
      foliage(0.56, seed + 7, 0.12, {
        ...p,
        at: [0.08, 2.28, 0],
        size: [1.2, 0.66, 1.2],
      }),
    ],
    true,
  )

/** Un bosquet de bambous : des chaumes à nœuds, un feuillage en lames. */
const bamboo = (seed: number): PropModel =>
  model(
    2.9,
    ring(5, 0.26, seed).flatMap(([x, z], k) => {
      const h = 2.1 + hash(k, seed) * 0.75
      const bend = 0.14 + hash(k, seed, 2) * 0.14
      const at = (t: number): At => [
        x + x * t * t * bend * 5,
        t * h - 0.1,
        z + z * t * t * bend * 5,
      ]
      const n = isFine() ? 13 : 6
      return [
        limb(
          [at(0), at(0.35), at(0.7), at(1)],
          0.05,
          0.022,
          { color: '#5f9440', top: '#c0d870' },
          isFine() ? 8 : 0,
        ),
        ...Array.from({ length: n }, (_, i) => {
          const t = 0.42 + (i / n) * 0.58
          const a = i * 2.4 + k
          const [px, py, pz] = at(t)
          const long = 0.36 + hash(i, k) * 0.16
          return blade(
            [px, py, pz],
            [
              px + Math.cos(a) * long,
              py - 0.04 + hash(i, k, 2) * 0.16,
              pz + Math.sin(a) * long,
            ],
            isFine() ? 0.1 : 0.18,
            {
              color: '#4f8f3f',
              top: '#b5dc6a',
              tone: 0.82 + hash(i, k, 3) * 0.35,
            },
          )
        }),
      ]
    }),
    true,
  )

/** Un toit de temple : deux pentes douces, aux coins relevés. */
export const eaves = (
  w: number,
  y: number,
  h: number,
  p: Paint = TILE,
): BufferGeometry[] => {
  const half = w / 2
  const n = isFine() ? 11 : 5
  const under = { color: p.color, tone: 0.75, flat: true }
  // Deux troncs de pyramide sous les tuiles bouchent le jour aux arêtes.
  const lining = [
    drum(half * 0.95, half * 1.32, h * 0.34, 4, {
      ...under,
      at: [0, y + h * 0.14, 0],
      turn: [0, Math.PI / 4, 0],
    }),
    drum(half * 0.4, half * 0.95, h * 0.66, 4, {
      ...under,
      at: [0, y + h * 0.64, 0],
      turn: [0, Math.PI / 4, 0],
    }),
  ]
  const slopes = [0, 1, 2, 3].flatMap((side) => {
    const turn = (side * Math.PI) / 2
    return [
      // Les tuiles canal, du faîte à l'égout.
      ...Array.from({ length: n }, (_, i) => {
        const u = ((i + 0.5) / n) * 2 - 1
        const lift = Math.abs(u) ** 3 * h * 0.42
        return limb(
          [
            [u * half * 0.3, y + h, half * 0.3],
            [u * half * 0.68, y + h * 0.34 + lift * 0.4, half * 0.68],
            [u * half, y + lift, half],
          ],
          (half / n) * 0.62,
          (half / n) * 1.12,
          p,
        ).rotateY(turn)
      }),
      // La sablière rouge, et l'arêtier qui se termine en pointe dorée.
      limb(
        [
          [-half * 0.94, y + h * 0.36, half * 0.94],
          [-half * 0.45, y - 0.03, half * 0.94],
          [half * 0.45, y - 0.03, half * 0.94],
          [half * 0.94, y + h * 0.36, half * 0.94],
        ],
        0.045,
        0.045,
        RED,
      ).rotateY(turn),
      limb(
        [
          [half * 0.3, y + h * 1.03, half * 0.3],
          [half * 0.7, y + h * 0.5, half * 0.7],
          [half * 1.02, y + h * 0.5, half * 1.02],
          [half * 1.12, y + h * 0.72, half * 1.12],
        ],
        0.055,
        0.02,
        { color: p.color, top: p.color },
      ).rotateY(turn),
      blob(
        0.04,
        1,
        0,
        {
          ...GOLD,
          at: [half * 1.12, y + h * 0.74, half * 1.12],
        },
        2,
      ).rotateY(turn),
    ]
  })
  return [...lining, ...slopes]
}

const pagoda = (): PropModel => {
  const floors = [
    { y: 0.42, w: 1.75, h: 0.82 },
    { y: 1.72, w: 1.35, h: 0.66 },
    { y: 2.8, w: 0.98, h: 0.54 },
  ]
  const room = ({ y, w, h }: (typeof floors)[number], k: number) => {
    const half = w / 2
    return [
      box(w * 0.92, h, w * 0.92, { ...WALL, at: [0, y + h / 2, 0] }),
      ...[0, 1, 2, 3].flatMap((side) =>
        [
          ...[-1, -0.36, 0.36, 1].map((u) =>
            drum(0.055, 0.055, h, 12, {
              ...RED,
              at: [u * half * 0.95, y + h / 2, half * 0.95],
            }),
          ),
          box(w * 1.02, 0.07, 0.08, {
            ...RED,
            at: [0, y + h - 0.05, half * 0.95],
          }),
          box(w * 1.02, 0.07, 0.08, { ...RED, at: [0, y + 0.06, half * 0.95] }),
          // Les cloisons de papier, éclairées de l'intérieur.
          box(w * 0.3, h * 0.72, 0.04, {
            ...LIT,
            glow: 0.5,
            at: [0, y + h * 0.45, half * 0.93],
          }),
          ...[-1, 0, 1].map((i) =>
            box(0.018, h * 0.72, 0.03, {
              color: '#5b3527',
              at: [i * w * 0.09, y + h * 0.45, half * 0.95],
            }),
          ),
          ...[0.28, 0.45, 0.62].map((t) =>
            box(w * 0.3, 0.018, 0.03, {
              color: '#5b3527',
              at: [0, y + h * t, half * 0.95],
            }),
          ),
          // Le garde-corps de l'étage.
          ...(k
            ? [
                box(w * 1.3, 0.035, 0.035, {
                  ...RED,
                  at: [0, y + 0.23, half * 1.28],
                }),
                ...[-1, -0.5, 0, 0.5, 1].map((u) =>
                  box(0.035, 0.24, 0.035, {
                    ...RED,
                    at: [u * half * 1.28, y + 0.12, half * 1.28],
                  }),
                ),
              ]
            : []),
        ].map((g) => g.rotateY((side * Math.PI) / 2)),
      ),
      ...eaves(w * 1.62, y + h, 0.4),
      ...[-1, 1].flatMap((s) =>
        paperLantern([s * w * 0.72, y + h - 0.02, w * 0.72], 0.09),
      ),
    ]
  }
  return model(5.1, [
    // Le soubassement et son escalier.
    ...[0, 1, 2, 3].flatMap((side) =>
      Array.from({ length: 5 }, (_, i) =>
        hewn(0.52, 0.42, 0.3, i + side * 5, {
          ...STONE,
          at: [-1.08 + i * 0.54, 0.1, 1.2],
        }).rotateY((side * Math.PI) / 2),
      ),
    ),
    box(2.4, 0.4, 2.4, { ...STONE, at: [0, 0.12, 0] }),
    ...[0, 1, 2].map((i) =>
      hewn(0.95, 0.14, 0.26, i + 30, {
        ...STONE,
        at: [0, 0.26 - i * 0.14, 1.45 + i * 0.22],
      }),
    ),
    ...floors.flatMap(room),
    // La flèche et ses neuf anneaux.
    drum(0.03, 0.045, 1.05, 10, { ...GOLD, at: [0, 4.2, 0] }),
    ...Array.from({ length: 6 }, (_, i) =>
      drum(0.13 - i * 0.012, 0.13 - i * 0.012, 0.035, 18, {
        ...GOLD,
        at: [0, 4.0 + i * 0.1, 0],
      }),
    ),
    blob(
      0.075,
      1,
      0,
      { ...GOLD, glow: 0.4, at: [0, 4.75, 0], size: [1, 1.4, 1] },
      3,
    ),
    ...torii(1.35, 1.25).map((g) => g.translate(0, -0.1, 2.35)),
    ...moss([-1.1, 0.3, 1.25], 0.16, 3),
    ...moss([1.18, 0.3, 0.9], 0.14, 5),
  ])
}

/** Un portique : deux piliers, un linteau courbe, la corde sacrée. */
export const torii = (w: number, h: number): BufferGeometry[] => {
  const half = w / 2
  return [
    ...[-1, 1].flatMap((s) => [
      limb(
        [
          [s * half * 1.06, 0, 0],
          [s * half * 1.02, h * 0.5, 0],
          [s * half * 0.97, h, 0],
        ],
        0.085,
        0.07,
        RED,
      ),
      drum(0.11, 0.13, 0.16, 16, {
        color: '#26272d',
        top: '#5d5f66',
        at: [s * half * 1.06, 0.06, 0],
      }),
    ]),
    plank(w * 1.2, 0.1, 0.09, 3, { ...RED, at: [0, h * 0.76, 0] }),
    limb(
      [
        [-half * 1.5, h * 1.13, 0],
        [-half * 0.7, h * 1.02, 0],
        [half * 0.7, h * 1.02, 0],
        [half * 1.5, h * 1.13, 0],
      ],
      0.085,
      0.085,
      RED,
    ),
    limb(
      [
        [-half * 1.58, h * 1.23, 0],
        [-half * 0.7, h * 1.11, 0],
        [half * 0.7, h * 1.11, 0],
        [half * 1.58, h * 1.23, 0],
      ],
      0.075,
      0.075,
      TILE,
    ),
    box(0.16, h * 0.2, 0.07, { ...GOLD, at: [0, h * 0.89, 0.03] }),
    // La corde et ses papiers pliés.
    limb(
      [
        [-half * 0.95, h * 0.7, 0.08],
        [0, h * 0.58, 0.1],
        [half * 0.95, h * 0.7, 0.08],
      ],
      0.035,
      0.035,
      { color: '#c9a85c', top: '#f6e3a4' },
      9,
    ),
    ...[-0.5, 0, 0.5].flatMap((u) =>
      [0, 1, 2].map((i) =>
        box(0.065, 0.075, 0.012, {
          color: '#ffffff',
          at: [
            u * w * 0.62 + (i % 2) * 0.035,
            h * (0.55 + u * u * 0.18) - i * 0.07,
            0.12,
          ],
          turn: [0, 0, 0.25],
        }),
      ),
    ),
  ]
}

/** Une lanterne de papier, suspendue. */
const paperLantern = ([x, y, z]: At, r: number): BufferGeometry[] => [
  drum(0.008, 0.008, 0.12, 5, { color: '#2b2420', at: [x, y - 0.04, z] }),
  blob(r, 1, 0, { ...LIT, at: [x, y - 0.1 - r, z], size: [1, 1.25, 1] }, 3),
  ...[-1, 1].map((s) =>
    drum(r * 0.5, r * 0.5, 0.03, 12, {
      color: '#2b2420',
      at: [x, y - 0.1 - r + s * r * 1.2, z],
    }),
  ),
]

/** Une lanterne de pierre moussue, sa petite flamme derrière les ajours. */
const stoneLantern = (): PropModel =>
  model(1.05, [
    drum(0.22, 0.26, 0.12, 6, { ...STONE, flat: true, at: [0, 0.02, 0] }),
    drum(0.085, 0.11, 0.4, 14, { ...STONE, at: [0, 0.27, 0] }),
    drum(0.2, 0.12, 0.09, 6, { ...STONE, flat: true, at: [0, 0.51, 0] }),
    drum(0.1, 0.1, 0.2, 6, { ...LIT, flat: true, at: [0, 0.65, 0] }),
    ...ring(6, 0.13).map(([x, z, a]) =>
      box(0.05, 0.2, 0.04, {
        ...STONE,
        at: [x, 0.65, z],
        turn: [0, Math.PI / 2 - a, 0],
      }),
    ),
    drum(0.07, 0.3, 0.14, 6, {
      ...STONE,
      cap: MOSS,
      flat: true,
      at: [0, 0.82, 0],
    }),
    blob(0.06, 1, 0, { ...STONE, at: [0, 0.94, 0], size: [1, 1.4, 1] }, 2),
  ])

/** Trois pierres et leur sable ratissé, une azalée au pied. */
const zenStones = (): PropModel =>
  model(0.75, [
    rock(0.34, 3, {
      ...STONE,
      cap: MOSS,
      at: [0, 0.22, 0],
      size: [0.8, 1.4, 0.7],
    }),
    rock(0.24, 6, {
      ...STONE,
      cap: MOSS,
      at: [0.4, 0.08, 0.12],
      size: [1.2, 0.8, 1],
    }),
    rock(0.17, 9, { ...STONE, at: [-0.34, 0.05, 0.2] }),
    foliage(0.2, 4, 0.12, {
      color: '#4d8038',
      top: '#a5cc5c',
      at: [0.12, 0.1, 0.38],
      size: [1.3, 0.8, 1],
    }),
  ])

const azalea = (tint: string, light: string): PropModel =>
  model(
    0.5,
    [
      foliage(0.3, 5, 0.1, {
        color: '#3f7434',
        top: '#8fbf55',
        at: [0, 0.14, 0],
        size: [1.25, 0.85, 1.15],
      }),
      ...Array.from({ length: isFine() ? 9 : 5 }, (_, i) => {
        const a = i * 2.4
        const r = 0.3 * Math.sqrt((i + 0.5) / 9)
        return petals(
          [Math.cos(a) * r, 0.4 - r * 0.45, Math.sin(a) * r],
          0.065,
          tint,
          light,
        )
      }).flat(),
    ],
    true,
  )

export const sanctuary = (): PropSet => ({
  tall: [
    cherry(1, { color: '#d77f9e', top: '#ffe1ea' }),
    cherry(4, { color: '#e59ab2', top: '#fff0f3' }),
    cherry(8, { color: '#c0392f', top: '#ff9a5c' }),
    bamboo(2),
    bamboo(6),
  ],
  low: [
    stoneLantern(),
    zenStones(),
    azalea('#e0567f', '#ffe58a'),
    azalea('#f4f0f0', '#ffd75e'),
    boulder(7, STONE.color, STONE.top, MOSS),
  ],
  cover: [
    model(
      0.25,
      blades(6, 0.24, 0.12, 0.028, { color: '#5b9440', top: '#c3dc74' }),
      true,
    ),
    pebbles('#8d8f86', '#deddcf'),
    // Des pétales tombés.
    model(
      0.04,
      ring(5, 0.18).map(([x, z], i) =>
        blade([x, 0.02, z], [x + 0.06, 0.025, z + (i % 2) * 0.05], 0.06, {
          color: '#ffc4d4',
        }),
      ),
    ),
  ],
  shore: [reeds('#5b9440', '#c3dc74', '#b98a5a'), zenStones()],
  afloat: [lilies('#3f8a55', '#9fd47c', '#ff9ec0')],
  bridge: bridge(RED, false),
  landmark: pagoda(),
})
