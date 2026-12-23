// Les modèles de chaque décor, bâtis de formes modelées et peintes. Hauteurs
// en unités du plateau : une carte dressée en fait 1,7.
import {
  type BufferGeometry,
  ConeGeometry,
  ExtrudeGeometry,
  Shape,
  TorusGeometry,
} from 'three'

import type { ThemeId } from '../boardThemes.ts'
import {
  blob,
  box,
  cone,
  drum,
  fuse,
  limb,
  type Paint,
  paint,
  rock,
  shard,
} from './modeling.ts'

export type PropModel = {
  geometry: BufferGeometry
  /** Hauteur : sert à ne jamais cacher une case. */
  height: number
  /** Au vent : feuillage, roseaux. */
  sways?: boolean
}

export type PropSet = {
  /** Grands éléments du pourtour et du large. */
  tall: PropModel[]
  /** Petits éléments, admis devant le plateau. */
  low: PropModel[]
  /** Brins, cailloux ou éclats semés partout. */
  cover: PropModel[]
  /** La pièce maîtresse, posée dans un angle libre. */
  landmark: PropModel
  /** Ce qui bloque une case. */
  blocker: PropModel
}

const model = (
  height: number,
  parts: BufferGeometry[],
  sways = false,
): PropModel => ({ geometry: fuse(parts), height, sways })

const TAU = Math.PI * 2
const ring = (n: number, r: number, phase = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + phase
    return [Math.cos(a) * r, Math.sin(a) * r, a] as const
  })

// ── Briques communes ─────────────────────────────────────────────────────────

const BARK = { color: '#5d4030', top: '#8a6446' }

function leafyTree(low: string, high: string, seed: number): PropModel {
  const leaf = { color: low, top: high }
  const crown = ring(5, 0.52, seed).map(([x, z], i) =>
    blob(0.46 + (i % 2) * 0.08, seed + i, 0.09, {
      ...leaf,
      at: [x, 1.45 + (i % 3) * 0.14, z],
    }),
  )
  return model(
    2.6,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.06, 0.5, 0.03],
          [-0.02, 1.3, 0],
        ],
        0.2,
        0.11,
        BARK,
      ),
      limb(
        [
          [0.02, 0.7, 0],
          [0.25, 1, 0.1],
          [0.45, 1.3, 0.15],
        ],
        0.08,
        0.04,
        BARK,
      ),
      ...ring(4, 0.16, seed).map(([x, z]) =>
        limb(
          [
            [x * 0.4, 0.2, z * 0.4],
            [x * 1.4, 0, z * 1.4],
            [x * 2.2, -0.12, z * 2.2],
          ],
          0.08,
          0.03,
          BARK,
        ),
      ),
      ...crown,
      blob(0.66, seed + 9, 0.08, {
        ...leaf,
        at: [0, 1.9, 0],
        size: [1, 0.92, 1],
      }),
      blob(0.36, seed + 7, 0.08, { color: high, at: [-0.16, 2.32, 0.14] }),
    ],
    true,
  )
}

/** Des lames recourbées : herbe, roseaux, feuilles de palmier. */
function blades(
  n: number,
  h: number,
  spread: number,
  width: number,
  p: Paint,
): BufferGeometry[] {
  return ring(n, 1).map(([x, z, a], i) => {
    const tall = h * (0.75 + ((i * 7) % 5) * 0.1)
    const geo = new ConeGeometry(width, tall, 3, 2, true)
    return bend(geo, tall, x * spread, z * spread, a, p)
  })
}

function bend(
  geo: BufferGeometry,
  h: number,
  dx: number,
  dz: number,
  turn: number,
  p: Paint,
): BufferGeometry {
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / h + 0.5
    pos.setXYZ(
      i,
      pos.getX(i) + dx * (0.25 + t * t),
      t * h,
      pos.getZ(i) + dz * (0.25 + t * t),
    )
  }
  geo.computeVertexNormals()
  return paint(geo, { ...p, turn: [0, turn * 0.1, 0] })
}

/** Un toit à deux pans, le faîte le long de x. */
const gable = (w: number, h: number, d: number, p: Paint) => {
  const side = new Shape()
    .moveTo(-d / 2, 0)
    .lineTo(d / 2, 0)
    .lineTo(0, h)
  const geo = new ExtrudeGeometry(side, { depth: w, bevelEnabled: false })
  geo.translate(0, 0, -w / 2)
  geo.rotateY(Math.PI / 2)
  return paint(geo, { flat: true, ...p })
}

const pebbles = (color: string, top: string, cap?: string): PropModel =>
  model(0.2, [
    rock(0.12, 3, { color, top, cap, at: [0, 0.03, 0] }),
    rock(0.07, 5, { color, top, cap, at: [0.2, 0.01, 0.08] }),
    rock(0.05, 8, { color, top, cap, at: [-0.12, 0.01, 0.15] }),
  ])

const boulder = (seed: number, color: string, top: string, cap?: string) =>
  model(0.7, [
    rock(0.5, seed, {
      color,
      top,
      cap,
      at: [0, 0.18, 0],
      size: [1.1, 0.85, 1],
    }),
    rock(0.28, seed + 4, { color, top, cap, at: [0.52, 0.06, 0.2] }),
    rock(0.18, seed + 7, { color, top, cap, at: [-0.4, 0.02, 0.38] }),
  ])

/** L'empilement qui bloque une case : plus haut qu'une carte. */
const stack = (color: string, top: string, cap?: string): BufferGeometry[] => [
  rock(0.8, 11, { color, top, cap, at: [-0.05, 0.62, 0], size: [1, 0.95, 1] }),
  rock(0.56, 23, {
    color,
    top,
    cap,
    at: [0.1, 1.5, -0.06],
    size: [1.05, 0.85, 1],
  }),
  rock(0.36, 31, { color, top, cap, at: [0.52, 0.32, 0.42] }),
  rock(0.26, 47, { color, top, cap, at: [-0.52, 0.28, 0.46] }),
]

/** Teinte de la pointe d'un cristal, selon celle de sa base. */
const PALE: Record<string, string> = {
  '#1aa9d6': '#8deaf7',
  '#cf3fb8': '#ff9fe6',
  '#6a3be0': '#b99bff',
}

const crystals = (
  list: [
    x: number,
    z: number,
    r: number,
    h: number,
    lean: number,
    tint: string,
  ][],
  glow: number,
): BufferGeometry[] =>
  list.map(([x, z, r, h, lean, tint]) =>
    shard(r, h, {
      color: tint,
      top: PALE[tint],
      glow,
      at: [x, -0.08, z],
      turn: [z * lean, x * 5, -x * lean],
    }),
  )

/** Un fût cannelé. */
const column = (h: number, at: readonly [number, number, number]) => {
  const stone = { color: '#a8a096', top: '#e6dfd0' }
  const [x, y, z] = at
  return [
    box(0.82, 0.18, 0.82, { ...stone, at: [x, y + 0.09, z] }),
    drum(0.34, 0.38, 0.14, 16, { ...stone, at: [x, y + 0.24, z] }),
    drum(0.25, 0.3, h, 10, {
      ...stone,
      flat: true,
      at: [x, y + 0.3 + h / 2, z],
    }),
  ]
}
const capital = (h: number, x: number, z: number) => [
  drum(0.4, 0.27, 0.16, 16, { color: '#cfc7b8', at: [x, h + 0.38, z] }),
  box(0.84, 0.16, 0.84, {
    color: '#cfc7b8',
    top: '#efe8da',
    at: [x, h + 0.54, z],
  }),
]

// ── Prairie ──────────────────────────────────────────────────────────────────

const flower = (tint: string): PropModel =>
  model(
    0.4,
    [
      ...blades(4, 0.26, 0.1, 0.025, { color: '#4d7f33', top: '#8fc053' }),
      ...ring(3, 0.12).flatMap(([x, z], i) => [
        drum(0.012, 0.015, 0.3 + i * 0.05, 4, {
          color: '#5b8f3b',
          at: [x, 0.15, z],
        }),
        blob(
          0.07,
          i,
          0.05,
          { color: tint, at: [x, 0.33 + i * 0.05, z], size: [1.2, 0.6, 1.2] },
          1,
        ),
        blob(0.03, i, 0, { color: '#ffd35a', at: [x, 0.38 + i * 0.05, z] }, 1),
      ]),
    ],
    true,
  )

const windmill = (): PropModel => {
  const plank = { color: '#8a5f3e', top: '#b88a5c' }
  const sail = (k: number): BufferGeometry[] => {
    const a = (k * Math.PI) / 2 + 0.4
    const [cx, cy] = [Math.sin(a), Math.cos(a)]
    return [
      box(0.08, 1.9, 0.06, {
        ...plank,
        at: [cx * 0.95, 3.05 + cy * 0.95, 0.98],
        turn: [0, 0, -a],
      }),
      box(0.42, 1.35, 0.03, {
        color: '#efe3c8',
        top: '#fffaf0',
        at: [cx * 1.15 + cy * 0.24, 3.05 + cy * 1.15 - cx * 0.24, 0.96],
        turn: [0, 0, -a],
      }),
    ]
  }
  return model(4.9, [
    drum(0.95, 1.15, 0.5, 10, {
      color: '#8d8578',
      top: '#b8af9e',
      flat: true,
      at: [0, 0.15, 0],
    }),
    drum(0.62, 0.92, 2.7, 10, {
      color: '#e2d3b4',
      top: '#fbf3de',
      at: [0, 1.7, 0],
    }),
    cone(0.86, 1.1, 10, { color: '#a8452f', top: '#dd7350', at: [0, 3.55, 0] }),
    box(0.4, 0.75, 0.12, { ...plank, at: [0, 0.75, 0.86], turn: [-0.1, 0, 0] }),
    box(0.26, 0.3, 0.1, {
      color: '#5b4632',
      at: [0, 1.9, 0.78],
      turn: [-0.1, 0, 0],
    }),
    drum(0.09, 0.09, 0.5, 8, {
      ...plank,
      at: [0, 3.05, 0.78],
      turn: [Math.PI / 2, 0, 0],
    }),
    ...[0, 1, 2, 3].flatMap(sail),
  ])
}

const fence = (): PropModel => {
  const wood = { color: '#7b563a', top: '#b98c60' }
  return model(0.7, [
    ...[-0.6, 0, 0.6].map((x) =>
      box(0.11, 0.7, 0.11, {
        ...wood,
        at: [x, 0.26, 0],
        turn: [0, 0.2, x * 0.1],
      }),
    ),
    box(1.5, 0.1, 0.06, { ...wood, at: [0, 0.42, 0.07], turn: [0, 0, 0.04] }),
    box(1.5, 0.1, 0.06, { ...wood, at: [0, 0.2, 0.07], turn: [0, 0, -0.03] }),
  ])
}

const meadow = (): PropSet => ({
  tall: [
    leafyTree('#3f7a35', '#a5cf52', 1),
    leafyTree('#4c8a3a', '#bcd95c', 4),
    leafyTree('#c56b2c', '#ffc65a', 7),
    leafyTree('#c95f83', '#ffc4d4', 9),
  ],
  low: [
    model(0.6, [
      blob(0.36, 2, 0.09, {
        color: '#3f7a35',
        top: '#a5cf52',
        at: [0, 0.18, 0],
      }),
      blob(0.26, 5, 0.09, {
        color: '#3f7a35',
        top: '#a5cf52',
        at: [0.32, 0.1, 0.1],
      }),
    ]),
    boulder(2, '#8b8578', '#c4bdac', '#8fb04f'),
    flower('#ff8fa8'),
    flower('#fff4e0'),
    fence(),
  ],
  cover: [
    model(
      0.3,
      blades(6, 0.32, 0.13, 0.03, { color: '#5a8f37', top: '#b9d765' }),
      true,
    ),
    model(
      0.2,
      blades(5, 0.2, 0.1, 0.028, { color: '#669a3d', top: '#c9e074' }),
      true,
    ),
  ],
  landmark: windmill(),
  blocker: model(2, stack('#7d776c', '#c9c2b2', '#86ab4a')),
})

// ── Lave ─────────────────────────────────────────────────────────────────────

const BASALT = { color: '#2a2127', top: '#6b565b' }
const EMBER = { color: '#ff5a12', top: '#ffc24a', glow: 1 }

const basalt = (list: [number, number, number][]): BufferGeometry[] =>
  list.map(([x, z, h]) =>
    drum(0.25, 0.27, h, 6, {
      ...BASALT,
      flat: true,
      at: [x, h / 2 - 0.1, z],
      turn: [z * 0.08, x, -x * 0.08],
    }),
  )

const charred = (): PropModel =>
  model(2.2, [
    limb(
      [
        [0, -0.1, 0],
        [0.1, 0.7, 0],
        [-0.08, 1.4, 0.05],
        [0.08, 2.1, 0],
      ],
      0.17,
      0.03,
      BASALT,
    ),
    limb(
      [
        [0.06, 0.8, 0],
        [0.4, 1.15, 0.05],
        [0.55, 1.65, 0],
      ],
      0.08,
      0.02,
      BASALT,
    ),
    limb(
      [
        [-0.04, 1.1, 0],
        [-0.4, 1.35, -0.1],
        [-0.5, 1.8, 0],
      ],
      0.07,
      0.02,
      BASALT,
    ),
    limb(
      [
        [0.4, 1.15, 0.05],
        [0.7, 1.25, 0.15],
        [0.85, 1.5, 0.1],
      ],
      0.04,
      0.015,
      BASALT,
    ),
    blob(0.1, 1, 0.1, { ...EMBER, at: [0.2, 0, 0.18] }, 1),
  ])

const volcano = (): PropModel =>
  model(4.2, [
    drum(0.75, 3, 3.6, 18, {
      color: '#3a2a2c',
      top: '#80605a',
      at: [0, 1.4, 0],
    }),
    ...ring(9, 1.9).map(([x, z], i) =>
      rock(0.75 + (i % 3) * 0.2, i + 2, {
        ...BASALT,
        at: [x, 0.35 + (i % 2) * 0.4, z],
      }),
    ),
    ...ring(8, 0.72, 0.3).map(([x, z], i) =>
      rock(0.3, i + 20, {
        color: '#4a3638',
        top: '#7d5d58',
        at: [x, 3.2 + (i % 2) * 0.12, z],
      }),
    ),
    drum(0.62, 0.62, 0.1, 16, { color: '#ffcf57', glow: 1.2, at: [0, 3.2, 0] }),
    ...[2.5, 3.6, 5.2].map((a) => {
      const [x, z] = [Math.cos(a), Math.sin(a)]
      return limb(
        [
          [x * 0.6, 3.25, z * 0.6],
          [x * 1.15, 2.55, z * 1.15],
          [x * 1.75 + z * 0.25, 1.5, z * 1.75 - x * 0.25],
          [x * 2.65, 0.35, z * 2.65],
          [x * 3.2, -0.5, z * 3.2],
        ],
        0.16,
        0.3,
        { ...EMBER, glow: 0.9 },
      )
    }),
  ])

const lava = (): PropSet => ({
  tall: [
    model(1.9, [
      ...basalt([
        [0, 0, 1.9],
        [0.44, 0.1, 1.4],
        [-0.38, 0.24, 1.15],
        [0.12, 0.46, 0.8],
        [-0.2, -0.42, 1.55],
      ]),
      blob(0.13, 3, 0.1, { ...EMBER, at: [0.4, 0, 0.45] }, 1),
    ]),
    charred(),
  ],
  low: [
    boulder(6, '#2a2127', '#6b565b'),
    model(
      0.7,
      basalt([
        [0, 0, 0.6],
        [0.4, 0.15, 0.4],
        [-0.3, 0.3, 0.3],
      ]),
    ),
    model(0.5, [
      rock(0.38, 9, { ...BASALT, at: [0, 0.1, 0] }),
      rock(0.24, 4, { ...EMBER, at: [0.24, 0.1, 0.18] }),
      rock(0.18, 12, { ...BASALT, at: [0.45, 0.04, 0.1] }),
    ]),
  ],
  cover: [
    pebbles('#2a2127', '#6b565b'),
    model(0.1, [rock(0.07, 2, { ...EMBER, at: [0, 0.02, 0] })]),
  ],
  landmark: volcano(),
  blocker: model(2.2, [
    ...basalt([
      [0, 0, 2.2],
      [0.46, 0.05, 1.75],
      [-0.42, 0.2, 1.45],
      [0.18, 0.46, 1.1],
      [-0.22, -0.42, 1.85],
      [0.3, -0.42, 1.4],
    ]),
    ...ring(5, 0.62, 0.5).map(([x, z], i) =>
      blob(
        0.13,
        i,
        0.12,
        { ...EMBER, at: [x, 0.12, z], size: [1.3, 0.6, 1.3] },
        1,
      ),
    ),
  ]),
})

// ── Eau ──────────────────────────────────────────────────────────────────────

const palm = (): PropModel => {
  const bark = { color: '#8a6240', top: '#c39a68' }
  const frond = (a: number, i: number): BufferGeometry => {
    const [x, z] = [Math.cos(a), Math.sin(a)]
    const droop = 0.2 + (i % 3) * 0.12
    const geo = limb(
      [
        [0.42, 2.35, 0.1],
        [0.42 + x * 0.5, 2.62, 0.1 + z * 0.5],
        [0.42 + x * 1.05, 2.42 - droop * 0.6, 0.1 + z * 1.05],
        [0.42 + x * 1.35, 1.95 - droop, 0.1 + z * 1.35],
      ],
      0.17,
      0.03,
      { color: '#3f8a3e', top: '#a6d65a' },
    )
    return geo
  }
  return model(
    2.8,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.04, 0.8, 0],
          [0.18, 1.6, 0.04],
          [0.42, 2.35, 0.1],
        ],
        0.17,
        0.1,
        bark,
      ),
      ...ring(7, 1, 0.2).map(([, , a], i) => frond(a, i)),
      ...ring(3, 0.12).map(([x, z], i) =>
        blob(
          0.1,
          i,
          0,
          { color: '#6b4527', top: '#a3713f', at: [0.42 + x, 2.24, 0.1 + z] },
          1,
        ),
      ),
    ],
    true,
  )
}

const coral = (tint: string, light: string): PropModel => {
  const p = { color: tint, top: light }
  return model(0.8, [
    limb(
      [
        [0, -0.1, 0],
        [0.02, 0.3, 0],
        [-0.1, 0.72, 0],
      ],
      0.09,
      0.06,
      p,
    ),
    limb(
      [
        [0.01, 0.2, 0],
        [0.24, 0.42, 0.05],
        [0.26, 0.75, 0.05],
      ],
      0.07,
      0.05,
      p,
    ),
    limb(
      [
        [0, 0.12, 0],
        [-0.26, 0.3, 0.1],
        [-0.34, 0.6, 0.12],
      ],
      0.07,
      0.045,
      p,
    ),
    limb(
      [
        [0.2, 0.38, 0.05],
        [0.42, 0.48, 0.1],
        [0.46, 0.66, 0.1],
      ],
      0.05,
      0.035,
      p,
    ),
  ])
}

const rowboat = (): BufferGeometry[] => {
  const wood = { color: '#7a4f33', top: '#c08a58' }
  return [
    blob(0.5, 1, 0, { ...wood, at: [0, 0.12, 0], size: [1.9, 0.5, 0.8] }),
    box(1.35, 0.06, 0.55, { color: '#4f3322', at: [0, 0.35, 0] }),
    box(0.16, 0.06, 0.66, { ...wood, at: [0.25, 0.41, 0] }),
    box(0.16, 0.06, 0.62, { ...wood, at: [-0.3, 0.41, 0] }),
  ]
}

const lighthouse = (): PropModel => {
  const wall = { color: '#e4ded0', top: '#ffffff' }
  const band = (y: number, r: number) =>
    drum(r - 0.05, r, 0.5, 18, {
      color: '#c74636',
      top: '#ea6a54',
      at: [0, y, 0],
    })
  return model(5, [
    ...ring(7, 1.15).map(([x, z], i) =>
      rock(0.55 + (i % 3) * 0.14, i + 3, {
        color: '#7d8078',
        top: '#c3bfae',
        cap: '#d8cda6',
        at: [x, 0.05, z],
      }),
    ),
    drum(0.42, 0.72, 3.3, 18, { ...wall, at: [0, 1.95, 0] }),
    band(1.15, 0.71),
    band(2.15, 0.62),
    band(3.15, 0.53),
    drum(0.66, 0.58, 0.14, 18, { color: '#5b5560', at: [0, 3.66, 0] }),
    drum(0.3, 0.3, 0.52, 12, {
      color: '#ffd76a',
      top: '#fff3b8',
      glow: 0.9,
      at: [0, 3.98, 0],
    }),
    ...ring(6, 0.34).map(([x, z]) =>
      box(0.05, 0.52, 0.05, { color: '#5b5560', at: [x, 3.98, z] }),
    ),
    cone(0.5, 0.55, 14, { color: '#a83628', top: '#e2604a', at: [0, 4.5, 0] }),
    box(0.34, 0.62, 0.1, {
      color: '#6b4a34',
      at: [0, 0.75, 0.68],
      turn: [-0.09, 0, 0],
    }),
    ...rowboat().map((g) => g.translate(1.9, -0.55, 1.4)),
  ])
}

const water = (): PropSet => ({
  tall: [palm(), palm()],
  low: [
    coral('#d8506a', '#ff9f9a'),
    coral('#e07a2f', '#ffc46a'),
    boulder(3, '#7c8b88', '#cfd0bd', '#e9dcae'),
    model(
      0.9,
      [
        ...blades(6, 0.85, 0.16, 0.035, { color: '#4d8a4d', top: '#a9cf6a' }),
        ...ring(3, 0.13).map(([x, z], i) =>
          drum(0.045, 0.045, 0.2, 6, {
            color: '#7a4a2c',
            top: '#a86c40',
            at: [x, 0.72 + i * 0.08, z],
          }),
        ),
      ],
      true,
    ),
  ],
  cover: [
    pebbles('#b8a888', '#f3ead2'),
    model(0.08, [
      ...ring(5, 0.07).map(([x, z, a]) =>
        cone(0.045, 0.16, 5, {
          color: '#ef7d4a',
          top: '#ffb07a',
          at: [x, 0.03, z],
          turn: [Math.PI / 2, 0, a - Math.PI / 2],
          size: [1, 1, 0.5],
        }),
      ),
    ]),
  ],
  landmark: lighthouse(),
  blocker: model(2.1, [
    ...stack('#64807f', '#bccbbd', '#8fbf8a'),
    ...ring(3, 0.62, 0.8).map(([x, z], i) =>
      limb(
        [
          [x, 0.1, z],
          [x * 1.1, 0.45, z * 1.1],
          [x * 1.05, 0.75, z * 1.2],
        ],
        0.09,
        0.05,
        {
          color: i % 2 ? '#e07a2f' : '#d8506a',
          top: '#ffb39a',
        },
      ),
    ),
  ]),
})

// ── Cristal ──────────────────────────────────────────────────────────────────

const CYAN = '#1aa9d6'
const PINK = '#cf3fb8'
const VIOLET = '#6a3be0'

const mushroom = (x: number, z: number, h: number, tint: string) => [
  limb(
    [
      [x, -0.05, z],
      [x + 0.03, h * 0.5, z],
      [x, h, z],
    ],
    0.06,
    0.045,
    { color: '#b9a8e8', top: '#f0e9ff' },
  ),
  blob(
    0.24 * h + 0.08,
    x,
    0.03,
    {
      color: tint,
      top: tint,
      glow: 0.3,
      at: [x, h, z],
      size: [1, 0.55, 1],
    },
    2,
  ),
]

const crystal = (): PropSet => ({
  tall: [
    model(
      2.3,
      crystals(
        [
          [0, 0, 0.3, 2.3, 0.1, CYAN],
          [0.4, 0.1, 0.2, 1.5, 0.7, VIOLET],
          [-0.36, 0.16, 0.18, 1.2, 0.8, PINK],
          [0.05, 0.42, 0.14, 0.9, 0.8, CYAN],
        ],
        0.28,
      ),
    ),
    model(
      2,
      crystals(
        [
          [0, 0, 0.27, 2, 0.1, PINK],
          [-0.4, 0, 0.19, 1.3, 0.7, VIOLET],
          [0.34, 0.24, 0.16, 1.05, 0.8, CYAN],
        ],
        0.28,
      ),
    ),
    model(1.6, [
      ...mushroom(0, 0, 1.4, '#4fd3ea'),
      ...mushroom(0.4, 0.2, 0.9, '#e77ad8'),
      ...mushroom(-0.32, 0.26, 0.6, '#4fd3ea'),
    ]),
  ],
  low: [
    model(
      0.7,
      crystals(
        [
          [0, 0, 0.13, 0.7, 0.2, CYAN],
          [0.2, 0.1, 0.09, 0.5, 1, PINK],
          [-0.18, 0.1, 0.1, 0.45, 1, VIOLET],
        ],
        0.35,
      ),
    ),
    boulder(5, '#3f3170', '#9a88d6'),
    model(0.6, [
      ...mushroom(0, 0, 0.5, '#e77ad8'),
      ...mushroom(0.24, 0.1, 0.34, '#4fd3ea'),
    ]),
  ],
  cover: [
    pebbles('#4a3b80', '#a797de'),
    model(
      0.25,
      crystals(
        [
          [0, 0, 0.05, 0.28, 0.5, CYAN],
          [0.1, 0.03, 0.04, 0.2, 2, PINK],
        ],
        0.5,
      ),
    ),
  ],
  landmark: model(4.4, [
    ...ring(8, 1.35).map(([x, z], i) =>
      rock(0.7 + (i % 3) * 0.16, i + 4, {
        color: '#33265f',
        top: '#7f6cc0',
        at: [x, 0.1, z],
      }),
    ),
    ...crystals(
      [
        [0, 0, 0.62, 4.4, 0.05, CYAN],
        [0.75, 0.1, 0.42, 3, 0.35, VIOLET],
        [-0.72, 0.2, 0.4, 2.7, 0.4, PINK],
        [0.2, 0.75, 0.34, 2.1, 0.45, CYAN],
        [-0.3, -0.7, 0.36, 3.1, 0.35, VIOLET],
        [1.1, 0.6, 0.24, 1.6, 0.5, PINK],
        [-1.05, 0.65, 0.22, 1.4, 0.5, CYAN],
      ],
      0.3,
    ),
  ]),
  blocker: model(2.4, [
    rock(0.6, 8, {
      color: '#3f3170',
      top: '#8a78c8',
      at: [0, 0.18, 0],
      size: [1.2, 0.7, 1.2],
    }),
    ...crystals(
      [
        [0, 0, 0.34, 2.4, 0.1, CYAN],
        [0.42, 0.1, 0.24, 1.7, 0.6, PINK],
        [-0.4, 0.14, 0.23, 1.5, 0.7, VIOLET],
        [0.06, 0.46, 0.18, 1.15, 0.7, CYAN],
      ],
      0.28,
    ),
  ]),
})

// ── Neige ────────────────────────────────────────────────────────────────────

const SNOW = '#ffffff'

const pine = (h: number, snowy: string): PropModel => {
  const tiers = 5
  return model(h, [
    limb(
      [
        [0, -0.1, 0],
        [0, h * 0.3, 0],
        [0, h * 0.8, 0],
      ],
      0.13,
      0.04,
      BARK,
    ),
    ...Array.from({ length: tiers }, (_, i) => {
      const t = i / tiers
      const r = 0.82 * (1 - t * 0.8)
      const geo = new ConeGeometry(r, h * 0.34, 28, 3)
      // Le bord de chaque étage retombe en branches.
      const pos = geo.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const [x, y, z] = [pos.getX(k), pos.getY(k), pos.getZ(k)]
        const reach = Math.hypot(x, z) / r
        const a = Math.atan2(z, x)
        const wave = 1 + Math.cos(a * 7 + i * 2) * 0.13 * reach
        pos.setXYZ(k, x * wave, y - reach * reach * 0.05, z * wave)
      }
      geo.computeVertexNormals()
      return paint(geo, {
        color: '#24594f',
        top: snowy,
        at: [0, h * (0.27 + t * 0.62), 0],
        turn: [0, i, 0],
      })
    }),
  ])
}

const cabin = (): PropModel => {
  const log = { color: '#6b4630', top: '#a87850' }
  const [w, d] = [2.1, 1.7]
  return model(2.9, [
    ...Array.from({ length: 6 }, (_, i) =>
      box(w + (i % 2) * 0.16, 0.2, d + ((i + 1) % 2) * 0.16, {
        ...log,
        at: [0, 0.1 + i * 0.21, 0],
      }),
    ),
    gable(w - 0.1, 1, d - 0.06, { ...log, at: [0, 1.24, 0] }),
    gable(w + 0.5, 1.22, d + 0.75, {
      color: '#cfe2f2',
      top: SNOW,
      at: [0, 1.3, 0],
    }),
    blob(0.3, 3, 0.05, {
      color: SNOW,
      at: [-0.7, 2.42, 0],
      size: [1.8, 0.4, 0.8],
    }),
    box(0.34, 1, 0.34, {
      color: '#7b7672',
      top: '#aaa49e',
      at: [0.6, 2.2, -0.35],
    }),
    blob(
      0.24,
      1,
      0.05,
      { color: SNOW, at: [0.6, 2.72, -0.35], size: [1, 0.5, 1] },
      2,
    ),
    box(0.46, 0.85, 0.08, { color: '#4a2f20', at: [-0.4, 0.5, 0.92] }),
    ...[0.42].map((x) =>
      box(0.5, 0.46, 0.08, {
        color: '#ffb84d',
        top: '#ffe08a',
        glow: 0.8,
        at: [x, 0.72, 0.92],
      }),
    ),
    box(0.06, 0.46, 0.1, { color: '#4a2f20', at: [0.42, 0.72, 0.93] }),
    box(0.5, 0.06, 0.1, { color: '#4a2f20', at: [0.42, 0.72, 0.93] }),
    ...ring(7, 1.45).map(([x, z], i) =>
      blob(
        0.42,
        i,
        0.06,
        {
          color: '#d9e9f6',
          top: SNOW,
          at: [x, -0.05, z * 0.85],
          size: [1.3, 0.5, 1],
        },
        2,
      ),
    ),
  ])
}

const ICE = { color: '#6bb8dd', top: '#effaff' }

const snow = (): PropSet => ({
  tall: [pine(2.7, '#eef7fb'), pine(2.1, SNOW), pine(3.1, '#cfe6ea')],
  low: [
    boulder(4, '#7890a6', '#b8cbdb', SNOW),
    model(0.5, [
      blob(0.42, 2, 0.05, {
        color: '#cfe2f2',
        top: SNOW,
        at: [0, 0.02, 0],
        size: [1.4, 0.7, 1.1],
      }),
      blob(0.26, 6, 0.05, {
        color: '#cfe2f2',
        top: SNOW,
        at: [0.5, 0, 0.2],
        size: [1.3, 0.7, 1],
      }),
    ]),
    model(0.8, [
      shard(0.13, 0.8, {
        ...ICE,
        glow: 0.08,
        at: [0, -0.06, 0],
        turn: [0.1, 0, -0.1],
      }),
      shard(0.1, 0.55, {
        ...ICE,
        glow: 0.08,
        at: [0.2, -0.06, 0.08],
        turn: [0.1, 1, -0.5],
      }),
      shard(0.09, 0.45, {
        ...ICE,
        glow: 0.08,
        at: [-0.17, -0.06, 0.1],
        turn: [0.2, 2, 0.5],
      }),
    ]),
  ],
  cover: [pebbles('#7f96ab', '#c3d4e2', SNOW)],
  landmark: cabin(),
  blocker: model(2.2, [
    blob(0.8, 4, 0.04, {
      color: '#c4dcee',
      top: SNOW,
      at: [0, 0.12, 0],
      size: [1.05, 0.38, 1.05],
    }),
    ...(
      [
        [0, 0, 0.36, 2.2, 0.08],
        [0.44, 0.08, 0.26, 1.6, 0.45],
        [-0.4, 0.16, 0.25, 1.4, 0.5],
        [0.1, 0.46, 0.2, 1.05, 0.5],
      ] as const
    ).map(([x, z, r, h, lean]) =>
      shard(
        r,
        h,
        {
          ...ICE,
          glow: 0.06,
          at: [x, 0, z],
          turn: [z * lean, x * 4, -x * lean],
        },
        5,
      ),
    ),
  ]),
})

// ── Sable ────────────────────────────────────────────────────────────────────

const CACTUS = { color: '#3f7d46', top: '#93c069' }

const saguaro = (): PropModel =>
  model(2.1, [
    limb(
      [
        [0, -0.1, 0],
        [0, 0.7, 0],
        [0.02, 1.5, 0],
        [0.02, 1.9, 0],
      ],
      0.23,
      0.19,
      CACTUS,
    ),
    blob(0.2, 1, 0.02, { color: '#93c069', at: [0.02, 1.9, 0] }, 2),
    limb(
      [
        [0.1, 0.75, 0],
        [0.42, 0.78, 0.02],
        [0.52, 1.02, 0.02],
        [0.52, 1.45, 0.02],
      ],
      0.12,
      0.12,
      CACTUS,
    ),
    blob(0.125, 2, 0.02, { color: '#93c069', at: [0.52, 1.45, 0.02] }, 2),
    limb(
      [
        [-0.1, 0.55, 0],
        [-0.4, 0.58, 0],
        [-0.48, 0.8, 0],
        [-0.48, 1.1, 0],
      ],
      0.11,
      0.11,
      CACTUS,
    ),
    blob(0.115, 3, 0.02, { color: '#93c069', at: [-0.48, 1.1, 0] }, 2),
    ...ring(4, 0.12).map(([x, z], i) =>
      blob(
        0.07,
        i,
        0.1,
        { color: '#e8527c', top: '#ffa6bd', at: [0.02 + x, 2.06, z] },
        1,
      ),
    ),
  ])

const pyramid = (): PropModel => {
  const block = { color: '#c08a52', top: '#f0cd8c' }
  return model(3.6, [
    ...Array.from({ length: 7 }, (_, i) => {
      const w = 4.3 - i * 0.6
      return box(w, 0.46, w, { ...block, at: [0, 0.1 + i * 0.45, 0] })
    }),
    cone(0.42, 0.55, 4, {
      color: '#e0a93a',
      top: '#ffe28a',
      glow: 0.25,
      flat: true,
      at: [0, 3.36, 0],
      turn: [0, Math.PI / 4, 0],
    }),
    box(0.9, 1.1, 0.5, { ...block, at: [0, 0.4, 2.2] }),
    box(0.46, 0.75, 0.1, { color: '#4a2f22', at: [0, 0.4, 2.44] }),
    ...[-1, 1].flatMap((s) => [
      drum(0.14, 0.18, 1.8, 8, { ...block, at: [s * 1.1, 0.75, 2.75] }),
      cone(0.2, 0.32, 4, {
        color: '#e0a93a',
        top: '#ffe28a',
        flat: true,
        at: [s * 1.1, 1.8, 2.75],
      }),
    ]),
    ...ring(6, 2.6).map(([x, z], i) =>
      blob(
        0.7,
        i,
        0.05,
        {
          color: '#e2bd77',
          top: '#f6dfa4',
          at: [x, -0.15, z],
          size: [1.5, 0.45, 1.1],
        },
        2,
      ),
    ),
  ])
}

const sand = (): PropSet => ({
  tall: [saguaro(), saguaro(), palm()],
  low: [
    boulder(7, '#a8683f', '#e0ab70'),
    model(0.6, [
      blob(0.26, 1, 0.05, { ...CACTUS, at: [0, 0.2, 0], size: [1, 1.15, 1] }),
      blob(0.17, 3, 0.05, { ...CACTUS, at: [0.28, 0.1, 0.1] }),
      blob(
        0.08,
        5,
        0.1,
        { color: '#e8527c', top: '#ffa6bd', at: [0, 0.5, 0] },
        1,
      ),
    ]),
    // Un crâne blanchi et ses cornes.
    model(0.4, [
      blob(
        0.19,
        2,
        0.04,
        {
          color: '#d9cbb0',
          top: '#fff8e8',
          at: [0, 0.14, 0],
          size: [0.9, 0.8, 1.3],
        },
        2,
      ),
      limb(
        [
          [0.12, 0.2, -0.08],
          [0.32, 0.26, -0.1],
          [0.42, 0.44, -0.04],
        ],
        0.05,
        0.012,
        { color: '#c9b894', top: '#f4ead0' },
      ),
      limb(
        [
          [-0.12, 0.2, -0.08],
          [-0.32, 0.26, -0.1],
          [-0.42, 0.44, -0.04],
        ],
        0.05,
        0.012,
        { color: '#c9b894', top: '#f4ead0' },
      ),
      blob(0.045, 1, 0, { color: '#4a3a2c', at: [0.09, 0.19, 0.16] }, 1),
      blob(0.045, 1, 0, { color: '#4a3a2c', at: [-0.09, 0.19, 0.16] }, 1),
    ]),
  ],
  cover: [
    pebbles('#a8683f', '#e8bd84'),
    model(
      0.25,
      blades(5, 0.26, 0.14, 0.022, { color: '#a98a45', top: '#e2cf86' }),
      true,
    ),
  ],
  landmark: pyramid(),
  blocker: model(2, stack('#a5603a', '#eebf84', '#f4d694')),
})

// ── Pierre ───────────────────────────────────────────────────────────────────

const STONE = { color: '#8f887e', top: '#dcd4c4' }
const IVY = { color: '#3f6d35', top: '#8db554' }

const cypress = (): PropModel =>
  model(
    2.8,
    [
      limb(
        [
          [0, -0.1, 0],
          [0, 0.3, 0],
          [0, 0.6, 0],
        ],
        0.1,
        0.08,
        BARK,
      ),
      blob(0.5, 3, 0.06, {
        color: '#33593a',
        top: '#8fae58',
        at: [0, 1.5, 0],
        size: [0.85, 2.5, 0.85],
      }),
    ],
    true,
  )

const gate = (): PropModel =>
  model(4, [
    ...[-1.35, 1.35].flatMap((x) => [
      ...column(2.5, [x, 0, 0]),
      ...capital(2.5, x, 0),
    ]),
    box(3.7, 0.42, 0.95, { ...STONE, at: [0, 3.32, 0] }),
    box(3.95, 0.16, 1.1, { color: '#cfc7b8', top: '#f2ecdf', at: [0, 3.6, 0] }),
    gable(1.05, 0.85, 3.9, {
      ...STONE,
      at: [0, 3.68, 0],
      turn: [0, Math.PI / 2, 0],
    }),
    ...column(1.1, [2.7, 0, 0.9]),
    drum(0.27, 0.3, 1.4, 10, {
      ...STONE,
      flat: true,
      at: [-2.5, 0.2, 1.1],
      turn: [Math.PI / 2, 0.5, 0],
    }),
    box(4, 0.2, 1.7, { ...STONE, at: [0, -0.02, 0.1] }),
    ...[0, 1, 2, 3].map((i) =>
      blob(
        0.24,
        i,
        0.1,
        {
          ...IVY,
          at: [1.35 + Math.sin(i * 2) * 0.24, 0.6 + i * 0.62, 0.3],
          size: [1.1, 1, 0.5],
        },
        2,
      ),
    ),
    blob(
      0.34,
      7,
      0.1,
      { ...IVY, at: [-1.1, 3.62, 0.42], size: [1.8, 0.6, 0.6] },
      2,
    ),
  ])

const stone = (): PropSet => ({
  tall: [
    cypress(),
    leafyTree('#4b7038', '#b3c65a', 5),
    leafyTree('#4b7038', '#b3c65a', 5),
    model(2.7, [
      ...column(1.9, [0, 0, 0]),
      ...capital(1.9, 0, 0),
      blob(
        0.2,
        2,
        0.1,
        { ...IVY, at: [0.22, 0.6, 0.16], size: [0.8, 1.6, 0.6] },
        2,
      ),
    ]),
    cypress(),
    model(1.5, [
      ...column(0.95, [0, 0, 0]),
      rock(0.24, 6, { ...STONE, at: [0, 1.24, 0], size: [1, 0.6, 1] }),
      blob(0.2, 3, 0.1, { ...IVY, at: [-0.16, 1.15, 0.16] }, 2),
    ]),
  ],
  low: [
    boulder(9, '#7d776f', '#c9c1b2', '#93ab62'),
    model(0.5, [
      drum(0.28, 0.3, 1, 10, {
        ...STONE,
        flat: true,
        at: [0, 0.18, 0],
        turn: [Math.PI / 2, 0, 0.6],
      }),
      box(0.4, 0.3, 0.4, {
        ...STONE,
        at: [0.65, 0.08, 0.3],
        turn: [0.2, 0.5, 0.1],
      }),
    ]),
    model(0.5, [
      box(0.75, 0.26, 0.45, { ...STONE, at: [0, 0.08, 0], turn: [0, 0.2, 0] }),
      box(0.6, 0.24, 0.42, {
        ...STONE,
        at: [0.08, 0.32, 0],
        turn: [0, 0.5, 0.05],
      }),
      blob(0.16, 4, 0.1, { ...IVY, at: [-0.3, 0.2, 0.2] }, 2),
    ]),
  ],
  cover: [
    model(
      0.25,
      blades(6, 0.27, 0.12, 0.028, { color: '#5f7d3f', top: '#b3c472' }),
      true,
    ),
    pebbles('#7d776f', '#cfc7b8'),
  ],
  landmark: gate(),
  blocker: model(2, [
    box(1.15, 0.24, 1.15, { ...STONE, at: [0, 0.2, 0] }),
    drum(0.44, 0.5, 1.3, 12, { ...STONE, flat: true, at: [0, 0.95, 0] }),
    rock(0.42, 6, { ...STONE, at: [0, 1.65, 0], size: [1.1, 0.6, 1.1] }),
    drum(0.26, 0.28, 0.75, 10, {
      ...STONE,
      flat: true,
      at: [0.52, 0.34, 0.46],
      turn: [Math.PI / 2, 0, 0.8],
    }),
    box(0.4, 0.34, 0.36, {
      ...STONE,
      at: [-0.52, 0.26, 0.46],
      turn: [0, 0.6, 0.1],
    }),
    blob(
      0.22,
      2,
      0.1,
      { ...IVY, at: [-0.2, 0.9, 0.42], size: [0.9, 1.8, 0.6] },
      2,
    ),
  ]),
})

// ── Ombre ────────────────────────────────────────────────────────────────────

const DARK = { color: '#241b38', top: '#6a5a92' }
const TOMB = { color: '#5a4f7c', top: '#b2a7d2' }
const SOUL = { color: '#9a4dff', top: '#e6c8ff', glow: 1 }

const tomb = (h: number): BufferGeometry[] => [
  box(0.92, 0.16, 0.5, { ...TOMB, at: [0, 0.04, 0] }),
  box(0.7, h, 0.2, { ...TOMB, at: [0, h / 2, 0], turn: [-0.06, 0, 0.05] }),
  drum(0.35, 0.35, 0.2, 14, {
    color: '#b2a7d2',
    at: [-h * 0.05, h, -h * 0.06],
    turn: [Math.PI / 2, 0, 0],
  }),
  box(0.08, 0.34, 0.04, {
    ...SOUL,
    at: [0, h * 0.72, 0.09],
    turn: [-0.06, 0, 0.05],
  }),
  box(0.26, 0.08, 0.04, {
    ...SOUL,
    at: [0, h * 0.78, 0.09],
    turn: [-0.06, 0, 0.05],
  }),
]

const deadTree = (): PropModel =>
  model(2.7, [
    limb(
      [
        [0, -0.1, 0],
        [-0.12, 0.6, 0.04],
        [0.14, 1.25, 0],
        [-0.06, 1.9, 0.05],
        [0.2, 2.6, 0],
      ],
      0.22,
      0.03,
      DARK,
    ),
    limb(
      [
        [0.08, 1.05, 0],
        [0.55, 1.3, 0.1],
        [0.62, 1.8, 0.05],
        [0.95, 2.1, 0],
      ],
      0.1,
      0.02,
      DARK,
    ),
    limb(
      [
        [-0.02, 1.5, 0],
        [-0.5, 1.6, -0.1],
        [-0.62, 2.05, 0],
        [-0.95, 2.2, 0.05],
      ],
      0.09,
      0.02,
      DARK,
    ),
    ...ring(4, 0.2).map(([x, z]) =>
      limb(
        [
          [x * 0.4, 0.25, z * 0.4],
          [x * 1.5, 0.02, z * 1.5],
          [x * 2.6, -0.12, z * 2.6],
        ],
        0.09,
        0.03,
        DARK,
      ),
    ),
    // Une lanterne pend à la branche basse.
    limb(
      [
        [0.62, 1.78, 0.05],
        [0.62, 1.6, 0.05],
        [0.62, 1.45, 0.05],
      ],
      0.012,
      0.012,
      DARK,
    ),
    shard(0.1, 0.3, { ...SOUL, at: [0.62, 1.16, 0.05] }),
  ])

const portal = (): PropModel => {
  const frame = (r: number, tube: number, p: Paint) =>
    paint(new TorusGeometry(r, tube, 8, 32), { ...p, at: [0, 2, 0] })
  return model(4.2, [
    frame(1.6, 0.24, { ...TOMB, flat: true }),
    frame(1.36, 0.07, SOUL),
    drum(1.34, 1.34, 0.04, 32, {
      color: '#3b1382',
      top: '#a35cff',
      glow: 0.55,
      at: [0, 2, 0],
      turn: [Math.PI / 2, 0, 0],
    }),
    ...ring(8, 1.62, 0.2).map(([x, y, a]) =>
      box(0.4, 0.62, 0.62, { ...TOMB, at: [x, 2 + y, 0], turn: [0, 0, a] }),
    ),
    box(3.4, 0.3, 1.7, { ...TOMB, at: [0, 0, 0.1] }),
    box(2.6, 0.24, 1.2, { ...TOMB, at: [0, 0.24, 0.1] }),
    ...[-2.1, 2.1].flatMap((x) => [
      box(0.5, 1.5, 0.5, { ...TOMB, at: [x, 0.7, 0.5] }),
      blob(0.2, x, 0.12, { ...SOUL, at: [x, 1.7, 0.5], size: [1, 1.5, 1] }, 2),
    ]),
  ])
}

const shadow = (): PropSet => ({
  tall: [
    deadTree(),
    model(1.4, tomb(1)),
    model(2, [
      drum(0.05, 0.42, 2, 4, {
        ...TOMB,
        flat: true,
        at: [0, 0.95, 0],
        turn: [0, 0.6, 0],
      }),
      box(0.8, 0.2, 0.8, { ...TOMB, at: [0, 0.05, 0], turn: [0, 0.6, 0] }),
      blob(0.12, 2, 0.1, { ...SOUL, at: [0, 2.1, 0], size: [1, 1.4, 1] }, 2),
    ]),
  ],
  low: [
    model(0.7, tomb(0.5)),
    boulder(8, '#2f2549', '#7a6ba6'),
    model(0.4, [
      shard(0.08, 0.4, {
        ...SOUL,
        glow: 0.7,
        at: [0, -0.04, 0],
        turn: [0.1, 0, -0.2],
      }),
      shard(0.06, 0.28, {
        ...SOUL,
        glow: 0.7,
        at: [0.13, -0.04, 0.05],
        turn: [0.1, 0, -0.6],
      }),
      rock(0.18, 3, { ...DARK, at: [-0.14, 0.02, 0.1] }),
    ]),
  ],
  cover: [
    pebbles('#2f2549', '#7a6ba6'),
    model(
      0.3,
      blades(5, 0.28, 0.12, 0.025, { color: '#3a2b62', top: '#9d7ad8' }),
      true,
    ),
  ],
  landmark: portal(),
  blocker: model(2.2, [
    box(1.1, 0.26, 0.9, { ...TOMB, at: [0, 0.22, 0], turn: [0, 0.5, 0] }),
    box(0.8, 1.7, 0.36, { ...TOMB, at: [0, 1.1, 0], turn: [0, 0.5, 0.03] }),
    drum(0.02, 0.5, 0.4, 4, {
      ...TOMB,
      flat: true,
      at: [-0.04, 2.13, 0],
      turn: [0, 0.5 + Math.PI / 4, 0],
      size: [1, 1, 0.8],
    }),
    ...[0.7, 1.1, 1.5].map((y, i) =>
      box(i === 1 ? 0.4 : 0.22, 0.09, 0.42, {
        ...SOUL,
        at: [0, y, 0],
        turn: [0, 0.5, 0.03],
      }),
    ),
    rock(0.28, 9, { ...DARK, at: [0.55, 0.28, 0.42] }),
  ]),
})

const BUILDERS: Record<ThemeId, () => PropSet> = {
  meadow,
  lava,
  water,
  crystal,
  snow,
  sand,
  stone,
  shadow,
}

const built = new Map<ThemeId, PropSet>()

/** Les modèles d'un décor, bâtis au premier usage puis gardés. */
export function propsOf(id: ThemeId): PropSet {
  let set = built.get(id)
  if (!set) {
    set = BUILDERS[id]()
    built.set(id, set)
  }
  return set
}
