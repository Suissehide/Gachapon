// Les bateaux du port : une coque bordée planche à planche, un pont, et de quoi
// naviguer. La proue pointe vers +x, la flottaison est à y = 0.
import {
  BufferGeometry,
  Color,
  ConeGeometry,
  Float32BufferAttribute,
  TorusGeometry,
  Vector3,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import {
  blob,
  box,
  drum,
  isFine,
  limb,
  type Paint,
  paint,
} from '../modeling.ts'

type P3 = readonly [number, number, number]

const WOOD = { color: '#8a6a4c', top: '#dcb98a', skin: 'wood' as const }
const MAST = { color: '#7a5636', top: '#c99a66', skin: 'wood' as const }
const LINE = { color: '#b89a68', top: '#ecd6a0' }
const CREAM = { color: '#e2ddd0', top: '#ffffff' }
const DARK = { color: '#3a4654', top: '#8496a5' }
const PANE = { color: '#ffb84a', top: '#fff0b8', glow: 0.55 }
/** L'antisalissure, sous la flottaison. */
const KEEL = new Color('#8f3a30')

/** Une nappe tendue sur une grille de points, `shade` par bande. */
function cloth(
  grid: P3[][],
  p: Paint,
  shade: (row: number) => number = () => 1,
): BufferGeometry {
  const position: number[] = []
  const tones: number[] = []
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let j = 0; j + 1 < grid[i].length; j++) {
      const [a, b, c, d] = [
        grid[i][j],
        grid[i + 1][j],
        grid[i + 1][j + 1],
        grid[i][j + 1],
      ]
      position.push(...a, ...b, ...c, ...a, ...c, ...d)
      tones.push(...Array<number>(6).fill(shade(j)))
    }
  }
  const flat = new BufferGeometry()
  flat.setAttribute('position', new Float32BufferAttribute(position, 3))
  const smooth = mergeVertices(flat, 1e-4)
  smooth.computeVertexNormals()
  const geo = smooth.toNonIndexed()
  geo.setAttribute('shade', new Float32BufferAttribute(tones, 1))
  return paint(geo, p)
}

type Lines = { long: number; beam: number; free: number }

/** Le galbe : demi-largeur, plat-bord et quille le long de la coque. */
const linesOf = ({ long, beam, free }: Lines) => ({
  x: (u: number) => (u * long) / 2,
  half: (u: number) =>
    beam * (u > 0 ? (1 - u ** 2.4) ** 0.85 + 0.012 : 1 - 0.36 * u * u),
  sheer: (u: number) => free * (1 + (u > 0 ? 0.75 : 0.28) * u * u),
  keel: (u: number) => -free * 0.5 * (1 - Math.max(0, u) ** 5 * 2.2),
})

/** Une coque ouverte : bordés, tableau arrière, plat-bord, pont ou fond. */
export const hull = (
  size: Lines,
  p: Paint,
  trim: Paint,
  deck = 0.72,
): BufferGeometry[] => {
  const { x, half, sheer, keel } = linesOf(size)
  const n = isFine() ? 20 : 10
  const m = isFine() ? 14 : 6
  const us = Array.from({ length: n + 1 }, (_, i) => (i / n) * 2 - 1)
  const at = (u: number, v: number, inset = 0): P3 => {
    const up = Math.abs(v)
    const y = keel(u) + (sheer(u) - keel(u)) * up ** 1.35
    const out = (half(u) - inset) * (1 - (1 - up) ** 2.3) ** 0.62
    return [x(u), y, Math.sign(v) * Math.max(0.001, out)]
  }
  const vs = Array.from({ length: m + 1 }, (_, j) => (j / m) * 2 - 1)
  // Un bordé sur deux un peu plus sombre : on lit les planches.
  const strake = (j: number) =>
    0.9 + (Math.abs(j - (m - 1) / 2) % 2 < 1 ? 0.16 : 0)
  const skin = cloth(
    us.map((u) => vs.map((v) => at(u, v))),
    p,
    strake,
  )
  // L'antisalissure s'arrête net à la flottaison, sur l'arête d'un bordé.
  const tint = skin.attributes.color
  for (let i = 0; i < tint.count; i++) {
    const strakeOf = Math.floor(i / 6) % m
    if (Math.abs(strakeOf - (m - 1) / 2) < m * 0.24) {
      tint.setXYZ(i, KEEL.r, KEEL.g, KEEL.b)
    }
  }
  const floor = (u: number) => keel(u) + (sheer(u) - keel(u)) * deck
  const inner = 0.9
  return [
    skin,
    // Le tableau, à l'arrière.
    cloth(
      vs.map((v) => [at(-1, v), [x(-1) - 0.004, sheer(-1), 0] as const]),
      { ...trim, color: p.color },
    ),
    // Le pont, bombé, lames dans la longueur.
    cloth(
      Array.from({ length: 7 }, (_, j) => {
        const s = (j / 6) * 2 - 1
        return us.map(
          (u): P3 => [
            x(u) * 0.985,
            floor(u) + 0.02 * (1 - s * s),
            s * half(u) * inner,
          ],
        )
      }),
      WOOD,
    ),
    // L'intérieur du bordé, du pont au plat-bord.
    ...[-1, 1].map((s) =>
      cloth(
        us.map((u) => {
          const low: P3 = [x(u) * 0.985, floor(u), s * half(u) * inner]
          const high: P3 = [x(u) * 0.985, sheer(u), s * half(u) * 0.97]
          return s > 0 ? [high, low] : [low, high]
        }),
        { color: '#6b4c34', top: '#b48a5e' },
      ),
    ),
    ...[-1, 1].map((s) =>
      limb(
        us
          .filter((_, i) => i % 5 === 0 || i === n)
          .map((u) => [x(u), sheer(u) + 0.008, s * half(u)] as const),
        0.026,
        0.026,
        trim,
      ),
    ),
    // Une lisse claire sous le plat-bord, l'étrave.
    ...[-1, 1].map((s) =>
      limb(
        us
          .filter((_, i) => i % 5 === 0 || i === n)
          .map((u) => {
            const [px, py, pz] = at(u, s * 0.82)
            return [px, py, pz * 1.02] as const
          }),
        0.012,
        0.012,
        trim,
      ),
    ),
    limb(
      [at(0.92, 0), at(0.98, 0.45), [x(1) + 0.015, sheer(1) + 0.05, 0]],
      0.026,
      0.03,
      trim,
    ),
  ]
}

/** Une voile à quatre coins, gonflée, en laizes de deux tons. */
const canvas = (
  [a, b, c, d]: readonly [P3, P3, P3, P3],
  tints: readonly [Paint, Paint],
  belly: number,
  strips = 5,
): BufferGeometry[] => {
  const mix = (p: P3, q: P3, t: number) =>
    new Vector3(...p).lerp(new Vector3(...q), t)
  const at = (s: number, t: number): P3 => {
    const v = mix(a, b, s).lerp(mix(d, c, s), t)
    const puffed =
      Math.sin(Math.PI * (0.12 + s * 0.78)) * Math.sin(t * 2.6 + 0.3)
    return [v.x, v.y, v.z + puffed * belly]
  }
  const n = isFine() ? 8 : 4
  return Array.from({ length: strips }, (_, k) =>
    [0, 1].map((back) => {
      const rows = [0, 0.5, 1].map((r) =>
        Array.from({ length: n + 1 }, (_, i) => {
          const [px, py, pz] = at(i / n, (k + r) / strips)
          return [px, py, pz - back * 0.008] as const
        }),
      )
      // Le jour passe à travers la toile.
      return cloth(back ? rows : [...rows].reverse(), {
        ...tints[k % 2],
        glow: 0.26,
      })
    }),
  ).flat()
}

const pennant = (p: Paint, at: P3) =>
  paint(new ConeGeometry(0.05, 0.24, 3), {
    ...p,
    at,
    turn: [0, 0, Math.PI / 2],
    size: [1, 1, 0.3],
  })

const ringBuoy = (at: P3, tint: string) => [
  paint(new TorusGeometry(0.07, 0.025, 8, 16), { color: tint, at }),
  ...[0, Math.PI / 2].map((a) =>
    box(0.045, 0.19, 0.055, { ...CREAM, at, turn: [0, 0, a] }),
  ),
]

/** Un cotre : grand-voile à corne rayée, foc, haubans. */
export const cutter = (coat: Paint, sail: Paint): BufferGeometry[] => {
  const size = { long: 1.75, beam: 0.33, free: 0.27 }
  const { x, half, sheer } = linesOf(size)
  const foot: P3 = [0.18, 0.2, 0]
  const head: P3 = [0.18, 1.92, 0]
  return [
    ...hull(size, coat, CREAM),
    drum(0.02, 0.036, 1.8, 12, { ...MAST, at: [0.18, 1.06, 0] }),
    blob(0.035, 1, 0, { ...LINE, at: [0.18, 1.97, 0] }, 2),
    // La bôme, la corne, le beaupré.
    limb(
      [
        [0.18, 0.5, 0],
        [-0.3, 0.49, 0.03],
        [-0.8, 0.5, 0.05],
      ],
      0.024,
      0.017,
      MAST,
    ),
    limb(
      [
        [0.17, 1.3, 0],
        [-0.16, 1.5, 0.03],
        [-0.5, 1.72, 0.05],
      ],
      0.02,
      0.014,
      MAST,
    ),
    limb(
      [
        [0.72, 0.38, 0],
        [0.95, 0.45, 0],
        [1.2, 0.54, 0],
      ],
      0.026,
      0.016,
      MAST,
    ),
    ...canvas(
      [
        [-0.76, 0.54, 0.05],
        [0.15, 0.54, 0],
        [0.15, 1.28, 0],
        [-0.47, 1.68, 0.05],
      ],
      [sail, CREAM],
      0.17,
      6,
    ),
    ...canvas(
      [
        [0.27, 0.52, 0.03],
        [1.15, 0.56, 0],
        [0.21, 1.68, 0],
        [0.2, 1.68, 0],
      ],
      [CREAM, CREAM],
      0.13,
      3,
    ),
    // Les haubans et l'étai.
    ...[-1, 1].flatMap((s) =>
      [0.02, 0.32].map((u) =>
        limb(
          [
            [x(u), sheer(u), s * half(u)],
            [0.18, 1.1, s * half(u) * 0.45],
            [0.18, 1.75, 0],
          ],
          0.007,
          0.007,
          LINE,
        ),
      ),
    ),
    limb([[1.2, 0.54, 0], [0.7, 1.2, 0], head], 0.007, 0.007, LINE),
    // Le roof, ses hublots ; la barre ; un coffre et un cordage.
    box(0.42, 0.13, 0.32, { ...CREAM, at: [0.42, 0.3, 0] }),
    box(0.46, 0.03, 0.36, { ...MAST, at: [0.42, 0.375, 0] }),
    ...[0.32, 0.5].map((px) =>
      drum(0.034, 0.034, 0.02, 12, {
        ...PANE,
        at: [px, 0.3, 0.162],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    limb(
      [
        [-0.84, 0.42, 0],
        [-0.7, 0.45, 0.02],
        [-0.56, 0.44, 0.04],
      ],
      0.018,
      0.014,
      MAST,
    ),
    box(0.05, 0.36, 0.03, { ...MAST, at: [-0.9, 0.14, 0] }),
    box(0.2, 0.1, 0.24, { ...WOOD, at: [-0.42, 0.24, -0.08] }),
    ...[0, 1].map((i) =>
      paint(new TorusGeometry(0.075 - i * 0.02, 0.018, 6, 16), {
        ...LINE,
        at: [-0.12, 0.23 + i * 0.03, 0.14],
        turn: [Math.PI / 2, 0, 0],
      }),
    ),
    pennant(coat, [0.05, 1.9, 0]),
    ...[-0.35, 0.1].flatMap((u) =>
      ringBuoy([x(u), 0.17, half(u) + 0.02], coat.color),
    ),
    drum(0.012, 0.012, 0.01, 6, { ...MAST, at: foot }),
  ]
}

/** Un chalutier : timonerie, portique, filet et ses flotteurs. */
export const trawler = (coat: Paint): BufferGeometry[] => {
  const size = { long: 1.85, beam: 0.4, free: 0.34 }
  const { x, half, sheer } = linesOf(size)
  return [
    ...hull(size, coat, CREAM, 0.68),
    // La timonerie : du bois blanc, un bandeau vitré, une casquette.
    box(0.46, 0.4, 0.46, { ...CREAM, at: [0.12, 0.42, 0] }),
    box(0.48, 0.14, 0.48, { ...PANE, at: [0.12, 0.64, 0] }),
    ...[-0.115, 0, 0.115].flatMap((d) => [
      box(0.03, 0.17, 0.5, { ...CREAM, at: [0.12 + d * 2, 0.64, 0] }),
      box(0.5, 0.17, 0.03, { ...CREAM, at: [0.12, 0.64, d * 2] }),
    ]),
    box(0.6, 0.05, 0.6, { ...coat, at: [0.15, 0.75, 0] }),
    box(0.13, 0.3, 0.02, { ...MAST, at: [-0.01, 0.4, 0.235] }),
    drum(0.05, 0.05, 0.02, 14, {
      ...PANE,
      at: [0.24, 0.45, 0.235],
      turn: [Math.PI / 2, 0, 0],
    }),
    // La cheminée et le mât, son feu, ses haubans.
    drum(0.06, 0.07, 0.26, 14, { ...DARK, at: [-0.02, 0.89, -0.12] }),
    drum(0.064, 0.064, 0.06, 14, { ...coat, at: [-0.02, 0.93, -0.12] }),
    drum(0.016, 0.026, 0.8, 10, { ...MAST, at: [0.24, 1.14, 0] }),
    blob(0.04, 1, 0, { ...PANE, glow: 0.9, at: [0.24, 1.56, 0] }, 2),
    limb(
      [
        [0.24, 1.5, 0],
        [0.6, 0.95, 0],
        [0.92, 0.58, 0],
      ],
      0.007,
      0.007,
      LINE,
    ),
    ...[0, 1, 2, 3].map((i) =>
      box(0.1, 0.075, 0.012, {
        color: ['#ff5a5a', '#ffe14a', '#46c3f5', '#58d98a'][i],
        at: [0.36 + i * 0.14, 1.27 - i * 0.2, 0],
        turn: [0, 0, -0.9],
      }),
    ),
    // Le portique arrière et le chalut qui pend.
    ...[-1, 1].map((s) =>
      limb(
        [
          [-0.72, 0.25, s * 0.3],
          [-0.74, 0.75, s * 0.28],
          [-0.76, 1, s * 0.2],
        ],
        0.026,
        0.022,
        DARK,
      ),
    ),
    limb(
      [
        [-0.76, 1, -0.2],
        [-0.76, 1.04, 0],
        [-0.76, 1, 0.2],
      ],
      0.024,
      0.024,
      DARK,
    ),
    limb(
      [
        [-0.74, 1, 0],
        [-0.4, 0.9, 0],
        [0, 0.82, 0],
      ],
      0.012,
      0.012,
      LINE,
    ),
    blob(
      0.2,
      4,
      0.12,
      {
        color: '#2f6f68',
        top: '#7fc4ae',
        at: [-0.5, 0.32, 0.05],
        size: [1.2, 0.7, 1],
      },
      4,
    ),
    ...[-0.16, -0.05, 0.06, 0.17].map((d, i) =>
      blob(
        0.042,
        1,
        0,
        {
          color: '#ef7a2c',
          top: '#ffc06a',
          at: [-0.5 + d * 1.2, 0.44 - Math.abs(d) * 0.3, 0.12 + (i % 2) * 0.05],
        },
        2,
      ),
    ),
    limb(
      [
        [-0.76, 1.02, 0.05],
        [-0.68, 0.7, 0.08],
        [-0.55, 0.42, 0.05],
      ],
      0.02,
      0.05,
      { color: '#2f6f68', top: '#7fc4ae' },
    ),
    // Des pneus en défenses, une bouée, une ancre à la proue.
    ...[-0.5, -0.05, 0.4].map((u) =>
      paint(new TorusGeometry(0.075, 0.03, 8, 16), {
        ...DARK,
        at: [x(u), 0.17, half(u) + 0.025],
      }),
    ),
    ...ringBuoy([0.12, 0.43, 0.25], '#e0502f').slice(0, 1),
    limb(
      [
        [0.78, 0.43, 0.13],
        [0.8, 0.3, 0.17],
        [0.78, 0.2, 0.18],
      ],
      0.014,
      0.014,
      DARK,
    ),
    limb(
      [
        [0.71, 0.24, 0.18],
        [0.78, 0.18, 0.19],
        [0.85, 0.24, 0.17],
      ],
      0.012,
      0.012,
      DARK,
    ),
    box(0.03, sheer(0.6), 0.03, { ...MAST, at: [x(0.62), 0.42, 0] }),
  ]
}

/** Une felouque : une seule voile latine, haute, couleur d'épice. */
export const felucca = (coat: Paint, sail: Paint): BufferGeometry[] => [
  ...hull({ long: 1.6, beam: 0.29, free: 0.23 }, coat, WOOD),
  drum(0.02, 0.034, 1.05, 12, { ...MAST, at: [0.22, 0.65, 0] }),
  limb(
    [
      [0.72, 0.42, 0.02],
      [0.18, 1.14, 0.03],
      [-0.55, 1.95, 0.02],
    ],
    0.024,
    0.014,
    MAST,
  ),
  ...canvas(
    [
      [-0.62, 0.42, 0.05],
      [0.7, 0.44, 0.02],
      [-0.52, 1.9, 0.02],
      [-0.55, 1.92, 0.02],
    ],
    [sail, { ...sail, color: sail.top ?? sail.color }],
    0.2,
    6,
  ),
  ...[-0.42, -0.05].map((px) =>
    box(0.13, 0.03, 0.44, { ...WOOD, at: [px, 0.2, 0] }),
  ),
  // Un panier de poissons, une jarre.
  drum(0.1, 0.075, 0.12, 14, { ...LINE, at: [-0.24, 0.2, 0.08] }),
  ...[0, 1, 2].map((i) =>
    blob(
      0.035,
      1,
      0,
      {
        color: '#5b8fa8',
        top: '#d5eef2',
        at: [-0.27 + i * 0.035, 0.27, 0.06 + (i % 2) * 0.04],
        size: [1.9, 0.6, 0.7],
        turn: [0, i, 0.2],
      },
      2,
    ),
  ),
  blob(
    0.075,
    1,
    0,
    {
      color: '#b0563a',
      top: '#e89a6c',
      at: [0.08, 0.2, -0.08],
      size: [1, 1.2, 1],
    },
    3,
  ),
]

/** Une barque et ses avirons. */
export const rowboat = (coat: Paint): BufferGeometry[] => [
  ...hull({ long: 1.15, beam: 0.24, free: 0.2 }, coat, CREAM, 0.4),
  ...[-0.3, 0.02, 0.28].map((px) =>
    box(0.12, 0.028, 0.4, { ...WOOD, at: [px, 0.15, 0] }),
  ),
  ...[-1, 1].flatMap((s) => [
    limb(
      [
        [-0.42, 0.24, s * 0.06],
        [0, 0.24, s * 0.2],
        [0.36, 0.2, s * 0.36],
      ],
      0.014,
      0.016,
      MAST,
    ),
    box(0.17, 0.012, 0.065, {
      ...CREAM,
      at: [0.43, 0.19, s * 0.39],
      turn: [0, -s * 0.4, -0.1],
    }),
  ]),
]
