// Ce qui bloque une case : plusieurs modèles par décor, chacun lisible d'un
// coup d'œil, plus haut qu'une carte et tenu dans l'hexagone.
import { type BufferGeometry, TorusGeometry } from 'three'

import type { ThemeId } from '../../boardThemes.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  foliage,
  limb,
  type Paint,
  paint,
  pillar,
  rock,
  shard,
} from '../modeling.ts'
import {
  arch,
  BARK,
  blades,
  crystals,
  gable,
  model,
  type PropModel,
  petals,
  ring,
} from './shared.ts'

/** Le pied d'un obstacle : ce qui l'ancre à sa case. */
const rubble = (color: string, top: string, cap?: string): BufferGeometry[] =>
  ring(6, 0.66, 0.4).map(([x, z], i) =>
    rock(0.1 + (i % 3) * 0.045, i + 20, {
      color,
      top,
      cap,
      at: [x, 0.16, z],
    }),
  )
const tuft = (x: number, z: number, p: Paint): BufferGeometry[] =>
  blades(6, 0.34, 0.12, 0.03, p).map((g) => g.translate(x, 0.12, z))
const facing = (made: PropModel): PropModel => ({ ...made, faces: true })

// ── Prairie ──────────────────────────────────────────────────────────────────

const GRASS = { color: '#5a8f37', top: '#b9d765' }

/** Un bloc erratique fendu, coiffé d'herbe et de fleurs. */
const mossyRock = () => {
  const p = { color: '#77736a', top: '#cbc4b4', cap: '#86ab4a' }
  return model(1.9, [
    rock(0.76, 11, { ...p, at: [-0.08, 0.6, -0.04], size: [1.02, 1.05, 0.95] }),
    rock(0.46, 23, { ...p, at: [-0.14, 1.28, -0.06], size: [1.1, 0.75, 1] }),
    rock(0.46, 14, { ...p, at: [0.42, 0.42, 0.24], size: [0.85, 1.1, 0.85] }),
    rock(0.3, 9, { ...p, at: [-0.42, 0.26, 0.42] }),
    ...tuft(0.1, 0.66, GRASS),
    ...tuft(-0.62, 0.05, GRASS),
    ...tuft(-0.12, 0, GRASS).map((g) => g.translate(0, 1.42, -0.06)),
    ...petals([0.5, 0.92, 0.3], 0.1, '#ff9fb8', '#ffd35a'),
    ...petals([0.28, 0.98, 0.42], 0.08, '#fff4e0', '#ffd35a'),
  ])
}

/** Une souche géante, creuse, où poussent des champignons. */
const stump = () => {
  const wood = { color: '#5d4030', top: '#a07a52' }
  const cap = (x: number, y: number, z: number, r: number) => [
    drum(r * 0.32, r * 0.42, r * 1.3, 10, {
      color: '#e8dcc2',
      at: [x, y, z],
    }),
    blob(
      r,
      1,
      0,
      {
        color: '#b8402f',
        top: '#ea6a4e',
        at: [x, y + r * 0.8, z],
        size: [1, 0.62, 1],
      },
      3,
    ),
  ]
  return model(1.6, [
    drum(0.5, 0.66, 1.15, 12, { ...wood, at: [0, 0.68, 0] }),
    // L'aubier, et ses cernes.
    drum(0.46, 0.46, 0.05, 20, { color: '#d9b27c', at: [0, 1.26, 0] }),
    drum(0.31, 0.31, 0.05, 20, { color: '#b98a55', at: [0, 1.275, 0] }),
    drum(0.16, 0.16, 0.05, 20, { color: '#e2c08c', at: [0, 1.29, 0] }),
    // L'écorce éclatée dépasse de la coupe.
    ...ring(13, 0.49).map(([x, z, a], i) =>
      box(0.22, 0.24 + ((i * 5) % 7) * 0.07, 0.09, {
        ...wood,
        at: [x, 1.22, z],
        turn: [0, -a + Math.PI / 2, 0],
      }),
    ),
    ...ring(6, 0.5, 0.3).map(([x, z]) =>
      limb(
        [
          [x * 0.9, 0.5, z * 0.9],
          [x * 1.2, 0.24, z * 1.2],
          [x * 1.55, 0.1, z * 1.55],
        ],
        0.15,
        0.05,
        BARK,
      ),
    ),
    ...cap(0.36, 0.28, 0.58, 0.17),
    ...cap(0.56, 0.22, 0.38, 0.11),
    ...cap(-0.5, 0.78, 0.34, 0.12),
    foliage(0.22, 4, 0.1, {
      color: '#3f7a35',
      top: '#a5cf52',
      at: [-0.42, 0.24, 0.5],
    }),
    ...tuft(-0.1, 0.74, GRASS),
  ])
}

/** Un tas de rondins, calé par deux pieux. */
const logs = () => {
  const bark = { color: '#6b4a33', top: '#a87b50' }
  const log = (y: number, z: number, long: number) => [
    drum(0.25, 0.25, long, 14, {
      ...bark,
      at: [0, y, z],
      turn: [0, 0, Math.PI / 2],
    }),
    ...[-1, 1].flatMap((s) => [
      drum(0.21, 0.21, 0.04, 14, {
        color: '#e0bb84',
        at: [(s * long) / 2, y, z],
        turn: [0, 0, Math.PI / 2],
      }),
      drum(0.1, 0.1, 0.05, 12, {
        color: '#b98a55',
        at: [(s * long) / 2, y, z],
        turn: [0, 0, Math.PI / 2],
      }),
    ]),
  ]
  return model(1.5, [
    ...log(0.36, -0.46, 1.3),
    ...log(0.36, 0, 1.4),
    ...log(0.36, 0.46, 1.25),
    ...log(0.77, -0.23, 1.3),
    ...log(0.77, 0.23, 1.2),
    ...log(1.18, 0, 1.25),
    ...[-0.72, 0.72].map((z) =>
      drum(0.05, 0.06, 1.1, 8, { ...bark, at: [0.3, 0.6, z] }),
    ),
    foliage(0.16, 3, 0.1, {
      color: '#5a8f37',
      top: '#a5cf52',
      at: [-0.3, 1.42, 0.05],
      size: [1.6, 0.4, 1],
    }),
    ...tuft(0.5, 0.72, GRASS),
  ])
}

// ── Lave ─────────────────────────────────────────────────────────────────────

const BASALT = { color: '#2f2d38', top: '#75727f' }
const MOLTEN = { color: '#f0602a', top: '#ffc65e', glow: 0.75 }

/** Un orgue de basalte, d'où la lave suinte. */
const organ = () =>
  model(2.2, [
    ...(
      [
        [0, 0, 2.05],
        [0.43, 0.04, 1.6],
        [-0.42, 0.06, 1.75],
        [0.22, 0.4, 1.1],
        [-0.2, 0.42, 1.35],
        [-0.22, -0.4, 1.9],
        [0.24, -0.4, 1.45],
        [0.6, 0.38, 0.55],
        [-0.6, 0.42, 0.7],
      ] as const
    ).map(([x, z, h]) =>
      drum(0.235, 0.245, h, 6, {
        ...BASALT,
        flat: true,
        at: [x, 0.1 + h / 2, z],
      }),
    ),
    ...(
      [
        [0.02, 0.24, 1.05],
        [0.44, 0.27, 0.6],
        [-0.41, 0.3, 0.72],
      ] as const
    ).map(([x, z, h]) =>
      box(0.07, h, 0.06, { ...MOLTEN, at: [x, 0.12 + h / 2, z] }),
    ),
    ...ring(5, 0.68, 0.9).map(([x, z], i) =>
      blob(
        0.13,
        i,
        0.1,
        { ...MOLTEN, at: [x, 0.13, z], size: [1.5, 0.35, 1.2] },
        2,
      ),
    ),
  ])

/** Un bloc d'obsidienne éclaté : son cœur est encore en fusion. */
const emberRock = () =>
  model(1.9, [
    blob(0.5, 3, 0.05, {
      ...MOLTEN,
      at: [0, 0.72, 0],
      size: [1, 1.35, 1],
    }),
    // Des écailles froides, disjointes, laissent voir le cœur.
    ...Array.from({ length: 11 }, (_, i) => {
      const y = 0.22 + (i / 10) * 1.24
      const a = i * 2.39996
      const r = 0.42 * Math.sin(Math.acos(Math.min(1, (y - 0.5) / 1.15)))
      return rock(0.33 - i * 0.007, i + 3, {
        ...BASALT,
        at: [Math.cos(a) * r, y, Math.sin(a) * r],
        turn: [0, a, 0],
      })
    }),
    ...rubble(BASALT.color, BASALT.top),
  ])

// ── Eau ──────────────────────────────────────────────────────────────────────

/** Un pinacle de récif, couvert de coraux et de coquillages. */
const reef = () => {
  const p = { color: '#6f8583', top: '#d2d4c0', cap: '#e4d6a8' }
  const branch = (x: number, z: number, y: number, tint: Paint) =>
    ring(4, 1, x * 5).map(([dx, dz], i) =>
      limb(
        [
          [x, y, z],
          [x + dx * 0.1, y + 0.2, z + dz * 0.1],
          [x + dx * 0.2, y + 0.36 + (i % 2) * 0.12, z + dz * 0.2],
        ],
        0.055,
        0.035,
        tint,
      ),
    )
  return model(1.9, [
    rock(0.66, 12, { ...p, at: [0, 0.62, -0.06], size: [0.95, 1.25, 0.9] }),
    rock(0.4, 6, { ...p, at: [0.42, 0.36, 0.3] }),
    rock(0.34, 17, { ...p, at: [-0.45, 0.3, 0.3] }),
    ...branch(0.42, 0.42, 0.62, { color: '#d8506a', top: '#ffa79f' }),
    ...branch(-0.5, 0.36, 0.5, { color: '#e07a2f', top: '#ffd07a' }),
    ...branch(0.05, 0.02, 1.38, { color: '#8a5bc4', top: '#d6b0f2' }),
    ...ring(5, 0.07).map(([x, z, a]) =>
      cone(0.05, 0.19, 6, {
        color: '#ef7d4a',
        top: '#ffb07a',
        at: [0.02 + x, 0.3 + z, 0.66],
        turn: [0, 0, a - Math.PI / 2],
      }),
    ),
    ...rubble('#a89c80', '#f0e6cc'),
  ])
}

/** Une cargaison échouée : caisses cerclées, tonneaux, cordage. */
const cargo = () => {
  const wood = { color: '#8a5f3c', top: '#c9986a' }
  const trim = { color: '#5b3d28', top: '#8f6644' }
  const crate = (
    [x, y, z]: readonly [number, number, number],
    s: number,
    turn: number,
  ) => {
    const parts = [
      box(s, s, s, { ...wood, at: [0, 0, 0] }),
      ...[-1, 1].flatMap((i) =>
        [-1, 1].flatMap((j) => [
          box(s * 0.14, s * 1.04, s * 0.14, {
            ...trim,
            at: [i * s * 0.46, 0, j * s * 0.46],
          }),
          box(s * 1.04, s * 0.13, s * 0.13, {
            ...trim,
            at: [0, i * s * 0.46, j * s * 0.46],
          }),
          box(s * 0.13, s * 0.13, s * 1.04, {
            ...trim,
            at: [i * s * 0.46, j * s * 0.46, 0],
          }),
        ]),
      ),
      box(s * 0.12, s * 1.15, 0.03, {
        ...trim,
        at: [0, 0, s * 0.505],
        turn: [0, 0, 0.78],
      }),
    ]
    return parts.map((g) => g.rotateY(turn).translate(x, y, z))
  }
  const barrel = (x: number, z: number) => [
    drum(0.23, 0.29, 0.36, 16, { ...wood, at: [x, 0.68, z] }),
    drum(0.29, 0.23, 0.36, 16, { ...wood, at: [x, 0.32, z] }),
    ...[0.28, 0.5, 0.72].map((y) =>
      drum(0.29, 0.29, 0.05, 16, { color: '#4c4a4f', at: [x, y, z] }),
    ),
    drum(0.19, 0.19, 0.03, 16, { ...trim, at: [x, 0.87, z] }),
  ]
  return facing(
    model(1.7, [
      ...crate([-0.22, 0.47, -0.2], 0.72, 0.15),
      ...crate([-0.2, 1.1, -0.18], 0.52, 0.65),
      ...barrel(0.46, -0.16),
      ...barrel(0.24, 0.44),
      ...[0, 1, 2].map((i) =>
        paint(new TorusGeometry(0.17 - i * 0.012, 0.035, 8, 22), {
          color: '#b89a63',
          top: '#ecd9a4',
          at: [-0.42, 0.17 + i * 0.06, 0.48],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
    ]),
  )
}

// ── Cristal ──────────────────────────────────────────────────────────────────

const [CYAN, PINK, VIOLET] = ['#1aa9d6', '#cf3fb8', '#6a3be0']
const NIGHT = { color: '#3f3170', top: '#8a78c8' }

const cluster = (lead: string, second: string, third: string) =>
  model(2.4, [
    rock(0.6, 8, { ...NIGHT, at: [0, 0.2, 0], size: [1.15, 0.6, 1.15] }),
    ...crystals(
      [
        [0, 0, 0.36, 2.35, 0.06, lead],
        [0.4, 0.1, 0.24, 1.6, 0.6, second],
        [-0.38, 0.16, 0.25, 1.75, 0.55, third],
        [0.08, 0.44, 0.19, 1.1, 0.7, lead],
        [-0.1, -0.42, 0.2, 1.4, 0.6, second],
        [0.52, 0.42, 0.11, 0.65, 0.5, third],
        [-0.55, 0.45, 0.1, 0.6, 0.5, second],
      ],
      0.28,
    ),
    ...rubble(NIGHT.color, NIGHT.top),
  ])

/** Une géode fendue : la croûte sombre, le cœur hérissé de pointes. */
const geode = () =>
  facing(
    model(1.8, [
      ...Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * Math.PI * 1.35 - Math.PI * 0.18
        return rock(0.3, i + 5, {
          ...NIGHT,
          at: [Math.cos(a) * 0.6, 0.84 + Math.sin(a) * 0.62, -0.08],
          size: [1, 1, 1.35],
        })
      }),
      blob(0.56, 2, 0.02, {
        color: '#3a1f86',
        top: '#7f5be0',
        glow: 0.25,
        at: [0, 0.82, -0.16],
        size: [1, 1, 0.45],
      }),
      ...Array.from({ length: 15 }, (_, i) => {
        const a = i * 2.39996
        const r = 0.12 + Math.sqrt(i / 15) * 0.38
        const tint = [CYAN, PINK, VIOLET][i % 3]
        return shard(0.07, 0.34 + (i % 4) * 0.07, {
          color: tint,
          top: '#e8dcff',
          glow: 0.35,
          at: [Math.cos(a) * r, 0.82 + Math.sin(a) * r, 0],
          turn: [
            Math.PI / 2 - Math.sin(a) * r * 1.2,
            0,
            -Math.cos(a) * r * 1.2,
          ],
        })
      }),
      ...rubble(NIGHT.color, NIGHT.top),
    ]),
  )

// ── Neige ────────────────────────────────────────────────────────────────────

const SNOW = '#ffffff'
const DRIFT = { color: '#c4dcee', top: SNOW }
const ICE = { color: '#5fb2dc', top: '#effaff' }

const iceSpires = () =>
  model(2.2, [
    blob(0.72, 4, 0.05, { ...DRIFT, at: [0, 0.12, 0], size: [1.1, 0.4, 1.1] }),
    ...(
      [
        [0, 0, 0.33, 2.15, 0.05],
        [0.4, 0.06, 0.24, 1.6, 0.4],
        [-0.36, 0.14, 0.25, 1.75, 0.35],
        [0.1, 0.44, 0.18, 1.05, 0.5],
        [-0.12, -0.4, 0.2, 1.35, 0.4],
        [0.5, 0.46, 0.1, 0.55, 0.4],
      ] as const
    ).map(([x, z, r, h, lean]) =>
      shard(r, h, {
        ...ICE,
        glow: 0.06,
        at: [x, 0.05, z],
        turn: [z * lean, x * 4, -x * lean],
      }),
    ),
  ])

/** Un bonhomme de neige, écharpe au vent. */
const snowman = () => {
  const coal = { color: '#2b2c33', top: '#555863' }
  const scarf = { color: '#b8352f', top: '#ec6a55' }
  return facing(
    model(1.95, [
      blob(0.55, 2, 0.02, { ...DRIFT, at: [0, 0.5, 0], size: [1, 0.9, 1] }),
      blob(0.4, 5, 0.02, { ...DRIFT, at: [0, 1.12, 0] }),
      blob(0.29, 7, 0.02, { ...DRIFT, at: [0, 1.62, 0] }),
      paint(new TorusGeometry(0.25, 0.075, 10, 26), {
        ...scarf,
        at: [0, 1.4, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      box(0.15, 0.44, 0.06, {
        ...scarf,
        at: [0.2, 1.18, 0.32],
        turn: [-0.2, 0.3, 0.16],
      }),
      cone(0.055, 0.34, 10, {
        color: '#e2702a',
        top: '#ffab58',
        at: [0, 1.62, 0.42],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...[-0.1, 0.1].map((x) =>
        blob(0.04, 1, 0, { ...coal, at: [x, 1.71, 0.26] }, 2),
      ),
      ...[0, 1, 2].map((i) =>
        blob(
          0.042,
          1,
          0,
          { ...coal, at: [0, 1.24 - i * 0.15, 0.385 + i * 0.012] },
          2,
        ),
      ),
      drum(0.33, 0.33, 0.05, 20, { ...coal, at: [0, 1.86, -0.02] }),
      drum(0.21, 0.2, 0.32, 20, { ...coal, at: [0, 2.03, -0.02] }),
      drum(0.215, 0.215, 0.07, 20, { ...scarf, at: [0, 1.93, -0.02] }),
      ...[-1, 1].flatMap((s) => [
        limb(
          [
            [s * 0.34, 1.2, 0],
            [s * 0.6, 1.36, 0.06],
            [s * 0.8, 1.6, 0.04],
          ],
          0.035,
          0.018,
          BARK,
        ),
        limb(
          [
            [s * 0.62, 1.38, 0.06],
            [s * 0.76, 1.4, 0.12],
            [s * 0.86, 1.44, 0.14],
          ],
          0.02,
          0.01,
          BARK,
        ),
      ]),
      ...ring(5, 0.62, 0.7).map(([x, z], i) =>
        blob(
          0.22,
          i,
          0.05,
          { ...DRIFT, at: [x, 0.13, z], size: [1.2, 0.5, 1] },
          2,
        ),
      ),
    ]),
  )
}

/** Un rocher sous une épaisse congère, ses glaçons au bord. */
const snowyRock = () => {
  const p = { color: '#6f8297', top: '#b4c6d6', cap: SNOW }
  return model(1.8, [
    rock(0.78, 11, { ...p, at: [-0.04, 0.56, 0], size: [1, 1.05, 0.95] }),
    rock(0.44, 23, { ...p, at: [-0.16, 1.18, -0.08], size: [1.05, 0.9, 1] }),
    rock(0.42, 3, { ...p, at: [0.44, 0.36, 0.28] }),
    blob(0.5, 4, 0.05, {
      ...DRIFT,
      at: [-0.14, 1.42, -0.08],
      size: [0.95, 0.42, 0.9],
    }),
    blob(0.3, 6, 0.05, {
      ...DRIFT,
      at: [0.46, 0.72, 0.28],
      size: [1.1, 0.5, 1],
    }),
    ...ring(7, 0.45, 0.2).map(([x, z], i) =>
      cone(0.045, 0.24 + (i % 3) * 0.1, 7, {
        ...ICE,
        glow: 0.08,
        at: [x - 0.14, 1.26 - (i % 3) * 0.05, z - 0.08],
        turn: [Math.PI, 0, 0],
      }),
    ),
    ...ring(5, 0.62, 0.7).map(([x, z], i) =>
      blob(
        0.24,
        i,
        0.05,
        { ...DRIFT, at: [x, 0.13, z], size: [1.2, 0.5, 1] },
        2,
      ),
    ),
  ])
}

// ── Sable ────────────────────────────────────────────────────────────────────

const SANDSTONE = { color: '#d9a869', top: '#f6dcaa' }

/** Une cheminée de fées : des strates usées par le vent, un chapeau dur. */
const hoodoo = () => {
  const bands = ['#b06a42', '#d99a62', '#c17f50', '#e8b67c', '#b9744a']
  const girth = [0.62, 0.55, 0.47, 0.4, 0.42, 0.36, 0.33]
  return model(2.1, [
    ...girth.map((r, i) =>
      blob(r, i + 2, 0.05, {
        color: bands[i % 5],
        top: '#f0c890',
        at: [Math.sin(i * 1.7) * 0.05, 0.24 + i * 0.22, Math.cos(i) * 0.04],
        size: [1, 0.34 / r / 1.35, 1],
      }),
    ),
    rock(0.5, 11, {
      color: '#8f5134',
      top: '#d08d5c',
      at: [0.03, 1.88, 0],
      size: [1.1, 0.5, 1.05],
    }),
    ...girth.slice(0, 4).map((r, i) =>
      blob(r * 0.55, i + 9, 0.05, {
        color: bands[(i + 2) % 5],
        top: '#f0c890',
        at: [0.44, 0.2 + i * 0.17, 0.32],
        size: [1, 0.5, 1],
      }),
    ),
    ...rubble('#a8683f', '#e8bd84'),
  ])
}

/** Un obélisque brisé, ensablé, cerclé d'or. */
const brokenObelisk = () => {
  const gold = { color: '#d99a2b', top: '#ffe08a', glow: 0.1 }
  const teal = { color: '#2f8f8a', top: '#5cc4b5' }
  const square = Math.PI / 4
  return facing(
    model(2.1, [
      box(1.05, 0.2, 1.05, { ...SANDSTONE, at: [0, 0.2, 0] }),
      box(0.82, 0.2, 0.82, { ...SANDSTONE, at: [0, 0.38, 0] }),
      drum(0.38, 0.48, 1.3, 4, {
        ...SANDSTONE,
        flat: true,
        at: [0, 1.1, 0],
        turn: [0, square, 0],
      }),
      // La cassure, en biseau.
      rock(0.28, 4, {
        ...SANDSTONE,
        at: [0, 1.76, 0],
        size: [1, 0.75, 1],
        turn: [0, 0, 0.4],
      }),
      drum(0.468, 0.474, 0.1, 4, {
        ...gold,
        flat: true,
        at: [0, 0.6, 0],
        turn: [0, square, 0],
      }),
      drum(0.42, 0.426, 0.08, 4, {
        ...teal,
        flat: true,
        at: [0, 1.36, 0],
        turn: [0, square, 0],
      }),
      // Trois signes gravés.
      ...[0.82, 1, 1.18].map((y, i) =>
        box(0.12 + (i % 2) * 0.12, 0.06, 0.03, {
          color: '#9a6a3c',
          at: [0, y, 0.325 - (y - 0.8) * 0.055],
        }),
      ),
      // La pointe, tombée au pied.
      drum(0.2, 0.3, 0.46, 4, {
        ...SANDSTONE,
        flat: true,
        at: [0.56, 0.28, 0.5],
        turn: [Math.PI / 2 - 0.15, 0, -0.9],
      }),
      cone(0.2, 0.26, 4, {
        ...gold,
        flat: true,
        at: [0.84, 0.3, 0.72],
        turn: [Math.PI / 2 - 0.15, 0, -0.9],
      }),
      ...ring(5, 0.6, 0.9).map(([x, z], i) =>
        blob(
          0.25,
          i,
          0.05,
          {
            color: '#e0ba74',
            top: '#f6dfa6',
            at: [x, 0.13, z],
            size: [1.3, 0.4, 1],
          },
          2,
        ),
      ),
    ]),
  )
}

// ── Ruines ───────────────────────────────────────────────────────────────────

const STONE = { color: '#8f887e', top: '#e2dacb' }
const IVY = { color: '#3f6d35', top: '#8db554' }

const brokenColumn = () =>
  model(2, [
    box(1.12, 0.2, 1.12, { ...STONE, at: [0, 0.2, 0] }),
    drum(0.46, 0.52, 0.16, 20, { ...STONE, at: [0, 0.38, 0] }),
    pillar(0.36, 0.41, 1.15, { ...STONE, at: [0, 1, 0] }),
    rock(0.33, 6, {
      ...STONE,
      at: [0.03, 1.6, 0],
      size: [1, 0.7, 1],
      turn: [0, 0, 0.3],
    }),
    pillar(0.24, 0.26, 0.62, {
      ...STONE,
      at: [0.5, 0.34, 0.5],
      turn: [Math.PI / 2, 0, 0.8],
    }),
    // Le lierre monte en spirale.
    ...Array.from({ length: 6 }, (_, i) =>
      foliage(0.15, i + 2, 0.1, {
        ...IVY,
        at: [
          Math.cos(i * 0.75 + 0.6) * 0.38,
          0.5 + i * 0.2,
          Math.sin(i * 0.75 + 0.6) * 0.38,
        ],
      }),
    ),
    foliage(0.22, 9, 0.1, { ...IVY, at: [-0.5, 0.26, 0.42] }),
  ])

/** Un pan de mur percé d'une arche, mangé par le lierre. */
const ruinedWall = () => {
  const block = (
    x: number,
    y: number,
    w: number,
    h = 0.3,
    z = 0,
    turn = 0,
  ): BufferGeometry =>
    box(w, h, 0.42, {
      color: (x * 7 + y * 5) % 1 > 0.4 ? '#8f887e' : '#7f786f',
      top: '#ddd5c6',
      at: [x, y, z],
      turn: [0, 0, turn],
    })
  return facing(
    model(2, [
      box(1.5, 0.14, 0.7, { ...STONE, at: [0, 0.16, 0] }),
      ...[0, 1, 2, 3].flatMap((i) => [
        block(-0.52, 0.38 + i * 0.31, 0.42 - (i % 2) * 0.06),
        block(0.52, 0.38 + i * 0.31, 0.38 + (i % 2) * 0.06),
      ]),
      // Les claveaux de l'arche.
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i / 6) * Math.PI
        return block(
          Math.cos(a) * 0.45,
          1.42 + Math.sin(a) * 0.34,
          0.24,
          0.28,
          0,
          a,
        )
      }),
      block(-0.55, 1.68, 0.36, 0.28),
      block(-0.3, 1.94, 0.4, 0.22),
      ...[
        [0.62, 0.24, 0.52, 0.3],
        [0.2, 0.22, 0.62, 0.9],
      ].map(([x, y, z, turn]) =>
        box(0.34, 0.24, 0.28, { ...STONE, at: [x, y, z], turn: [0, turn, 0] }),
      ),
      foliage(0.26, 3, 0.1, {
        ...IVY,
        at: [-0.62, 1.5, 0.2],
        size: [0.9, 1.7, 0.6],
      }),
      foliage(0.2, 5, 0.1, { ...IVY, at: [-0.2, 2.02, 0.1] }),
      foliage(0.2, 7, 0.1, {
        ...IVY,
        at: [0.62, 0.62, 0.22],
        size: [0.8, 1.6, 0.6],
      }),
    ]),
  )
}

// ── Ombre ────────────────────────────────────────────────────────────────────

const SLATE = { color: '#6f7a7e', top: '#bcc7c5' }
const IRON = { color: '#1f262b', top: '#46525a' }
const MOSS = '#6f8a58'
const CANDLE = { color: '#ff9a3c', top: '#ffe09a', glow: 0.95 }
const candle = (x: number, y: number, z: number, h: number) => [
  drum(0.045, 0.05, h, 10, {
    color: '#cfc6ae',
    top: '#f6efdc',
    at: [x, y + h / 2, z],
  }),
  blob(
    0.04,
    1,
    0,
    { ...CANDLE, at: [x, y + h + 0.05, z], size: [0.8, 1.6, 0.8] },
    2,
  ),
]

/** Un caveau à fronton, sa grille close. */
const crypt = () =>
  facing(
    model(2, [
      box(1.3, 0.14, 1.2, { ...SLATE, cap: MOSS, at: [0, 0.18, 0] }),
      box(1.12, 0.12, 1.04, { ...SLATE, at: [0, 0.3, 0] }),
      box(0.92, 1, 0.8, { ...SLATE, at: [0, 0.84, -0.06] }),
      arch(0.5, 0.82, 0.06, {
        color: '#ff9a3c',
        top: '#ffd98a',
        glow: 0.55,
        at: [0, 0.36, 0.35],
      }),
      ...[-0.16, -0.05, 0.05, 0.16].map((x) =>
        drum(0.014, 0.014, 0.72, 6, { ...IRON, at: [x, 0.7, 0.42] }),
      ),
      box(0.46, 0.035, 0.035, { ...IRON, at: [0, 0.6, 0.42] }),
      box(0.46, 0.035, 0.035, { ...IRON, at: [0, 0.88, 0.42] }),
      ...[-0.4, 0.4].flatMap((x) => [
        drum(0.075, 0.09, 0.98, 14, { ...SLATE, at: [x, 0.84, 0.42] }),
        box(0.22, 0.08, 0.22, { ...SLATE, at: [x, 1.34, 0.42] }),
      ]),
      box(1.12, 0.12, 1.1, { ...SLATE, at: [0, 1.42, 0] }),
      gable(1.12, 0.42, 1.16, {
        ...SLATE,
        cap: MOSS,
        at: [0, 1.48, 0],
        turn: [0, Math.PI / 2, 0],
      }),
      box(0.06, 0.3, 0.06, { ...SLATE, at: [0, 2.02, 0.48] }),
      box(0.2, 0.06, 0.06, { ...SLATE, at: [0, 2.06, 0.48] }),
      ...candle(-0.56, 0.24, 0.52, 0.2),
      ...candle(0.56, 0.24, 0.5, 0.14),
    ]),
  )

/** Un vieil arbre mort au visage creusé, des bougies entre ses racines. */
const hauntedTree = () => {
  const wood = { color: '#38323f', top: '#857d8c' }
  return facing(
    model(2.2, [
      limb(
        [
          [0, 0.05, 0],
          [0.03, 0.6, 0],
          [-0.04, 1.15, 0],
          [0.05, 1.6, 0],
        ],
        0.46,
        0.24,
        wood,
      ),
      ...(
        [
          [0.62, 2.1, 0.05],
          [-0.6, 2, 0.1],
          [0.12, 2.3, -0.2],
          [-0.22, 2.2, 0.25],
        ] as const
      ).flatMap(([x, y, z]) => [
        limb(
          [
            [x * 0.1, 1.42, z * 0.2],
            [x * 0.55, 1.66, z * 0.6],
            [x, y, z],
          ],
          0.14,
          0.025,
          wood,
        ),
        limb(
          [
            [x * 0.6, 1.72, z * 0.6],
            [x * 1.05, 1.75, z + 0.1],
            [x * 1.25, 1.95, z + 0.12],
          ],
          0.05,
          0.012,
          wood,
        ),
      ]),
      // Le visage : deux orbites et une bouche, d'où sourd une lueur.
      ...[-0.15, 0.15].map((x) =>
        blob(
          0.085,
          1,
          0,
          {
            ...CANDLE,
            at: [x, 1.14, 0.29],
            size: [1, 1.25, 0.5],
            turn: [0, 0, x * 3],
          },
          3,
        ),
      ),
      blob(
        0.13,
        1,
        0,
        { ...CANDLE, at: [0, 0.8, 0.34], size: [1.15, 0.75, 0.5] },
        3,
      ),
      ...ring(6, 0.44, 0.3).map(([x, z]) =>
        limb(
          [
            [x * 0.6, 0.5, z * 0.6],
            [x * 1.2, 0.24, z * 1.2],
            [x * 1.75, 0.1, z * 1.75],
          ],
          0.15,
          0.04,
          wood,
        ),
      ),
      ...candle(0.3, 0.13, 0.66, 0.2),
      ...candle(0.44, 0.13, 0.56, 0.13),
      ...candle(-0.4, 0.13, 0.6, 0.16),
      blade([-0.6, 0.14, 0.1], [-0.72, 0.5, 0.16], 0.07, {
        color: '#35566a',
        top: '#86b0b0',
      }),
    ]),
  )
}

export const BLOCKERS: Record<ThemeId, () => PropModel[]> = {
  meadow: () => [mossyRock(), stump(), logs()],
  lava: () => [organ(), emberRock()],
  water: () => [reef(), cargo()],
  crystal: () => [
    cluster(CYAN, PINK, VIOLET),
    geode(),
    cluster(VIOLET, CYAN, PINK),
  ],
  snow: () => [iceSpires(), snowman(), snowyRock()],
  sand: () => [hoodoo(), brokenObelisk()],
  stone: () => [brokenColumn(), ruinedWall()],
  shadow: () => [crypt(), hauntedTree()],
}
