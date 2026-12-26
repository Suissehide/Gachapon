// Obstacles de la prairie et de la neige.
import { type BufferGeometry, TorusGeometry } from 'three'

import { barkAt, bole, crag, gem } from '../../carving.ts'
import { blade, blob, box, cone, drum, limb, paint } from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { BARK, model, petals, ring, TAU } from '../shared.ts'
import {
  type At,
  facing,
  fern,
  GRASS,
  moss,
  mushroom,
  rubble,
  tuft,
  vine,
} from './parts.ts'

// ── Prairie ──────────────────────────────────────────────────────────────────

const WOOD = { color: '#5d4030', top: '#a07a52' }
/** Le bois de bout, de l'aubier au cœur. */
const RINGS = ['#e8c48c', '#b58450', '#dfb67c', '#a87643', '#d3a46a', '#8f6238']
/** Une coupe de tronc et ses cernes, posée à plat. */
const cut = (r: number, y: number): BufferGeometry[] => [
  ...RINGS.map((color, i) =>
    drum(r * (1 - i * 0.155), r * (1 - i * 0.155), 0.03, 26, {
      color,
      at: [0.012 * i, y + i * 0.006, 0.008 * i],
    }),
  ),
  // Les fentes de séchage.
  ...[0.4, 2.3, 4.4].map((a) =>
    box(r * 0.6, 0.012, 0.014, {
      color: '#5b3a22',
      at: [Math.cos(a) * r * 0.5, y + 0.05, -Math.sin(a) * r * 0.5],
      turn: [0, a, 0],
    }),
  ),
]

/** Un bloc erratique fendu, colonisé par la mousse et les fougères. */
export const mossyRock = () => {
  const p = { color: '#6f6a62', top: '#d2cabb', cap: '#8aa95a' }
  return model(1.9, [
    crag(0.76, 11, {
      ...p,
      cracks: 4,
      at: [-0.08, 0.62, -0.06],
      size: [1.02, 1.05, 0.92],
    }),
    crag(0.46, 24, {
      ...p,
      at: [-0.12, 1.34, -0.1],
      size: [1.12, 0.78, 1],
    }),
    crag(0.42, 14, { ...p, at: [0.44, 0.4, 0.26], size: [0.85, 1.1, 0.85] }),
    crag(0.27, 9, { ...p, at: [-0.44, 0.26, 0.42] }),
    ...moss([-0.16, 1.66, -0.08], 0.27, 3),
    ...moss([-0.5, 1.02, 0.18], 0.2, 5),
    ...moss([0.46, 0.86, 0.26], 0.2, 7),
    ...moss([-0.44, 0.5, 0.44], 0.14, 8),
    ...fern([0.08, 0.14, 0.66], 0.36, GRASS),
    ...fern([-0.68, 0.14, 0.12], 0.3, { color: '#3f7d3a', top: '#8fc457' }),
    ...tuft(0.62, -0.24),
    ...tuft(-0.1, -0.08, GRASS, 1.7),
    ...petals([0.52, 0.98, 0.3], 0.1, '#ff9fb8', '#ffd35a'),
    ...petals([0.38, 1, 0.16], 0.08, '#fff4e0', '#ffd35a'),
    ...petals([-0.3, 0.3, 0.68], 0.08, '#b9a4ff', '#ffe58a'),
    ...mushroom([0.3, 0.13, 0.64], 0.075, { color: '#b98a4f', top: '#edc98d' }),
    ...rubble(p, 8, 0.74),
  ])
}

/** Une souche géante, sa cognée plantée, des champignons en étagère. */
export const stump = () => {
  const bark = barkAt(13, 2)
  const flare = (t: number, a: number) =>
    0.47 +
    0.17 * (1 - t) ** 3 * (1 + 0.8 * Math.cos(a * 5 + 0.6)) +
    0.05 * (1 - t)
  const wood = { color: '#4d3425', top: '#9a7049' }
  const steel = { color: '#7b8590', top: '#dfe6ea' }
  const axe = [
    limb(
      [
        [0, 0, 0],
        [0.05, 0.4, 0],
        [0, 0.82, 0],
      ],
      0.038,
      0.045,
      { color: '#8a5a33', top: '#d6a468' },
    ),
    box(0.17, 0.17, 0.09, { ...steel, at: [-0.02, 0.04, 0] }),
    box(0.16, 0.24, 0.05, { ...steel, at: [-0.15, 0.02, 0] }),
    box(0.04, 0.3, 0.02, { color: '#f4f8fa', at: [-0.24, 0.01, 0] }),
  ].map((g) => g.rotateZ(-0.62).rotateY(0.5).translate(0.1, 1.3, 0.05))
  return facing(
    model(1.7, [
      bole(
        [
          [0, 0.1, 0],
          [0, 0.7, 0],
          [0, 1.2, 0],
        ],
        {
          sides: 96,
          rings: 30,
          radius: (t, a) => flare(t, a) + bark(t, a) * 0.055,
          shade: (t, a) => 0.5 + bark(t, a) * 0.62,
          // L'écorce éclatée dépasse de la coupe.
          rim: (a) => 0.05 + hash(Math.floor((a / TAU) * 15), 4) * 0.2,
        },
        wood,
      ),
      ...cut(0.47, 1.21),
      ...axe,
      ...ring(6, 0.5, 0.3).map(([x, z], i) =>
        limb(
          [
            [x * 0.95, 0.42, z * 0.95],
            [x * 1.25, 0.23, z * 1.25],
            [x * 1.45 + 0.06 * (i % 2), 0.16, z * 1.45],
            [x * 1.62, 0.08, z * 1.62 + 0.06],
          ],
          0.13,
          0.035,
          wood,
        ),
      ),
      // Des polypores en étagère.
      ...[
        [0.5, 0.86, 0.17],
        [0.72, 0.7, 0.14],
        [0.36, 0.62, 0.12],
      ].flatMap(([a, y, r]) => {
        const at: At = [Math.sin(a) * 0.52, y, Math.cos(a) * 0.52]
        return [
          blob(
            r,
            2,
            0,
            { color: '#c9833a', top: '#f4c67c', at, size: [1.1, 0.3, 0.9] },
            3,
          ),
          blob(
            r * 0.93,
            2,
            0,
            {
              color: '#fff0d2',
              at: [at[0], y - 0.025, at[2]],
              size: [1.15, 0.24, 0.96],
            },
            3,
          ),
        ]
      }),
      ...mushroom([-0.4, 0.13, 0.6], 0.15),
      ...mushroom([-0.6, 0.13, 0.42], 0.1),
      ...mushroom([-0.22, 0.13, 0.7], 0.07),
      ...moss([-0.34, 1.3, 0.18], 0.16, 4),
      ...moss([0.5, 0.2, 0.48], 0.17, 6),
      ...vine(
        [
          [-0.64, 0.16, 0.12],
          [-0.56, 0.5, 0.16],
          [-0.5, 0.82, 0.26],
          [-0.42, 1.12, 0.3],
        ],
        0.1,
      ),
      ...fern([0.62, 0.13, 0.1], 0.3, GRASS),
      ...tuft(0.12, 0.74),
    ]),
  )
}

/** Un tas de rondins, cordé et calé par deux pieux. */
export const logs = () => {
  const rope = { color: '#b89a63', top: '#ecd9a4' }
  const log = (y: number, z: number, long: number, seed: number) => {
    const bark = barkAt(9, seed)
    return [
      bole(
        [
          [0, -long / 2, 0],
          [0.015, 0, 0.01],
          [0, long / 2, 0],
        ],
        {
          sides: 54,
          rings: 16,
          radius: (t, a) => 0.225 + bark(t, a) * 0.03,
          shade: (t, a) => 0.55 + bark(t, a) * 0.6,
        },
        { color: '#7a5539', top: '#7a5539' },
      ),
      ...cut(0.215, long / 2 - 0.01),
      ...cut(0.215, long / 2 - 0.01).map((g) => g.rotateX(Math.PI)),
      // Une branche coupée au ras.
      drum(0.05, 0.065, 0.12, 12, {
        color: '#6b4a33',
        at: [0, long * (hash(seed, 3) - 0.5) * 0.6, 0.25],
        turn: [Math.PI / 2, 0, 0],
      }),
    ].map((g) =>
      g
        .rotateY(seed * 1.3)
        .rotateZ(-Math.PI / 2)
        .translate(0, y, z),
    )
  }
  return model(1.5, [
    ...log(0.36, -0.46, 1.3, 1),
    ...log(0.36, 0, 1.4, 2),
    ...log(0.36, 0.46, 1.25, 3),
    ...log(0.77, -0.23, 1.3, 4),
    ...log(0.77, 0.23, 1.2, 5),
    ...log(1.18, 0, 1.25, 6),
    ...[-0.74, 0.74].flatMap((z) => [
      limb(
        [
          [0.3, 0.1, z],
          [0.31, 0.6, z],
          [0.29, 1.12, z],
        ],
        0.06,
        0.045,
        WOOD,
      ),
      cone(0.046, 0.12, 8, {
        color: '#d9b27c',
        top: '#f0d3a2',
        at: [0.29, 1.17, z],
      }),
    ]),
    // La corde, jetée par-dessus le tas.
    ...[-0.36, -0.3].map((x) =>
      limb(
        [
          [x, 0.14, 0.74],
          [x, 0.52, 0.7],
          [x, 0.98, 0.42],
          [x, 1.42, 0.12],
          [x, 1.42, -0.12],
          [x, 0.98, -0.42],
          [x, 0.52, -0.7],
          [x, 0.14, -0.74],
        ],
        0.026,
        0.026,
        rope,
      ),
    ),
    ...moss([0.3, 1.44, 0.04], 0.17, 3),
    ...moss([-0.52, 1, 0.24], 0.12, 6),
    ...mushroom([0.62, 0.13, 0.66], 0.1, { color: '#b98a4f', top: '#edc98d' }),
    ...mushroom([0.5, 0.13, 0.74], 0.07, { color: '#b98a4f', top: '#edc98d' }),
    ...fern([-0.66, 0.13, 0.46], 0.28, GRASS),
    ...tuft(0.1, 0.76),
    ...tuft(-0.4, -0.74),
  ])
}

// ── Neige ────────────────────────────────────────────────────────────────────

const SNOW = '#ffffff'
const DRIFT = { color: '#bcd6ea', top: SNOW }
const ICE = { color: '#4aa3d4', top: '#e9fbff' }
/** Une congère basse, en arc au pied de l'obstacle. */
const drifts = (n: number, r = 0.6): BufferGeometry[] =>
  ring(n, r, 0.7).map(([x, z], i) =>
    blob(
      0.2 + hash(i, n) * 0.08,
      i,
      0.07,
      { ...DRIFT, at: [x, 0.13, z], size: [1.25, 0.5, 1] },
      3,
    ),
  )
const icicle = ([x, y, z]: At, long: number) =>
  cone(0.034, long, 8, {
    ...ICE,
    glow: 0.1,
    at: [x, y - long / 2, z],
    turn: [Math.PI, 0, 0],
  })

/** Un faisceau de glace vive, coiffé de neige. */
export const iceSpires = () => {
  const spires = [
    [0, 0, 0.34, 2.2, 0.05],
    [0.42, 0.06, 0.24, 1.6, 0.4],
    [-0.38, 0.14, 0.25, 1.75, 0.35],
    [0.1, 0.46, 0.18, 1.1, 0.5],
    [-0.12, -0.42, 0.2, 1.35, 0.4],
    [0.52, 0.46, 0.1, 0.6, 0.4],
    [-0.42, 0.52, 0.11, 0.62, 0.5],
    [-0.62, -0.1, 0.1, 0.7, 0.5],
    [0.34, -0.34, 0.12, 0.95, 0.5],
    [-0.14, 0.6, 0.08, 0.48, 0.5],
    [0.66, 0.16, 0.08, 0.5, 0.5],
  ] as const
  return model(2.2, [
    crag(0.6, 8, {
      color: '#7fa6c4',
      top: '#d8ecf8',
      cap: SNOW,
      at: [0, 0.16, 0],
      size: [1.15, 0.5, 1.15],
    }),
    ...spires.map(([x, z, r, h, lean], i) =>
      gem(r, h, i + 3, {
        ...ICE,
        glow: 0.08,
        at: [x, 0.05, z],
        turn: [z * lean, x * 4, -x * lean],
      }),
    ),
    // La neige tient sur l'épaule des plus hautes.
    ...spires.slice(0, 5).map(([x, z, r, h, lean], i) =>
      blob(
        r * 0.72,
        i,
        0.1,
        {
          ...DRIFT,
          at: [
            x + x * lean * h * 0.62 - r * 0.42,
            0.05 + h * 0.72,
            z + z * lean * h * 0.62 + r * 0.3,
          ],
          size: [1, 0.5, 0.9],
        },
        3,
      ),
    ),
    ...drifts(7),
  ])
}

/** Un bonhomme de neige, son balai et son écharpe rayée. */
export const snowman = () => {
  const coal = { color: '#2b2c33', top: '#5a5d6a' }
  const red = { color: '#b8352f', top: '#ec6a55' }
  const cream = { color: '#e8dcc6', top: '#fff8ea' }
  const holly = { color: '#2f6b3a', top: '#6fae52' }
  const twig = (s: number): At[] => [
    [s * 0.34, 1.18, 0],
    [s * 0.5, 1.3, 0.05],
    [s * 0.62, 1.32, 0.05],
    [s * 0.78, 1.54, 0.04],
  ]
  return facing(
    model(2, [
      blob(0.55, 2, 0.03, { ...DRIFT, at: [0, 0.5, 0], size: [1, 0.9, 1] }, 6),
      blob(0.4, 5, 0.03, { ...DRIFT, at: [0, 1.12, 0] }, 6),
      blob(0.29, 7, 0.025, { ...DRIFT, at: [0, 1.62, 0] }, 6),
      // Le tour de cou, torsadé de deux laines.
      ...ring(16, 0.25).map(([x, z, a], i) =>
        blob(
          0.085,
          i,
          0,
          {
            ...(i % 4 < 2 ? red : cream),
            at: [x, 1.4 + Math.sin(a * 2) * 0.015, z],
            size: [0.9, 0.95, 0.9],
          },
          2,
        ),
      ),
      ...[0, 1, 2, 3, 4].map((i) =>
        box(0.16, 0.1, 0.055, {
          ...(i % 2 ? cream : red),
          at: [0.2 + i * 0.014, 1.32 - i * 0.094, 0.31 + i * 0.022],
          turn: [-0.18, 0.3, 0.14],
        }),
      ),
      ...[-0.055, -0.018, 0.018, 0.055].map((x) =>
        drum(0.01, 0.012, 0.09, 5, {
          ...cream,
          at: [0.275 + x, 0.85, 0.425 - x * 0.3],
        }),
      ),
      // La carotte et ses stries.
      ...[0, 1, 2, 3].map((i) =>
        cone(0.06 - i * 0.012, 0.13, 10, {
          color: i % 2 ? '#d9621f' : '#ea7c2e',
          top: '#ffab58',
          at: [0, 1.62 + i * 0.006, 0.33 + i * 0.07],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      ...[-0.1, 0.1].flatMap((x) => [
        blob(0.042, 1, 0, { ...coal, at: [x, 1.71, 0.255] }, 2),
        blob(
          0.012,
          1,
          0,
          { color: '#ffffff', at: [x + 0.014, 1.725, 0.292] },
          1,
        ),
        blob(
          0.05,
          1,
          0,
          { color: '#f4b4b4', at: [x * 1.75, 1.6, 0.225], size: [1, 0.7, 0.4] },
          2,
        ),
      ]),
      // Le sourire, en petits charbons.
      ...[-2, -1, 0, 1, 2].map((i) =>
        blob(
          0.02,
          1,
          0,
          {
            ...coal,
            at: [i * 0.046, 1.5 + i * i * 0.009, 0.27 - Math.abs(i) * 0.012],
          },
          2,
        ),
      ),
      ...[0, 1, 2].map((i) =>
        blob(
          0.045,
          1,
          0,
          { ...coal, at: [-0.03, 1.2 - i * 0.16, 0.39 + i * 0.03] },
          2,
        ),
      ),
      drum(0.34, 0.34, 0.045, 28, { ...coal, at: [0, 1.86, -0.02] }),
      drum(0.22, 0.2, 0.33, 28, { ...coal, at: [0, 2.03, -0.02] }),
      drum(0.222, 0.215, 0.075, 28, { ...red, at: [0, 1.92, -0.02] }),
      blob(
        0.2,
        3,
        0.08,
        { ...DRIFT, at: [-0.02, 2.19, -0.02], size: [1.05, 0.34, 1] },
        3,
      ),
      ...[-0.7, 0.5].map((a) =>
        blade(
          [0.1, 1.93, 0.18],
          [0.1 + Math.sin(a) * 0.13, 1.95 + Math.cos(a) * 0.12, 0.22],
          0.08,
          holly,
        ),
      ),
      ...[0, 1, 2].map((i) =>
        blob(
          0.026,
          1,
          0,
          {
            color: '#c4302b',
            top: '#ff7a66',
            at: [0.08 + i * 0.026, 1.92 + (i % 2) * 0.03, 0.215],
          },
          2,
        ),
      ),
      ...[-1, 1].flatMap((s) => [
        limb(twig(s), 0.034, 0.018, BARK),
        ...[
          [0.72, 1.62, 0.1],
          [0.9, 1.5, 0.08],
          [0.86, 1.66, -0.02],
        ].map((to) =>
          limb(
            [
              [s * 0.64, 1.36, 0.05],
              [s * 0.72, 1.46, 0.05],
              [s * to[0], to[1], to[2]],
            ],
            0.018,
            0.008,
            BARK,
          ),
        ),
      ]),
      // Un balai de brindilles, planté dans la neige.
      limb(
        [
          [-0.66, 0.1, 0.36],
          [-0.66, 0.9, 0.3],
          [-0.66, 1.5, 0.24],
        ],
        0.024,
        0.022,
        { color: '#8a5a33', top: '#c4935a' },
      ),
      ...ring(14, 1).map(([x, z], i) =>
        limb(
          [
            [-0.66 + x * 0.03, 1.42, 0.25 + z * 0.03],
            [-0.66 + x * 0.09, 1.62, 0.22 + z * 0.08],
            [-0.66 + x * 0.14, 1.82 + (i % 3) * 0.04, 0.2 + z * 0.12],
          ],
          0.014,
          0.006,
          { color: '#a8813f', top: '#ecca80' },
        ),
      ),
      paint(new TorusGeometry(0.055, 0.018, 6, 14), {
        ...red,
        at: [-0.66, 1.5, 0.24],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...drifts(6, 0.64),
    ]),
  )
}

/** Un rocher sous une épaisse congère, ses glaçons, un jeune sapin. */
export const snowyRock = () => {
  const p = { color: '#5f7288', top: '#b4c6d6', cap: SNOW }
  const pine = { color: '#1f5a4c', top: '#5fa07a' }
  return model(1.9, [
    crag(0.76, 11, {
      ...p,
      cracks: 4,
      at: [-0.06, 0.58, -0.04],
      size: [1, 1.05, 0.92],
    }),
    crag(0.44, 23, { ...p, at: [-0.18, 1.2, -0.1], size: [1.05, 0.9, 1] }),
    crag(0.4, 3, { ...p, at: [0.42, 0.36, 0.1] }),
    blob(
      0.48,
      4,
      0.08,
      { ...DRIFT, at: [-0.16, 1.48, -0.1], size: [1, 0.42, 0.92] },
      6,
    ),
    blob(
      0.3,
      6,
      0.08,
      { ...DRIFT, at: [0.44, 0.74, 0.1], size: [1.1, 0.45, 1] },
      5,
    ),
    blob(
      0.24,
      9,
      0.08,
      { ...DRIFT, at: [-0.58, 0.88, 0.2], size: [0.9, 0.42, 1.2] },
      4,
    ),
    ...ring(13, 0.43, 0.2).map(([x, z], i) =>
      icicle([x * 1.02 - 0.16, 1.44, z * 0.94 - 0.1], 0.16 + hash(i, 5) * 0.3),
    ),
    ...ring(6, 0.27, 0.5).map(([x, z], i) =>
      icicle([x + 0.44, 0.72, z + 0.1], 0.1 + hash(i, 8) * 0.18),
    ),
    // Un sapin de trois hivers, au pied du rocher.
    drum(0.035, 0.05, 0.3, 8, { ...BARK, at: [0.36, 0.22, 0.6] }),
    ...[0, 1, 2, 3].flatMap((i) => [
      ...ring(9, 0.27 - i * 0.055, i).map(([x, z]) =>
        blade(
          [0.36, 0.42 + i * 0.16, 0.6],
          [0.36 + x, 0.28 + i * 0.16, 0.6 + z],
          0.13 - i * 0.02,
          { ...pine, tone: 0.86 + (i % 2) * 0.2 },
        ),
      ),
      blob(
        0.085 - i * 0.016,
        i,
        0.1,
        { ...DRIFT, at: [0.36, 0.43 + i * 0.16, 0.6], size: [1.3, 0.4, 1.3] },
        2,
      ),
    ]),
    cone(0.04, 0.2, 8, { ...pine, at: [0.36, 0.98, 0.6] }),
    ...drifts(8, 0.66),
  ])
}
