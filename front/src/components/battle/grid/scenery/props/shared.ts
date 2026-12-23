// Types du décor et briques communes à plusieurs thèmes.
import {
  type BufferGeometry,
  ConeGeometry,
  ExtrudeGeometry,
  Shape,
} from 'three'

import {
  blade,
  blob,
  box,
  drum,
  foliage,
  fuse,
  isFine,
  limb,
  type Paint,
  paint,
  pillar,
  rock,
  shard,
} from '../modeling.ts'

export type PropModel = {
  geometry: BufferGeometry
  /** Hauteur : sert à ne jamais cacher une case. */
  height: number
  /** Au vent : feuillage, roseaux. */
  sways?: boolean
  /** Se présente de face à la caméra, à peu près : stèle. */
  faces?: boolean
  /** Même modèle en plus simple, pour le lointain. */
  far?: BufferGeometry
  /** Une fumée qui monte de ce point du modèle. */
  smoke?: { at: readonly [number, number, number]; size: number; color: string }
}

export type PropSet = {
  /** Grands éléments du pourtour et du large. */
  tall: PropModel[]
  /** Petits éléments, admis devant le plateau. */
  low: PropModel[]
  /** Brins, cailloux ou éclats semés partout. */
  cover: PropModel[]
  /** Au ras de l'eau : roseaux, arbres de rive. */
  shore?: PropModel[]
  /** Sur l'eau : nénuphars. */
  afloat?: PropModel[]
  /** Un pont en travers de la rivière, long de `BRIDGE_SPAN`. */
  bridge?: PropModel
  /** La pièce maîtresse, posée dans un angle libre. */
  landmark: PropModel
  /** Ce qui bloque une case. */
  blocker: PropModel
}

export const model = (
  height: number,
  parts: BufferGeometry[],
  sways = false,
  smoke?: PropModel['smoke'],
): PropModel => ({ geometry: fuse(parts), height, sways, smoke })

export const TAU = Math.PI * 2
export const ring = (n: number, r: number, phase = 0) =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + phase
    return [Math.cos(a) * r, Math.sin(a) * r, a] as const
  })

export const BARK = { color: '#5d4030', top: '#8a6446' }

export function leafyTree(low: string, high: string, seed: number): PropModel {
  const leaf = { color: low, top: high }
  const crown = ring(5, 0.52, seed).map(([x, z], i) =>
    foliage(0.46 + (i % 2) * 0.08, seed + i, 0.09, {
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
      foliage(0.66, seed + 9, 0.08, {
        ...leaf,
        at: [0, 1.9, 0],
        size: [1, 0.92, 1],
      }),
      foliage(0.36, seed + 7, 0.08, { color: high, at: [-0.16, 2.32, 0.14] }),
    ],
    true,
  )
}

/** Des lames recourbées : herbe, roseaux, feuilles de palmier. */
export function blades(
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

export function bend(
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

/** Des roseaux à quenouilles. */
export const reeds = (
  color = '#4d8a4d',
  top = '#a9cf6a',
  heads = '#a86c40',
): PropModel =>
  model(
    0.9,
    [
      ...blades(9, 0.85, 0.2, 0.035, { color, top }),
      ...ring(4, 0.15).map(([x, z], i) =>
        drum(0.04, 0.04, 0.2, 8, {
          color: '#7a4a2c',
          top: heads,
          at: [x, 0.7 + i * 0.07, z],
        }),
      ),
    ],
    true,
  )

/** Trois feuilles de nénuphar, l'une en fleur. */
export const lilies = (color: string, top: string, bloom: string): PropModel =>
  model(0.2, [
    ...(
      [
        [0, 0, 0.27],
        [0.42, 0.14, 0.2],
        [0.1, -0.4, 0.17],
      ] as const
    ).map(([x, z, r]) =>
      drum(r, r * 0.92, 0.035, 18, {
        color,
        top,
        at: [x, 0.01, z],
      }),
    ),
    ...petals([0.02, 0.03, 0.02], 0.13, bloom, '#ffd76a'),
  ])

/** Longueur d'un pont à l'échelle 1, d'une rive à l'autre. */
export const BRIDGE_SPAN = 3.2

/** Un pont bossu : planches et rambardes, ou pierre et parapets. */
export const bridge = (p: Paint, stone: boolean): PropModel => {
  const hump = (x: number) => 0.5 * (1 - (x / 1.6) ** 2)
  const count = stone ? 11 : 17
  const step = BRIDGE_SPAN / count
  const along = Array.from({ length: count }, (_, i) => (i + 0.5) * step - 1.6)
  const slope = (x: number) => Math.atan(-0.39 * x)
  const deck = along.map((x, i) =>
    box(step * (stone ? 1.04 : 0.86), stone ? 0.24 : 0.07, 1, {
      ...p,
      cap: undefined,
      // Une planche sur trois, plus claire.
      color: i % 3 === 1 ? p.top || p.color : p.color,
      at: [x, hump(x) + 0.08, 0],
      turn: [0, 0, slope(x)],
    }),
  )
  const sides = [-0.48, 0.48].flatMap((z) =>
    stone
      ? [
          ...along.map((x) =>
            box(step * 1.02, 0.3, 0.15, {
              ...p,
              at: [x, hump(x) + 0.3, z],
              turn: [0, 0, slope(x)],
            }),
          ),
          // Les culées, sous les deux bouts.
          ...[-1.35, 1.35].map((x) =>
            box(0.55, 0.8, 0.2, { ...p, at: [x, -0.2, z * 0.86] }),
          ),
          ...[-1.6, 1.6].map((x) =>
            box(0.26, 0.62, 0.26, { ...p, at: [x, 0.2, z] }),
          ),
        ]
      : [
          ...[-1.5, -0.75, 0, 0.75, 1.5].map((x) =>
            box(0.09, 0.62, 0.09, { ...p, at: [x, hump(x) + 0.3, z] }),
          ),
          limb(
            [-1.55, -0.8, 0, 0.8, 1.55].map(
              (x) => [x, hump(x) + 0.56, z] as const,
            ),
            0.04,
            0.04,
            p,
          ),
          limb(
            [-1.6, -0.8, 0, 0.8, 1.6].map((x) => [x, hump(x), z] as const),
            0.07,
            0.07,
            p,
          ),
        ],
  )
  return model(1.1, [...deck, ...sides])
}

/** Un toit à deux pans, le faîte le long de x. */
export const gable = (w: number, h: number, d: number, p: Paint) => {
  const side = new Shape()
    .moveTo(-d / 2, 0)
    .lineTo(d / 2, 0)
    .lineTo(0, h)
  const geo = new ExtrudeGeometry(side, { depth: w, bevelEnabled: false })
  geo.translate(0, 0, -w / 2)
  geo.rotateY(Math.PI / 2)
  return paint(geo, { flat: true, ...p })
}

export const pebbles = (color: string, top: string, cap?: string): PropModel =>
  model(0.2, [
    rock(0.12, 3, { color, top, cap, at: [0, 0.03, 0] }),
    rock(0.07, 5, { color, top, cap, at: [0.2, 0.01, 0.08] }),
    rock(0.05, 8, { color, top, cap, at: [-0.12, 0.01, 0.15] }),
  ])

export const boulder = (
  seed: number,
  color: string,
  top: string,
  cap?: string,
) =>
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
export const stack = (
  color: string,
  top: string,
  cap?: string,
): BufferGeometry[] => [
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
export const PALE: Record<string, string> = {
  '#1aa9d6': '#8deaf7',
  '#cf3fb8': '#ff9fe6',
  '#6a3be0': '#b99bff',
}

export const crystals = (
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
export const column = (h: number, at: readonly [number, number, number]) => {
  const stone = { color: '#a8a096', top: '#e6dfd0' }
  const [x, y, z] = at
  return [
    box(0.82, 0.18, 0.82, { ...stone, at: [x, y + 0.09, z] }),
    drum(0.34, 0.38, 0.14, 16, { ...stone, at: [x, y + 0.24, z] }),
    pillar(0.26, 0.31, h, {
      ...stone,
      at: [x, y + 0.3 + h / 2, z],
    }),
  ]
}
export const capital = (h: number, x: number, z: number) => [
  drum(0.4, 0.27, 0.16, 16, { color: '#cfc7b8', at: [x, h + 0.38, z] }),
  box(0.84, 0.16, 0.84, {
    color: '#cfc7b8',
    top: '#efe8da',
    at: [x, h + 0.54, z],
  }),
]

export const cypress = (color = '#33593a', top = '#8fae58'): PropModel =>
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
      // Trois masses qui s'affinent : un seul fuseau étiré serait chauve.
      ...(
        [
          [0.42, 0.85, 1.35],
          [0.38, 1.5, 1.45],
          [0.26, 2.2, 1.7],
        ] as const
      ).map(([r, y, tall], i) =>
        foliage(r, i + 3, 0.07, {
          color,
          top,
          at: [0, y, 0],
          size: [1, tall, 1],
        }),
      ),
    ],
    true,
  )

/** Une plaque découpée en ogive : porte, vitrail, stèle. */
export const arch = (w: number, h: number, depth: number, p: Paint) => {
  const spring = Math.max(0.01, h - w * 0.85)
  const side = new Shape()
    .moveTo(-w / 2, 0)
    .lineTo(w / 2, 0)
    .lineTo(w / 2, spring)
    .quadraticCurveTo(w / 2, h - w * 0.25, 0, h)
    .quadraticCurveTo(-w / 2, h - w * 0.25, -w / 2, spring)
  const bevel = depth > 0.12 ? 0.03 : 0
  const geo = new ExtrudeGeometry(side, {
    depth: depth - bevel * 2,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: isFine() ? 10 : 3,
  })
  geo.translate(0, 0, bevel - depth / 2)
  return paint(geo, p)
}

/** Une corolle ouverte, et son cœur. */
export const petals = (
  [x, y, z]: readonly [number, number, number],
  r: number,
  tint: string,
  heart: string,
): BufferGeometry[] => [
  ...ring(7, r).map(([dx, dz], i) =>
    blade([x, y, z], [x + dx, y + r * 0.45, z + dz], r * 0.75, {
      color: tint,
      tone: 0.9 + (i % 2) * 0.16,
    }),
  ),
  blob(r * 0.3, 1, 0, { color: heart, at: [x, y + r * 0.2, z] }, 2),
]

/** Une palme : une nervure arquée, garnie de folioles qui retombent. */
export const palmLeaf = (a: number, i: number): BufferGeometry[] => {
  const [x, z] = [Math.cos(a), Math.sin(a)]
  const long = 1.2 + (i % 3) * 0.14
  const lift = 0.62 - (i % 4) * 0.13
  const droop = 1.05 + (i % 3) * 0.16
  const at = (t: number): readonly [number, number, number] => [
    0.42 + x * long * t,
    2.36 + lift * t - droop * t * t,
    0.1 + z * long * t,
  ]
  const leaflets = isFine() ? 13 : 7
  const leaf = { color: '#4b9440', top: '#a9d45c' }
  return [
    limb([at(0), at(0.35), at(0.7), at(0.97)], 0.03, 0.008, {
      color: '#8fae4a',
    }),
    blade(at(0.86), at(1.12), 0.09, { ...leaf, tone: 1.05 }),
    ...Array.from({ length: leaflets }, (_, k) => {
      const t = 0.12 + (k / leaflets) * 0.86
      const [px, py, pz] = at(t)
      // Longues au milieu, courtes aux deux bouts, couchées vers la pointe.
      const size = 0.5 * Math.sin(Math.PI * (0.16 + t * 0.76)) + 0.07
      return [-1, 1].map((s) =>
        blade(
          [px, py, pz],
          [
            px + (x * 0.62 - z * s * 0.8) * size,
            py - size * (0.32 + t * 0.35),
            pz + (z * 0.62 + x * s * 0.8) * size,
          ],
          isFine() ? 0.1 : 0.17,
          { ...leaf, tone: 0.84 + ((k * 5 + s) % 4) * 0.08 },
        ),
      )
    }).flat(),
  ]
}

export const palm = (): PropModel =>
  model(
    2.8,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.04, 0.8, 0],
          [0.18, 1.6, 0.04],
          [0.42, 2.38, 0.1],
        ],
        0.17,
        0.09,
        { color: '#8a6240', top: '#c39a68' },
        13,
      ),
      ...ring(9, 1, 0.2).flatMap(([, , a], i) => palmLeaf(a, i)),
      ...ring(3, 0.11).map(([x, z], i) =>
        blob(
          0.09,
          i,
          0,
          { color: '#6b4527', top: '#a3713f', at: [0.42 + x, 2.24, 0.1 + z] },
          2,
        ),
      ),
    ],
    true,
  )
