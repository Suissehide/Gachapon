// Obstacles des ruines et de l'ombre.
import type { BufferGeometry } from 'three'

import { barkAt, bole, crag, hewn } from '../../carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  limb,
  type Paint,
  pillar,
} from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { arch, model, ring, TAU } from '../shared.ts'
import {
  type At,
  CANDLE,
  candle,
  crooked,
  facing,
  fern,
  IVY,
  moss,
  rubble,
  skull,
  tuft,
  vine,
} from './parts.ts'

// ── Ruines ───────────────────────────────────────────────────────────────────

const STONE = { color: '#867f75', top: '#e8e0d2' }
const DRY = { color: '#6f8a3a', top: '#c6d27a' }

/** Le lierre qui grimpe en spirale autour d'un fût. */
const spiral = (r: number, from: number, to: number, start: number): At[] =>
  Array.from({ length: 6 }, (_, i) => {
    const t = i / 5
    const a = start + t * 3.4
    return [Math.sin(a) * r, from + (to - from) * t, Math.cos(a) * r]
  })

/** Une colonne brisée, son chapiteau tombé dans l'herbe. */
export const brokenColumn = () => {
  const FLUTES = 16
  const flute = (a: number) => Math.abs(Math.sin((a * FLUTES) / 2)) ** 0.6
  return facing(
    model(2.1, [
      hewn(1.16, 0.2, 1.16, 3, { ...STONE, at: [0, 0.2, 0] }),
      drum(0.49, 0.53, 0.09, 32, { ...STONE, at: [0, 0.34, 0] }),
      drum(0.42, 0.44, 0.07, 32, { ...STONE, at: [0, 0.42, 0] }),
      drum(0.46, 0.47, 0.08, 32, { ...STONE, at: [0, 0.49, 0] }),
      bole(
        [
          [0, 0.5, 0],
          [0, 1.05, 0],
          [0, 1.6, 0],
        ],
        {
          sides: FLUTES * 6,
          rings: 26,
          radius: (t, a) =>
            (0.4 - t * 0.045) * (0.9 + flute(a) * 0.1) -
            // Un éclat parti du fût, côté caméra.
            Math.max(0, 0.08 - Math.hypot((a - 0.7) * 0.4, t - 0.55) * 0.6),
          shade: (t, a) =>
            (0.62 + flute(a) * 0.42) *
            (0.92 + hash(Math.floor(t * 26), Math.floor(a * 7)) * 0.14) *
            // Le joint entre deux tambours.
            (Math.abs(t - 0.5) < 0.02 ? 0.6 : 1),
          rim: (a) =>
            Math.sin(a - 0.9) * 0.2 +
            hash(Math.floor((a / TAU) * 11), 9) * 0.14,
        },
        STONE,
      ),
      // Le chapiteau et un tambour, à terre.
      ...[
        drum(0.34, 0.24, 0.16, 28, { ...STONE, at: [0, 0, 0] }),
        drum(0.36, 0.36, 0.04, 28, { ...STONE, at: [0, 0.07, 0] }),
        hewn(0.62, 0.12, 0.62, 6, { ...STONE, at: [0, 0.14, 0] }),
      ].map((g) => g.rotateX(2.2).rotateY(0.5).translate(0.42, 0.4, 0.5)),
      pillar(0.23, 0.24, 0.3, {
        ...STONE,
        at: [-0.5, 0.36, 0.56],
        turn: [Math.PI / 2 - 0.1, 0, 0.6],
      }),
      ...vine(spiral(0.43, 0.32, 1.46, -0.9), 0.1),
      ...vine(
        [
          [-0.5, 0.3, 0.2],
          [-0.42, 0.62, 0.14],
          [-0.39, 1, 0.1],
          [-0.36, 1.5, 0.08],
        ],
        0.1,
      ),
      ...moss([-0.3, 0.34, 0.42], 0.16, 4, IVY),
      ...moss([0.1, 1.62, -0.05], 0.17, 6, IVY),
      ...fern([-0.74, 0.13, 0.16], 0.26, IVY),
      ...tuft(0.06, 0.76, DRY),
      ...tuft(0.74, 0.06, DRY),
      ...rubble(STONE, 9, 0.78),
    ]),
  )
}

/** Un pan de mur percé d'une arche, sa clef sculptée, mangé par le lierre. */
export const ruinedWall = () => {
  const TONES = ['#8f887e', '#7c756c', '#9a9184', '#857b6e']
  const block = (
    x: number,
    y: number,
    w: number,
    h = 0.27,
    turn = 0,
    z = 0,
  ) => {
    const seed = Math.round((x * 13 + y * 29 + 40) * 10)
    return hewn(w, h, 0.42 + (hash(seed, 1) - 0.5) * 0.08, seed % 97, {
      color: TONES[seed % 4],
      top: '#e2dacb',
      at: [x, y, z + (hash(seed, 2) - 0.5) * 0.05],
      turn: [0, 0, turn + (hash(seed, 3) - 0.5) * 0.05],
    })
  }
  return facing(
    model(2.1, [
      hewn(1.56, 0.14, 0.74, 5, { ...STONE, at: [0, 0.18, 0] }),
      ...[0, 1, 2, 3].flatMap((i) => {
        const y = 0.4 + i * 0.28
        // Une assise sur deux, coupée en deux pierres.
        return i % 2
          ? [
              block(-0.66, y, 0.2),
              block(-0.44, y, 0.22),
              block(0.42, y, 0.18),
              block(0.62, y, 0.2),
            ]
          : [block(-0.54, y, 0.42), block(0.52, y, 0.4)]
      }),
      // Les claveaux, et la clef plus haute que les autres.
      ...Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI
        const key = i === 4
        return hewn(key ? 0.26 : 0.3, 0.175, key ? 0.52 : 0.44, i + 60, {
          color: TONES[i % 4],
          top: '#e8e0d2',
          at: [Math.cos(a) * 0.46, 1.42 + Math.sin(a) * 0.38, 0],
          turn: [0, 0, a],
        })
      }),
      blob(
        0.075,
        1,
        0,
        { ...STONE, at: [0, 1.8, 0.28], size: [1, 1.2, 0.6] },
        3,
      ),
      block(-0.6, 1.64, 0.3),
      block(-0.52, 1.88, 0.42, 0.22),
      block(0.64, 1.56, 0.22, 0.2),
      block(-0.2, 2.02, 0.26, 0.16, 0.15),
      // Les pierres tombées devant le seuil.
      ...[
        [0.58, 0.26, 0.54, 0.3],
        [0.24, 0.23, 0.66, 0.9],
        [-0.34, 0.22, 0.62, 2],
      ].map(([x, y, z, turn], i) =>
        hewn(0.32 - i * 0.03, 0.24 - i * 0.02, 0.26, i + 80, {
          ...STONE,
          at: [x, y, z],
          turn: [0.1 * i, turn, 0.12],
        }),
      ),
      ...vine(
        [
          [-0.76, 0.2, 0.2],
          [-0.7, 0.6, 0.26],
          [-0.6, 1, 0.25],
          [-0.62, 1.4, 0.25],
          [-0.46, 1.76, 0.26],
          [-0.12, 2.0, 0.27],
        ],
        0.11,
      ),
      ...vine(
        [
          [-0.3, 2.06, 0.2],
          [-0.28, 1.7, 0.28],
          [-0.33, 1.3, 0.27],
        ],
        0.1,
      ),
      ...vine(
        [
          [0.7, 1.6, 0.22],
          [0.66, 1.2, 0.26],
          [0.56, 0.8, 0.26],
          [0.6, 0.46, 0.26],
        ],
        0.1,
      ),
      ...moss([-0.55, 2.02, 0], 0.2, 3, IVY),
      ...moss([0.5, 0.4, 0.54], 0.13, 5, IVY),
      ...fern([-0.62, 0.14, 0.52], 0.28, IVY),
      ...tuft(0.06, 0.52, DRY),
      ...tuft(0.76, 0.3, DRY),
      ...rubble(STONE, 9, 0.76),
    ]),
  )
}

// ── Ombre ────────────────────────────────────────────────────────────────────

const SLATE = { color: '#616d72', top: '#c4d0cd' }
const IRON = { color: '#1f262b', top: '#56646d' }
const MOSS = '#6f8a58'
const TEAL = { color: '#35566a', top: '#86b0b0' }

/** Un caveau à fronton : toit d'ardoises, grille close, urnes et bougies. */
export const crypt = () => {
  const roof = [-1, 1].flatMap((s) =>
    [0, 1, 2, 3, 4, 5].flatMap((row) =>
      Array.from({ length: 6 }, (_, i) => {
        const t = row / 5
        const seed = row * 7 + i + (s > 0 ? 40 : 0)
        return box(0.028, 0.19, 0.185, {
          color: hash(seed, 1) > 0.72 ? MOSS : '#4c585e',
          top: hash(seed, 1) > 0.72 ? '#a4b97f' : '#93a2a5',
          at: [
            s * (0.6 - t * 0.54),
            1.5 + t * 0.42,
            (i - 2.5) * 0.196 + (row % 2) * 0.05,
          ],
          turn: [0, 0, s * 0.92 + (hash(seed, 2) - 0.5) * 0.08],
        })
      }),
    ),
  )
  const urn = (x: number, z: number): BufferGeometry[] => [
    bole(
      [
        [x, 0.24, z],
        [x, 0.4, z],
        [x, 0.56, z],
      ],
      {
        sides: 20,
        rings: 14,
        radius: (t) => 0.04 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.065,
      },
      SLATE,
    ),
    drum(0.07, 0.05, 0.03, 16, { ...SLATE, at: [x, 0.57, z] }),
  ]
  return facing(
    model(2.1, [
      hewn(1.36, 0.13, 1.26, 4, { ...SLATE, cap: MOSS, at: [0, 0.18, 0] }),
      hewn(1.14, 0.12, 1.06, 5, { ...SLATE, at: [0, 0.3, 0] }),
      hewn(0.5, 0.09, 0.2, 6, { ...SLATE, at: [0, 0.27, 0.62] }),
      box(0.84, 1, 0.74, { ...SLATE, at: [0, 0.84, -0.06] }),
      // L'appareil du mur, en pierres apparentes.
      ...[0, 1, 2, 3].flatMap((i) =>
        [-1, 1].flatMap((s) => [
          hewn(0.24 - (i % 2) * 0.06, 0.22, 0.12, i + 20, {
            ...SLATE,
            at: [s * 0.36, 0.48 + i * 0.235, 0.32],
          }),
          ...[-0.3, 0.02].map((z, k) =>
            hewn(0.12, 0.22, 0.3, i * 3 + k + 30, {
              ...SLATE,
              color: '#566268',
              at: [s * 0.41, 0.48 + i * 0.235, z + (i % 2) * 0.1 - 0.05],
            }),
          ),
        ]),
      ),
      arch(0.5, 0.84, 0.06, {
        color: '#ff9a3c',
        top: '#ffd98a',
        glow: 0.55,
        at: [0, 0.36, 0.37],
      }),
      // L'encadrement de la porte.
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * Math.PI
        return hewn(0.11, 0.13, 0.12, i + 50, {
          color: '#7d898c',
          top: '#d5dfdb',
          at: [Math.cos(a) * 0.29, 0.92 + Math.sin(a) * 0.29, 0.41],
          turn: [0, 0, a],
        })
      }),
      ...[-0.18, -0.09, 0, 0.09, 0.18].flatMap((x) => {
        const h = 0.8 - Math.abs(x) * 0.9
        return [
          drum(0.014, 0.014, h, 6, { ...IRON, at: [x, 0.36 + h / 2, 0.44] }),
          cone(0.026, 0.07, 4, { ...IRON, at: [x, 0.38 + h, 0.44] }),
        ]
      }),
      ...[0.56, 0.86].map((y) =>
        box(0.46, 0.035, 0.035, { ...IRON, at: [0, y, 0.44] }),
      ),
      box(0.09, 0.12, 0.05, {
        color: '#8a6420',
        top: '#f0c45e',
        at: [0.05, 0.7, 0.46],
      }),
      ...[-0.44, 0.44].flatMap((x) => [
        drum(0.105, 0.115, 0.07, 20, { ...SLATE, at: [x, 0.4, 0.45] }),
        pillar(0.075, 0.085, 0.84, { ...SLATE, at: [x, 0.84, 0.45] }),
        drum(0.115, 0.08, 0.08, 20, { ...SLATE, at: [x, 1.28, 0.45] }),
        hewn(0.25, 0.07, 0.25, 8, { ...SLATE, at: [x, 1.35, 0.45] }),
      ]),
      hewn(1.18, 0.13, 1.14, 9, { ...SLATE, at: [0, 1.43, 0] }),
      // Le fronton et son crâne.
      ...[0, 1, 2].map((i) =>
        hewn(0.94 - i * 0.32, 0.15, 0.1, i + 11, {
          ...SLATE,
          at: [0, 1.56 + i * 0.13, 0.44],
        }),
      ),
      ...skull([0, 1.52, 0.48], 0.075),
      ...roof,
      box(0.09, 0.07, 1.22, { ...SLATE, at: [0, 1.99, 0] }),
      box(0.055, 0.34, 0.055, { ...SLATE, at: [0, 2.17, 0.5] }),
      box(0.21, 0.055, 0.055, { ...SLATE, at: [0, 2.23, 0.5] }),
      ...urn(-0.58, 0.5),
      ...urn(0.58, 0.5),
      ...candle(-0.34, 0.26, 0.66, 0.16),
      ...candle(-0.46, 0.26, 0.6, 0.1),
      ...candle(0.36, 0.26, 0.66, 0.12),
      ...moss([0.5, 0.25, 0.3], 0.13, 7, { color: '#4d6b45', top: '#a4b97f' }),
      ...rubble({ ...SLATE, cap: MOSS }, 6, 0.8),
    ]),
  )
}

const DEAD: Paint = { color: '#2b2530', top: '#8d8291' }

/** Une corneille perchée, la tête tournée vers le combat. */
const crow = ([x, y, z]: At, turn: number): BufferGeometry[] => {
  const coat = { color: '#14151d', top: '#4b5168' }
  return [
    blob(
      0.1,
      1,
      0,
      { ...coat, at: [0, 0.12, 0], size: [0.8, 0.9, 1.35], turn: [-0.5, 0, 0] },
      3,
    ),
    blob(0.066, 1, 0, { ...coat, at: [0, 0.24, 0.08] }, 3),
    cone(0.026, 0.11, 6, {
      color: '#3a3540',
      top: '#7d7686',
      at: [0, 0.235, 0.17],
      turn: [Math.PI / 2 + 0.2, 0, 0],
    }),
    ...[-1, 1].flatMap((s) => [
      blob(0.013, 1, 0, { ...CANDLE, at: [s * 0.045, 0.255, 0.125] }, 1),
      ...[0, 1, 2].map((i) =>
        blade(
          [s * 0.075, 0.17 - i * 0.02, 0.04],
          [s * (0.07 - i * 0.012), 0.05 - i * 0.02, -0.17 - i * 0.03],
          0.08,
          { ...coat, tone: 0.9 + i * 0.25 },
        ),
      ),
      limb(
        [
          [s * 0.035, 0.05, 0],
          [s * 0.035, 0.02, 0.01],
          [s * 0.035, -0.01, 0.03],
        ],
        0.009,
        0.008,
        { color: '#4a4450' },
      ),
    ]),
    blade([0, 0.07, -0.1], [0, -0.03, -0.27], 0.09, coat),
  ].map((g) => g.rotateY(turn).translate(x, y, z))
}

/** Une lanterne de fer, pendue à sa chaîne. */
const lantern = ([x, y, z]: At, drop: number): BufferGeometry[] => [
  drum(0.007, 0.007, drop, 5, { ...IRON, at: [x, y - drop / 2, z] }),
  cone(0.09, 0.075, 6, { ...IRON, flat: true, at: [x, y - drop - 0.03, z] }),
  drum(0.055, 0.045, 0.14, 6, {
    ...CANDLE,
    flat: true,
    at: [x, y - drop - 0.135, z],
  }),
  ...ring(6, 0.062).map(([dx, dz]) =>
    drum(0.007, 0.007, 0.15, 4, {
      ...IRON,
      at: [x + dx, y - drop - 0.135, z + dz],
    }),
  ),
  drum(0.075, 0.075, 0.025, 6, {
    ...IRON,
    flat: true,
    at: [x, y - drop - 0.215, z],
  }),
]

/**
 * Un vieil arbre mort, tordu sur lui-même. Son tronc s'est ouvert ; au fond
 * du creux, deux yeux veillent.
 */
export const hauntedTree = () => {
  const bark = barkAt(11, 5, 5)
  /** Le creux : une amande de travers, face à la caméra. */
  const hollow = (t: number, a: number) => {
    const x = (a > Math.PI ? a - TAU : a) + (t - 0.42) * 0.7
    const y = (t - 0.42) / 0.2
    return Math.hypot(x / (0.62 * (1 - Math.abs(y) * 0.25)), y)
  }
  const mouth = (t: number, a: number) =>
    Math.max(0, 1 - Math.max(0, hollow(t, a) - 0.72) / 0.28)
  /** Le bourrelet que l'écorce referme autour de la plaie. */
  const lip = (t: number, a: number) =>
    Math.max(0, 1 - Math.abs(hollow(t, a) - 1.12) / 0.3)
  return facing(
    model(2.4, [
      bole(
        [
          [-0.04, 0.08, 0],
          [0.1, 0.5, 0.02],
          [0.08, 0.95, -0.02],
          [-0.1, 1.32, -0.06],
          [-0.06, 1.64, -0.08],
        ],
        {
          sides: 88,
          rings: 58,
          radius: (t, a) => {
            // Le tronc vrille : ses gros plis tournent en montant.
            const twist = Math.cos(a * 4 + t * 4.6)
            const body =
              0.33 +
              0.26 * (1 - t) ** 4 -
              t * 0.11 +
              twist * (0.05 + 0.08 * (1 - t) ** 3)
            const out = body + bark(t, a) * 0.045 + lip(t, a) * 0.055
            // Il se resserre sous la fourche, là où partent les branches.
            const neck = 1 - Math.max(0, (t - 0.82) / 0.18) ** 2 * 0.75
            return out * (1 - mouth(t, a) * 0.62) * neck
          },
          shade: (t, a) =>
            (0.42 + bark(t, a) * 0.7 + lip(t, a) * 0.3) *
            (1 - mouth(t, a) * 0.93),
        },
        DEAD,
      ),
      // Ce qui se cache au fond.
      ...[-1, 1].map((s) =>
        blob(
          0.04,
          1,
          0,
          {
            color: '#ffb347',
            top: '#ffe9a8',
            glow: 1,
            at: [0.1 + s * 0.075, 0.79 + s * 0.02, 0.2],
            size: [1.15, 0.7, 0.6],
            turn: [0, 0, s * 0.45],
          },
          2,
        ),
      ),
      // La ramure : quatre maîtresses branches, crochues, qui se divisent.
      ...crooked([-0.02, 1.42, -0.08], [0.95, 0.85, 0.15], 1.05, 0.12, 3, DEAD),
      ...crooked([-0.1, 1.44, -0.08], [-1, 0.7, 0.3], 1.05, 0.12, 8, DEAD),
      ...crooked([-0.06, 1.56, -0.1], [0.1, 1, -0.4], 0.9, 0.11, 12, DEAD),
      ...crooked(
        [-0.06, 1.5, -0.04],
        [-0.2, 0.9, 0.7],
        0.75,
        0.08,
        21,
        DEAD,
        1,
      ),
      // Une branche brisée net, plus bas.
      limb(
        [
          [0.24, 1.02, 0],
          [0.42, 1.08, 0.06],
          [0.56, 1.2, 0.1],
        ],
        0.085,
        0.055,
        DEAD,
      ),
      crag(0.055, 4, {
        color: '#a48f7c',
        top: '#d9c8b0',
        cracks: 0,
        at: [0.57, 1.21, 0.1],
      }),
      ...ring(8, 0.4, 0.2).map(([x, z], i) => {
        const far = 1.55 + hash(i, 3) * 0.4
        const sway = (hash(i, 5) - 0.5) * 0.3
        return limb(
          [
            [x * 0.75, 0.42, z * 0.75],
            [x * 1.15, 0.24, z * 1.15],
            [x * 1.4 - z * sway, 0.2, z * 1.4 + x * sway],
            [x * far - z * sway * 2, 0.08, z * far + x * sway * 2],
          ],
          0.13,
          0.028,
          DEAD,
        )
      }),
      ...lantern([0.55, 1.2, 0.12], 0.14),
      ...crow([-0.3, 1.94, 0.12], 0.4),
      // Des champignons pâles, en étagère sur le flanc.
      ...[
        [-0.95, 0.62, 0.11],
        [-1.15, 0.8, 0.09],
        [-0.8, 0.98, 0.075],
      ].map(([a, y, r]) =>
        blob(
          r,
          2,
          0,
          {
            color: '#2f8f86',
            top: '#a9f0dc',
            glow: 0.35,
            at: [0.06 + Math.sin(a) * 0.38, y, Math.cos(a) * 0.38],
            size: [1.1, 0.32, 0.95],
          },
          3,
        ),
      ),
      ...skull([-0.42, 0.13, 0.62], 0.1, -0.35),
      ...candle(0.36, 0.13, 0.66, 0.2),
      ...candle(0.5, 0.13, 0.54, 0.12),
      ...tuft(-0.7, 0.26, TEAL),
      ...tuft(0.7, 0.2, TEAL),
      ...tuft(0.06, 0.74, TEAL),
      ...rubble({ ...SLATE, cap: MOSS }, 5, 0.8),
    ]),
  )
}
