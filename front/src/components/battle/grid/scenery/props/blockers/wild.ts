// Obstacles de la lave, de l'eau, du cristal et du désert.
import {
  type BufferGeometry,
  Euler,
  Quaternion,
  TorusGeometry,
  Vector3,
} from 'three'

import {
  bole,
  brilliant,
  crag,
  gem,
  hewn,
  husk,
  plank,
  roughness,
} from '../../carving.ts'
import {
  blob,
  box,
  cone,
  drum,
  limb,
  type Paint,
  paint,
} from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { model, PALE, ring, TAU } from '../shared.ts'
import { type At, crooked, facing, rubble, skull, tuft } from './parts.ts'

// ── Lave ─────────────────────────────────────────────────────────────────────

const BASALT = { color: '#2a2833', top: '#7d7a88' }
const MOLTEN = { color: '#f0602a', top: '#ffc65e', glow: 0.75 }
const SEAM = { color: '#ff9a3a', glow: 0.95 }

/** Une coulée qui s'étale en langue, avec sa croûte figée. */
const spill = (x: number, z: number, r: number, seed: number) => [
  blob(
    r,
    seed,
    0.12,
    { ...MOLTEN, at: [x, 0.13, z], size: [1.4, 0.3, 1.1] },
    4,
  ),
  // La croûte se fige sur les bords.
  ...ring(5, 1, seed).map(([dx, dz], i) =>
    crag(r * (0.26 + hash(i, seed) * 0.2), seed + i, {
      ...BASALT,
      cracks: 0,
      at: [x + dx * r * 1.3, 0.13, z + dz * r],
      size: [1.3, 0.6, 1],
    }),
  ),
]

/** Un orgue de basalte, tronçonné par le froid, où la lave suinte. */
export const organ = () => {
  const pipes = [
    [0, 0, 2.05],
    [0.43, 0.04, 1.6],
    [-0.42, 0.06, 1.75],
    [0.22, 0.4, 1.1],
    [-0.2, 0.42, 1.35],
    [-0.22, -0.4, 1.9],
    [0.24, -0.4, 1.45],
    [0.62, 0.36, 0.55],
    [-0.6, 0.42, 0.7],
    [0.02, 0.72, 0.42],
    [-0.62, -0.3, 1.05],
  ] as const
  return model(2.2, [
    ...pipes.flatMap(([x, z, h], k) => {
      // Des tronçons empilés, à peine décalés : la cassure du basalte.
      const n = Math.max(1, Math.round(h / 0.62))
      return Array.from({ length: n }, (_, i) => {
        const tall = h / n
        const off = (salt: number) => (hash(i, k, salt) - 0.5) * 0.035
        const last = i === n - 1
        return drum(0.228 + off(1) * 0.4, 0.236, tall - 0.02, 6, {
          color: i % 2 ? '#2f2d39' : '#383543',
          top: last ? '#8f8b9a' : '#64606f',
          flat: true,
          at: [x + off(2), 0.1 + tall * (i + 0.5), z + off(3)],
          turn: [last ? off(4) * 4 : 0, off(5), last ? off(6) * 4 : 0],
        })
      })
    }),
    // La braise, au cœur du faisceau, se voit entre les tronçons.
    ...pipes.slice(0, 7).map(([x, z, h]) =>
      drum(0.2, 0.2, h * 0.86, 6, {
        ...MOLTEN,
        flat: true,
        at: [x, 0.1 + h * 0.43, z],
      }),
    ),
    // Des filets qui coulent entre les fûts.
    ...(
      [
        [0.02, 0.23, 1.2],
        [0.44, 0.26, 0.72],
        [-0.41, 0.28, 0.9],
        [0.02, 0.6, 0.5],
      ] as const
    ).flatMap(([x, z, h], i) => [
      limb(
        [
          [x, 0.12 + h, z - 0.03],
          [x + 0.02, 0.12 + h * 0.6, z + 0.01],
          [x - 0.02, 0.12 + h * 0.3, z + 0.02],
          [x, 0.1, z + 0.06],
        ],
        0.03,
        0.06,
        MOLTEN,
      ),
      blob(0.05, i, 0, { ...MOLTEN, at: [x, 0.16 + h * 0.45, z + 0.03] }, 2),
    ]),
    ...spill(0.34, 0.68, 0.17, 3),
    ...spill(-0.42, 0.68, 0.14, 6),
    ...spill(0.74, -0.06, 0.12, 9),
    ...rubble(BASALT, 9, 0.76),
  ])
}

/** Un bloc d'obsidienne fendu : le feu couve au fond des fissures. */
export const emberRock = () =>
  model(1.9, [
    crag(0.74, 5, {
      ...BASALT,
      cracks: 7,
      seam: SEAM,
      detail: 24,
      at: [-0.04, 0.66, -0.04],
      size: [1, 1.1, 0.95],
    }),
    crag(0.44, 16, {
      ...BASALT,
      cracks: 5,
      seam: SEAM,
      detail: 18,
      at: [-0.1, 1.36, -0.08],
      size: [1.05, 0.9, 1],
    }),
    crag(0.34, 27, {
      ...BASALT,
      cracks: 4,
      seam: SEAM,
      detail: 14,
      at: [0.46, 0.34, 0.3],
    }),
    // Des éclats d'obsidienne, tranchants et luisants.
    ...(
      [
        [0.34, -0.3, 0.13, 1.25, 0.5],
        [-0.5, 0.26, 0.12, 0.85, 0.7],
        [0.1, 0.56, 0.1, 0.62, 0.6],
      ] as const
    ).map(([x, z, r, h, lean], i) =>
      gem(r, h, i + 4, {
        color: '#1b1924',
        top: '#5d5870',
        at: [x, 0.08, z],
        turn: [z * lean, i, -x * lean],
      }),
    ),
    ...spill(-0.32, 0.64, 0.17, 4),
    ...spill(0.66, -0.12, 0.13, 8),
    ...rubble(BASALT, 9, 0.74),
  ])

// ── Eau ──────────────────────────────────────────────────────────────────────

/** Une étoile de mer, cinq bras effilés et leurs grains. */
const starfish = ([x, y, z]: At, r: number, p: Paint, turn: At) =>
  [
    blob(r * 0.34, 1, 0, { ...p, size: [1, 0.5, 1] }, 2),
    ...ring(5, 1).flatMap(([dx, dz]) => [
      limb(
        [
          [0, 0, 0],
          [dx * r * 0.5, r * 0.03, dz * r * 0.5],
          [dx * r, 0, dz * r],
        ],
        r * 0.24,
        r * 0.07,
        p,
      ),
      ...[0.35, 0.6, 0.82].map((t) =>
        blob(
          r * 0.05,
          1,
          0,
          {
            color: '#fff0d8',
            at: [dx * r * t, r * 0.22 * (1.1 - t), dz * r * t],
          },
          1,
        ),
      ),
    ]),
  ].map((g) => g.rotateX(turn[0]).rotateY(turn[1]).translate(x, y, z))

/** Un pinacle de récif : coraux, éponges, gorgone, étoile de mer. */
export const reef = () => {
  const p = { color: '#5f7775', top: '#cfd3bd', cap: '#d9d0a0' }
  const sponge = (x: number, y: number, z: number, h: number, r: number) => {
    const tint = { color: '#c9791f', top: '#ffd76a' }
    return [
      bole(
        [
          [x, y, z],
          [x + 0.02, y + h * 0.5, z],
          [x, y + h, z + 0.02],
        ],
        {
          sides: 20,
          rings: 10,
          radius: (t, a) =>
            r * (0.8 + t * 0.35 + Math.sin(a * 5 + t * 12) * 0.07),
          shade: (t, a) => 0.82 + Math.sin(a * 5 + t * 12) * 0.2,
        },
        tint,
      ),
      drum(r * 0.72, r * 0.72, 0.03, 16, {
        color: '#7a3d12',
        at: [x, y + h, z + 0.02],
      }),
    ]
  }
  return facing(
    model(2, [
      crag(0.66, 12, {
        ...p,
        cracks: 4,
        at: [0, 0.64, -0.1],
        size: [0.95, 1.28, 0.88],
      }),
      crag(0.36, 6, { ...p, at: [0.46, 0.34, 0.24] }),
      crag(0.32, 17, { ...p, at: [-0.48, 0.28, 0.26] }),
      // Corail branchu, rouge puis violet.
      ...[0, 1, 2, 3, 4].flatMap((i) =>
        crooked(
          [0.46 + (i - 2) * 0.03, 0.58, 0.3],
          [Math.cos(i * 1.25) * 0.8, 1, Math.sin(i * 1.25) * 0.8],
          0.46,
          0.042,
          i + 3,
          { color: '#d8405f', top: '#ffb0a0' },
          1,
        ),
      ),
      ...[0, 1, 2, 3, 4].flatMap((i) =>
        crooked(
          [0, 1.38, -0.12],
          [Math.cos(i * 1.25) * 0.9, 1, Math.sin(i * 1.25) * 0.9],
          0.52,
          0.045,
          i + 14,
          { color: '#7d4cc0', top: '#e2bdf8' },
          1,
        ),
      ),
      // Une gorgone en éventail, plaquée au rocher.
      ...Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8 - 0.5) * 2
        return crooked(
          [-0.44, 0.52, 0.3],
          [Math.sin(a) * 1.4, Math.cos(a) * 1.4, 0],
          0.56 - Math.abs(a) * 0.1,
          0.022,
          i + 31,
          { color: '#e0692f', top: '#ffc978' },
          1,
        )
      }).flat(),
      // Un corail-cerveau, ses sillons.
      bole(
        [
          [-0.05, 0.14, 0.62],
          [-0.05, 0.22, 0.62],
          [-0.05, 0.36, 0.62],
        ],
        {
          sides: 44,
          rings: 16,
          radius: (t, a) =>
            0.23 * Math.sqrt(Math.max(0, 1 - t ** 2.4)) +
            Math.sin(a * 7 + Math.sin(t * 9) * 3) * 0.012,
          shade: (t, a) => 0.86 + Math.sin(a * 7 + Math.sin(t * 9) * 3) * 0.28,
        },
        { color: '#3f9a8a', top: '#a8ecc8' },
      ),
      ...sponge(0.24, 0.16, 0.56, 0.4, 0.075),
      ...sponge(0.36, 0.14, 0.62, 0.28, 0.065),
      ...sponge(0.2, 0.14, 0.7, 0.22, 0.055),
      ...starfish(
        [0.08, 0.98, 0.47],
        0.18,
        { color: '#e0592f', top: '#ffa56e' },
        [1.32, 0.1, 0],
      ),
      // Des balanes, par grappes.
      ...Array.from({ length: 16 }, (_, i) => {
        const a = hash(i, 2) * 1.9 - 0.95
        const y = 0.46 + hash(i, 3) * 0.75
        const r = 0.58 - Math.max(0, y - 0.7) * 0.18
        return drum(0.016, 0.042, 0.05, 8, {
          color: '#cfc9b4',
          top: '#fffbea',
          at: [Math.sin(a) * r, y, Math.cos(a) * r * 0.86 - 0.1],
          turn: [1.35, 0, -a * 0.9],
        })
      }),
      ...rubble({ color: '#a89c80', top: '#f0e6cc' }, 10, 0.72),
    ]),
  )
}

/** Une cargaison échouée : caisses, tonneaux cerclés, ancre et cordage. */
export const cargo = () => {
  const wood = { color: '#8a5f3c', top: '#cfa070' }
  const trim = { color: '#5b3d28', top: '#94694a' }
  const iron = { color: '#3a3d45', top: '#8d939c' }
  const crate = ([x, y, z]: At, s: number, turn: number, seed: number) => {
    const boards = [0, 1, 2, 3]
    const parts = [
      box(s * 0.94, s * 0.94, s * 0.94, { color: '#3b281b' }),
      // Quatre planches par face, jointes à claire-voie.
      ...boards.flatMap((i) => {
        const at = ((i + 0.5) / 4 - 0.5) * s
        const wide = s / 4 - 0.018
        return [
          ...[-1, 1].map((k) =>
            plank(s * 0.98, wide, 0.03, seed + i, {
              ...wood,
              at: [0, at, k * s * 0.49],
            }),
          ),
          ...[-1, 1].map((k) =>
            plank(0.03, wide, s * 0.98, seed + i + 9, {
              ...wood,
              at: [k * s * 0.49, at, 0],
            }),
          ),
          plank(wide, 0.03, s * 0.98, seed + i + 5, {
            ...wood,
            at: [at, s * 0.49, 0],
          }),
        ]
      }),
      ...[-1, 1].flatMap((i) =>
        [-1, 1].flatMap((j) => [
          plank(s * 0.14, s * 1.06, s * 0.14, seed + 2, {
            ...trim,
            at: [i * s * 0.47, 0, j * s * 0.47],
          }),
          plank(s * 1.06, s * 0.13, s * 0.13, seed + 3, {
            ...trim,
            at: [0, i * s * 0.47, j * s * 0.47],
          }),
          plank(s * 0.13, s * 0.13, s * 1.06, seed + 4, {
            ...trim,
            at: [i * s * 0.47, j * s * 0.47, 0],
          }),
          // Les ferrures d'angle et leurs clous.
          box(s * 0.2, s * 0.2, s * 0.2, {
            ...iron,
            at: [i * s * 0.46, j * s * 0.46, s * 0.46],
          }),
          blob(
            0.016,
            1,
            0,
            { color: '#d8dde2', at: [i * s * 0.46, j * s * 0.46, s * 0.575] },
            1,
          ),
        ]),
      ),
      plank(s * 0.12, s * 1.15, 0.035, seed + 6, {
        ...trim,
        at: [0, 0, s * 0.52],
        turn: [0, 0, 0.78],
      }),
    ]
    return parts.map((g) => g.rotateY(turn).translate(x, y, z))
  }
  const barrel = (x: number, z: number, seed: number) => {
    const STAVES = 12
    const stave = (a: number) => Math.abs(Math.sin((a * STAVES) / 2)) ** 0.35
    const girth = (t: number) => 0.225 + Math.sin(t * Math.PI) * 0.065
    return [
      bole(
        [
          [x, 0.13, z],
          [x, 0.5, z],
          [x, 0.87, z],
        ],
        {
          sides: STAVES * 5,
          rings: 14,
          radius: (t, a) => girth(t) * (0.95 + stave(a) * 0.05),
          shade: (_, a) =>
            (0.45 + stave(a) * 0.5) *
            (0.88 + hash(Math.floor((a / TAU) * STAVES), seed) * 0.28),
        },
        wood,
      ),
      ...[0.1, 0.32, 0.68, 0.9].flatMap((t) => [
        drum(girth(t) + 0.012, girth(t) + 0.012, 0.055, 28, {
          ...iron,
          at: [x, 0.13 + t * 0.74, z],
        }),
        ...ring(4, girth(t) + 0.014, 0.5).map(([dx, dz]) =>
          blob(
            0.012,
            1,
            0,
            { color: '#d8dde2', at: [x + dx, 0.13 + t * 0.74, z + dz] },
            1,
          ),
        ),
      ]),
      ...[-2, -1, 0, 1, 2].map((i) =>
        plank(0.074, 0.02, 2 * Math.sqrt(0.038 - (i * 0.076) ** 2), i + 5, {
          ...wood,
          at: [x + i * 0.076, 0.875, z],
        }),
      ),
    ]
  }
  const anchor = [
    drum(0.034, 0.042, 1.05, 12, { ...iron, at: [0, 0.55, 0] }),
    plank(0.5, 0.06, 0.06, 3, { ...trim, at: [0, 0.94, 0] }),
    paint(new TorusGeometry(0.085, 0.024, 8, 18), {
      ...iron,
      at: [0, 1.15, 0],
    }),
    limb(
      [
        [-0.34, 0.3, 0],
        [-0.22, 0.09, 0],
        [0, 0.02, 0],
        [0.22, 0.09, 0],
        [0.34, 0.3, 0],
      ],
      0.05,
      0.05,
      iron,
    ),
    ...[-1, 1].map((s) =>
      cone(0.085, 0.17, 4, {
        ...iron,
        at: [s * 0.36, 0.36, 0],
        turn: [0, 0, -s * 0.5],
      }),
    ),
  ].map((g) => g.rotateX(-0.3).rotateZ(0.16).translate(-0.32, 0.12, 0.62))
  return facing(
    model(1.8, [
      ...crate([-0.24, 0.49, -0.24], 0.7, 0.15, 1),
      ...crate([-0.22, 1.11, -0.22], 0.5, 0.65, 12),
      ...barrel(0.46, -0.2, 1),
      ...barrel(0.3, 0.42, 2),
      ...anchor,
      // Une glène de cordage, et son bout qui file.
      ...[0, 1, 2, 3].map((i) =>
        paint(new TorusGeometry(0.16 - i * 0.012, 0.028, 8, 26), {
          color: i % 2 ? '#a88a54' : '#c4a66e',
          top: '#f2e2b4',
          at: [0.66, 0.16 + i * 0.047, 0.22],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      limb(
        [
          [0.6, 0.16, 0.36],
          [0.4, 0.15, 0.74],
          [0.05, 0.15, 0.78],
          [-0.18, 0.3, 0.6],
          [-0.24, 1.1, 0.36],
        ],
        0.024,
        0.024,
        { color: '#b89a63', top: '#ecd9a4' },
      ),
      // La toile, jetée sur la caisse du haut.
      blob(
        0.3,
        4,
        0.12,
        {
          color: '#b9ad92',
          top: '#f4ecd8',
          at: [-0.3, 1.4, -0.24],
          size: [0.95, 0.24, 0.9],
        },
        6,
      ),
      ...starfish(
        [0.02, 0.17, 0.76],
        0.12,
        { color: '#e0592f', top: '#ffa56e' },
        [0, 0.4, 0],
      ),
      ...rubble({ color: '#a89c80', top: '#f0e6cc' }, 6, 0.8),
    ]),
  )
}

// ── Cristal ──────────────────────────────────────────────────────────────────

export const [CYAN, PINK, VIOLET] = ['#1aa9d6', '#cf3fb8', '#6a3be0']
const NIGHT = { color: '#33265f', top: '#9484d0' }
type Point = readonly [
  x: number,
  z: number,
  r: number,
  h: number,
  lean: number,
  tint: string,
]
const points = (list: readonly Point[], glow: number, y = 0.02) =>
  list.map(([x, z, r, h, lean, tint], i) =>
    gem(r, h, i + 5, {
      color: tint,
      top: PALE[tint],
      glow,
      at: [x, y, z],
      turn: [z * lean, x * 5, -x * lean],
    }),
  )
/** Une croûte de petites pointes, tout autour du pied. */
const druse = (n: number, r: number, tints: string[]): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const a = i * 2.39996
    const far = r * (0.72 + hash(i, n) * 0.38)
    return [
      Math.cos(a) * far,
      Math.sin(a) * far,
      0.045 + hash(i, n, 2) * 0.05,
      0.24 + hash(i, n, 3) * 0.3,
      0.75,
      tints[i % tints.length],
    ] as const
  })

export const cluster = (lead: string, second: string, third: string) =>
  model(2.4, [
    crag(0.62, 8, {
      ...NIGHT,
      cracks: 5,
      at: [0, 0.2, 0],
      size: [1.15, 0.6, 1.15],
    }),
    ...points(
      [
        [0, 0, 0.36, 2.35, 0.06, lead],
        [0.4, 0.1, 0.24, 1.6, 0.6, second],
        [-0.38, 0.16, 0.25, 1.75, 0.55, third],
        [0.08, 0.44, 0.19, 1.1, 0.7, lead],
        [-0.1, -0.42, 0.2, 1.4, 0.6, second],
        [0.24, 0.3, 0.12, 1.5, 0.4, third],
        [-0.24, 0.34, 0.11, 1.3, 0.5, second],
        [0.52, 0.42, 0.11, 0.75, 0.5, third],
        [-0.55, 0.45, 0.1, 0.7, 0.5, second],
        [0.34, -0.36, 0.13, 1.05, 0.6, lead],
        [-0.6, -0.12, 0.1, 0.8, 0.6, lead],
      ],
      0.28,
    ),
    ...points(druse(20, 0.62, [lead, second, third]), 0.34, 0.16),
    ...rubble(NIGHT, 8, 0.76),
  ])

/** Oriente vers `to` ce qui est modelé debout. */
const aim = (x: number, y: number, z: number): At => {
  const {
    x: rx,
    y: ry,
    z: rz,
  } = new Euler().setFromQuaternion(
    new Quaternion().setFromUnitVectors(
      new Vector3(0, 1, 0),
      new Vector3(x, y, z).normalize(),
    ),
  )
  return [rx, ry, rz]
}

type Split = {
  /** Demi-largeur, demi-hauteur et profondeur de la pierre. */
  size: At
  seed: number
  /** Du bord au fond du creux. */
  tints: readonly string[]
  gems: number
}

/**
 * Une demi-géode, coupe tournée vers +z : la croûte rugueuse, les liserés
 * d'agate sur la tranche, le creux tapissé de cristaux.
 */
const split = ({ size: [w, h, d], seed, tints, gems }: Split) => {
  const HOLLOW = 0.8
  // Plus étroite en haut qu'en bas, et jamais tout à fait ronde.
  const outline = (a: number): [number, number] => {
    const wobble =
      1 + Math.sin(a * 3 + seed) * 0.035 + Math.sin(a * 7 + seed * 2) * 0.018
    return [
      Math.cos(a) * w * (1 - Math.sin(a) * 0.17) * wobble,
      Math.sin(a) * h * wobble,
    ]
  }
  const arc = (n: number, at: (t: number) => [number, number]) =>
    Array.from({ length: n + 1 }, (_, i) => at((i / n) * (Math.PI / 2)))
  const LAYERS = [
    ['#8f7fc4', 1, 0.94],
    ['#e6dafa', 0.94, 0.91],
    ['#7a5cc0', 0.91, 0.85],
    ['#f4e6ff', 0.85, HOLLOW],
  ] as const
  const pit = (k: number) => -d * 0.72 * Math.sqrt(1 - (k / HOLLOW) ** 2)
  return [
    husk(
      {
        outline,
        rows: arc(22, (t) => [Math.sin(t), -d * Math.cos(t)]),
        // La croûte se bosselle, mais la tranche reste nette.
        bump: (v) =>
          (roughness(v, 2.4, seed) * 0.5 + roughness(v, 7, seed) * 0.16) *
          Math.min(1, -v.z / (d * 0.3)),
        shade: (v) => 0.95 + roughness(v, 6, seed) * 1.3,
      },
      NIGHT,
    ),
    ...LAYERS.map(([color, from, to]) =>
      husk(
        {
          outline,
          rows: [
            [from, -(1 - from) * 0.12],
            [to, -(1 - to) * 0.12],
          ],
        },
        { color, glow: 0.1 },
      ),
    ),
    husk(
      {
        outline,
        rows: arc(10, (t) => {
          const k = HOLLOW * Math.cos(t)
          return [k, pit(k) - 0.03]
        }),
      },
      { color: '#2c1470', top: '#5a34b8', glow: 0.2 },
    ),
    ...Array.from({ length: gems }, (_, i) => {
      const a = i * 2.39996
      const far = Math.sqrt((i + 0.5) / gems)
      const k = far * HOLLOW * 0.95
      const [ox, oy] = outline(a)
      const [x, y] = [ox * k, oy * k]
      // De petites pointes au bord, de grandes au fond.
      const long = (0.34 - far * 0.1) * (0.75 + hash(i, seed, 1) * 0.6)
      const tint =
        tints[
          Math.min(
            tints.length - 1,
            Math.floor((1 - far + hash(i, seed, 2) * 0.16) * tints.length),
          )
        ]
      return gem(long * 0.32, long * (h + 0.35), i + seed, {
        color: tint,
        top: PALE[tint] ?? '#ffe3fb',
        glow: 0.32,
        at: [x, y, pit(k) - 0.02],
        turn: aim(-x * 0.55, 0.3 - y * 0.25, 0.8),
      })
    }),
  ]
}

/** Une géode dressée, fendue de haut en bas ; son autre moitié gît au pied. */
export const geode = () =>
  facing(
    model(2.2, [
      ...split({
        size: [0.66, 1.02, 0.62],
        seed: 3,
        tints: [VIOLET, VIOLET, PINK],
        gems: 120,
      }).map((g) => g.rotateX(-0.2).translate(-0.08, 1.06, 0.02)),
      ...split({
        size: [0.3, 0.34, 0.24],
        seed: 8,
        tints: [VIOLET, PINK],
        gems: 34,
      }).map((g) =>
        g.rotateZ(0.7).rotateX(-0.95).rotateY(-0.25).translate(0.44, 0.4, 0.5),
      ),
      // Les blocs qui la calent.
      crag(0.4, 9, { ...NIGHT, at: [-0.5, 0.2, 0.2], size: [1, 0.75, 0.95] }),
      crag(0.36, 4, { ...NIGHT, at: [0.5, 0.2, -0.1], size: [1, 0.9, 1] }),
      crag(0.26, 6, { ...NIGHT, at: [-0.12, 0.14, 0.5], size: [1.3, 0.6, 1] }),
      ...points(
        [
          [-0.66, 0.42, 0.08, 0.5, 0.5, VIOLET],
          [-0.52, 0.56, 0.055, 0.3, 0.6, PINK],
          [0.7, 0.16, 0.07, 0.44, 0.5, VIOLET],
        ],
        0.32,
        0.08,
      ),
      ...rubble(NIGHT, 9, 0.76),
    ]),
  )

/** Des crocs de pierre dressés en cercle, un grand brillant suspendu entre eux. */
export const heartstone = () => {
  const claw = (a: number, long: number, r: number, seed: number) => {
    const [x, z] = [Math.cos(a), Math.sin(a)]
    const at = (out: number, y: number): At => [x * out, y, z * out]
    return bole(
      [
        at(0.5, 0.05),
        at(0.74, long * 0.34),
        at(0.7, long * 0.7),
        at(0.42, long),
      ],
      {
        sides: 28,
        rings: 34,
        radius: (t, b) =>
          r *
          (1 - t ** 1.5 * 0.94) *
          (1 +
            Math.sin(b * 5 + seed + t * 2) * 0.09 +
            Math.sin(t * 34 + Math.sin(b * 2 + seed) * 1.4) * 0.045),
        shade: (t, b) =>
          0.92 +
          Math.sin(t * 34 + Math.sin(b * 2 + seed) * 1.4) * 0.16 +
          hash(Math.floor(t * 34), Math.floor(b * 4), seed) * 0.12,
      },
      { ...NIGHT, top: '#b9a8f0' },
    )
  }
  const pink = { color: '#c22fa8', top: '#ffb4ee', glow: 0.42 }
  return model(2.4, [
    crag(0.72, 5, {
      ...NIGHT,
      cracks: 5,
      at: [0, 0.14, 0],
      size: [1, 0.42, 1],
    }),
    // Les plus courts devant : ils ne cachent pas la pierre.
    claw(2.36, 1.05, 0.2, 1),
    claw(0.9, 1.5, 0.21, 2),
    claw(3.9, 1.6, 0.22, 3),
    claw(5.4, 1.95, 0.23, 4),
    brilliant(0.44, 0.62, 0.82, 2, {
      ...pink,
      at: [0, 1.4, 0],
      turn: [0, 0.3, 0.1],
    }),
    // Des éclats restés en suspens autour d'elle.
    ...ring(6, 0.56, 1.7).map(([x, z], i) =>
      brilliant(0.055 + hash(i, 3) * 0.03, 0.09, 0.13, i, {
        ...pink,
        glow: 0.55,
        at: [x, 0.86 + hash(i, 5) * 1.05, z],
        turn: [hash(i, 6), i, hash(i, 7)],
      }),
    ),
    // La lueur qu'elle laisse dans la roche.
    drum(0.3, 0.36, 0.05, 24, {
      color: '#ff8ae6',
      glow: 0.85,
      at: [0, 0.41, 0],
    }),
    ...ring(7, 0.33, 2.1).map(([x, z], i) =>
      crag(0.1 + hash(i, 8) * 0.04, i + 3, { ...NIGHT, at: [x, 0.4, z] }),
    ),
    ...points(
      [
        [0.02, 0.7, 0.07, 0.36, 0.5, CYAN],
        [-0.66, 0.1, 0.06, 0.3, 0.5, CYAN],
      ],
      0.32,
      0.1,
    ),
    ...rubble(NIGHT, 9, 0.76),
  ])
}

// ── Sable ────────────────────────────────────────────────────────────────────

const SANDSTONE = { color: '#cf9b5c', top: '#f8dfae' }
const DUNE = { color: '#dcb46e', top: '#f8e3ac' }
const dunes = (n: number, r = 0.62): BufferGeometry[] =>
  ring(n, r, 0.9).map(([x, z], i) =>
    blob(
      0.22 + hash(i, n) * 0.07,
      i,
      0.06,
      { ...DUNE, at: [x, 0.13, z], size: [1.15, 0.38, 1] },
      3,
    ),
  )

/** Une cheminée de fées : des strates rongées par le vent, un chapeau dur. */
export const hoodoo = () => {
  const bands = {
    colors: ['#a85f3a', '#e2a868', '#c27a48', '#f0c78a', '#b56c42', '#d99258'],
    pitch: 0.105,
  }
  /** Le vent creuse les couches tendres, laisse les dures en corniche. */
  const strata = (y: number, seed: number) =>
    Math.sin(y * 27 + seed) * 0.032 +
    Math.sin(y * 61 + seed * 2) * 0.014 +
    Math.sin(y * 9 + seed) * 0.05
  const spire = (x: number, z: number, h: number, r: number, seed: number) =>
    bole(
      [
        [x, 0.08, z],
        [x + 0.05, h * 0.5, z - 0.02],
        [x, h, z],
      ],
      {
        sides: 48,
        rings: 60,
        radius: (t, a) =>
          r * (1 - t * 0.52) +
          strata(t * h, seed) * (r / 0.6 + 0.2) +
          Math.sin(a * 3 + seed + t * 2) * r * 0.07 +
          Math.sin(a * 11 + t * 5) * 0.012,
        shade: (t, a) =>
          0.9 +
          strata(t * h, seed) * 3.4 +
          Math.sin(a * 11 + t * 5) * 0.08 -
          (Math.sin(a * 4 + seed) > 0.9 ? 0.2 : 0),
      },
      { ...SANDSTONE, bands },
    )
  return model(2.2, [
    spire(-0.06, -0.06, 1.72, 0.6, 1),
    spire(0.46, 0.34, 0.95, 0.32, 4),
    spire(-0.52, 0.42, 0.55, 0.22, 7),
    crag(0.5, 11, {
      color: '#7f452c',
      top: '#d9966a',
      cracks: 4,
      at: [-0.04, 1.86, -0.06],
      size: [1.15, 0.5, 1.05],
    }),
    crag(0.27, 13, {
      color: '#7f452c',
      top: '#d9966a',
      at: [0.47, 1.04, 0.34],
      size: [1.15, 0.5, 1.05],
    }),
    ...skull([0.02, 0.15, 0.66], 0.1, 0.3),
    // Les cornes d'un bœuf qui n'est pas allé plus loin.
    ...[-1, 1].map((s) =>
      limb(
        [
          [0.02 + s * 0.08, 0.27, 0.66],
          [0.02 + s * 0.2, 0.3, 0.68],
          [0.02 + s * 0.25, 0.42, 0.7],
        ],
        0.032,
        0.008,
        { color: '#8f7f66', top: '#f1e9d6' },
      ),
    ),
    ...tuft(-0.32, 0.7, { color: '#a8873f', top: '#ecd07c' }),
    ...tuft(0.72, 0.02, { color: '#a8873f', top: '#ecd07c' }),
    ...rubble({ color: '#9a5a36', top: '#eebf88' }, 11, 0.74),
  ])
}

/** Un obélisque brisé, ses signes peints, sa pointe d'or à terre. */
export const brokenObelisk = () => {
  const gold = { color: '#cf8c1f', top: '#ffe695', glow: 0.12 }
  const teal = { color: '#1f807c', top: '#64d2c0' }
  const clay = { color: '#a83f2a', top: '#e8785a' }
  const square = Math.PI / 4
  /** Les faces fuient vers le haut : la gravure les suit. */
  const front = (y: number) => 0.342 - (y - 0.45) * 0.054
  const carve = { color: '#7a4f2a' }
  const mark = (x: number, y: number, w: number, h: number, p: Paint = carve) =>
    box(w, h, 0.026, { ...p, at: [x, y, front(y)] })
  const side = (parts: BufferGeometry[]) =>
    parts.flatMap((g) => [g, g.clone().rotateY(-Math.PI / 2)])
  return facing(
    model(2.1, [
      hewn(1.1, 0.2, 1.1, 1, { ...SANDSTONE, at: [0, 0.2, 0] }),
      hewn(0.86, 0.2, 0.86, 2, { ...SANDSTONE, at: [0, 0.38, 0] }),
      bole(
        [
          [0, 0.44, 0],
          [0, 1.1, 0],
          [0, 1.72, 0],
        ],
        {
          sides: 72,
          rings: 26,
          // Un fût carré : la distance au bord d'un carré arrondi.
          radius: (t, a) =>
            (0.342 - t * 0.066) /
            (Math.abs(Math.cos(a)) ** 9 + Math.abs(Math.sin(a)) ** 9) **
              (1 / 9),
          shade: (t, a) =>
            0.92 +
            Math.sin(a * 5 + t * 13) * Math.sin(t * 31) * 0.07 +
            hash(Math.floor(t * 26), Math.floor(a * 9)) * 0.1,
          rim: (a) =>
            Math.sin(a + 0.6) * 0.16 + hash(Math.floor(a * 3), 7) * 0.1,
        },
        SANDSTONE,
      ),
      ...[
        [0.52, 0.1, gold],
        [0.64, 0.035, teal],
        [1.46, 0.035, clay],
        [1.53, 0.08, teal],
      ].map(([y, h, p]) =>
        drum(
          (front(y as number) + 0.012) * Math.SQRT2,
          (front(y as number) + 0.012) * Math.SQRT2,
          h as number,
          4,
          {
            ...(p as Paint),
            flat: true,
            at: [0, y as number, 0],
            turn: [0, square, 0],
          },
        ),
      ),
      // Le cartouche et ses signes, sur les deux faces visibles.
      ...side([
        mark(-0.17, 1.05, 0.018, 0.74),
        mark(0.17, 1.05, 0.018, 0.74),
        mark(0, 1.42, 0.35, 0.018),
        mark(0, 0.69, 0.35, 0.018),
        // L'œil.
        mark(0, 1.32, 0.2, 0.024, teal),
        blob(
          0.034,
          1,
          0,
          { ...teal, at: [0.01, 1.285, front(1.28)], size: [1, 1, 0.5] },
          2,
        ),
        mark(0.05, 1.22, 0.02, 0.09, teal),
        mark(0.08, 1.24, 0.07, 0.02, teal),
        // La croix ansée.
        paint(new TorusGeometry(0.042, 0.014, 6, 18), {
          ...gold,
          at: [0, 1.11, front(1.11)],
          size: [0.8, 1.2, 1],
        }),
        mark(0, 0.99, 0.024, 0.13, gold),
        mark(0, 1.045, 0.13, 0.024, gold),
        // L'eau, en chevrons.
        ...[-2, -1, 0, 1, 2].map((i) =>
          box(0.06, 0.018, 0.026, {
            ...clay,
            at: [i * 0.052, 0.86, front(0.86)],
            turn: [0, 0, i % 2 ? 0.7 : -0.7],
          }),
        ),
        ...[-0.09, 0, 0.09].map((x) => mark(x, 0.77, 0.045, 0.045)),
      ]),
      // La pointe, tombée au pied, brisée net.
      ...[
        drum(0.22, 0.32, 0.44, 4, { ...SANDSTONE, flat: true, at: [0, 0, 0] }),
        crag(0.2, 5, {
          ...SANDSTONE,
          at: [0, -0.22, 0],
          size: [1.05, 0.5, 1.05],
        }),
        drum(0.235, 0.255, 0.06, 4, { ...teal, flat: true, at: [0, 0.12, 0] }),
        cone(0.225, 0.3, 4, { ...gold, flat: true, at: [0, 0.37, 0] }),
      ].map((g) =>
        g
          .rotateY(square)
          .rotateX(Math.PI / 2 - 0.12)
          .rotateY(0.9)
          .translate(0.42, 0.3, 0.6),
      ),
      ...dunes(7, 0.6),
      ...tuft(-0.62, 0.5, { color: '#a8873f', top: '#ecd07c' }),
      ...rubble(SANDSTONE, 7, 0.78),
    ]),
  )
}
