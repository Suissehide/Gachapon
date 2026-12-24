// Sève : la canopée. On marche sur les branches d'arbres géants, au-dessus
// d'une mer de feuillage ; la sève y perle en gouttes d'ambre.
import {
  BufferAttribute as Attr,
  type BufferGeometry,
  Shape,
  ShapeGeometry,
} from 'three'

import { barkAt, bole, plank } from '../carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  foliage,
  isFine,
  limb,
  type Paint,
  paint,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import {
  type At,
  fern,
  lantern,
  moss,
  mushroom,
  vine,
} from './blockers/parts.ts'
import {
  arch,
  blades,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  petals,
  ring,
} from './shared.ts'

export const GIANT = { color: '#5a3a26', top: '#b98654', skin: 'wood' as const }
export const LEAF = { color: '#4f9a34', top: '#c9ec62' }
export const AMBER = { color: '#e8820e', top: '#ffd764', glow: 0.5 }
export const BLOSSOM = { color: '#e0568c', top: '#ffc2d8' }
export const PLANK = { color: '#8a5f38', top: '#dcab6c', skin: 'wood' as const }
export const THATCH = {
  color: '#b98a34',
  top: '#f3d67c',
  skin: 'wood' as const,
}

/** Une feuille géante, galbée, avec sa nervure et ses bords festonnés. */
export const bigLeaf = (
  long: number,
  wide: number,
  p: Paint,
  arcBy = 0.5,
): BufferGeometry[] => {
  const cut = new Shape().moveTo(0, 0)
  const lobes = isFine() ? 9 : 4
  for (const s of [1, -1]) {
    for (let i = 1; i <= lobes; i++) {
      const at = (k: number) => (s > 0 ? k / lobes : 1 - k / lobes)
      const width = (t: number) => Math.sin(Math.PI * t ** 0.72) * wide * s
      const [t0, t1] = [at(i - 1), at(i)]
      const mid = (t0 + t1) / 2
      cut.quadraticCurveTo(
        width(mid) * 1.16 + s * 0.01,
        mid * long,
        width(t1),
        t1 * long,
      )
    }
  }
  const curve = (x: number, y: number) => {
    const t = y / long
    // La feuille monte, s'arque, puis retombe ; ses bords se creusent.
    const a = t * arcBy * 2.6
    const r = long / (arcBy * 2.6)
    return [
      x,
      Math.sin(a) * r + (Math.abs(x) / wide) ** 2 * wide * 0.22,
      (1 - Math.cos(a)) * r,
    ] as const
  }
  const skin = (back: boolean) => {
    const geo = new ShapeGeometry(cut, isFine() ? 5 : 2)
    const loose = geo.toNonIndexed()
    // Un maillage plus serré, sans quoi le galbe serait une charnière.
    const from = loose.attributes.position
    const out: number[] = []
    const split = (
      a: readonly number[],
      b: readonly number[],
      c: readonly number[],
      depth: number,
    ) => {
      if (depth === 0) {
        for (const v of back ? [a, c, b] : [a, b, c]) {
          out.push(v[0], v[1])
        }
        return
      }
      const mid = (p: readonly number[], q: readonly number[]) => [
        (p[0] + q[0]) / 2,
        (p[1] + q[1]) / 2,
      ]
      const [ab, bc, ca] = [mid(a, b), mid(b, c), mid(c, a)]
      split(a, ab, ca, depth - 1)
      split(ab, b, bc, depth - 1)
      split(ca, bc, c, depth - 1)
      split(ab, bc, ca, depth - 1)
    }
    for (let i = 0; i < from.count; i += 3) {
      const v = [0, 1, 2].map((k) => [from.getX(i + k), from.getY(i + k)])
      split(v[0], v[1], v[2], isFine() ? 2 : 1)
    }
    return out
  }
  const flat = [...skin(false), ...skin(true)]
  const geo = new ShapeGeometry(new Shape())
  const position = new Float32Array((flat.length / 2) * 3)
  const shade = new Float32Array(flat.length / 2)
  for (let i = 0; i < flat.length / 2; i++) {
    const [x, y] = [flat[i * 2], flat[i * 2 + 1]]
    position.set(curve(x, y), i * 3)
    // Les nervures secondaires, en chevrons.
    const vein = Math.abs(((y / long - Math.abs(x) / wide / 3) * 9) % 1)
    shade[i] = 0.86 + vein * 0.2
  }
  geo.setIndex(null)
  geo.deleteAttribute('uv')
  geo.setAttribute('position', new Attr(position, 3))
  geo.setAttribute('normal', new Attr(new Float32Array(position.length), 3))
  geo.setAttribute('shade', new Attr(shade, 1))
  geo.computeVertexNormals()
  const rib = [0, 0.33, 0.66, 0.97].map((t) => {
    const [x, y, z] = curve(0, t * long)
    return [x, y, z - 0.012] as const
  })
  return [
    paint(geo, p),
    limb(rib, 0.035, 0.008, { color: p.top ?? p.color, top: '#f1ffc0' }),
  ]
}

/** Une touffe de feuilles géantes, tournées vers la lumière. */
const leafFan = (seed: number, long: number, p: Paint): PropModel =>
  model(
    long * 1.25,
    [
      ...ring(5, 1, seed).flatMap(([, , a], i) =>
        bigLeaf(
          long * (0.78 + hash(i, seed) * 0.42),
          long * 0.27,
          { ...p, color: i % 2 ? p.color : '#3f8630' },
          0.42 + hash(i, seed, 2) * 0.22,
        ).map((g) => g.rotateX(0.16).translate(0, 0, 0.08).rotateY(a)),
      ),
      ...moss([0, 0, 0], 0.24, seed),
    ],
    true,
  )

/** Une fleur géante sur sa tige, un cœur d'ambre. */
const giantFlower = (h: number, tint: Paint, seed: number): PropModel =>
  model(
    h + 0.4,
    [
      limb(
        [
          [0, -0.1, 0],
          [0.12, h * 0.4, 0.02],
          [-0.04, h * 0.8, 0.04],
          [0, h, 0.1],
        ],
        0.075,
        0.05,
        LEAF,
      ),
      ...bigLeaf(0.72, 0.2, LEAF, 0.55).map((g) =>
        g
          .rotateX(0.5)
          .rotateY(1.3)
          .translate(0.08, h * 0.3, 0),
      ),
      ...bigLeaf(0.62, 0.18, LEAF, 0.55).map((g) =>
        g
          .rotateX(0.5)
          .rotateY(-1.7)
          .translate(0.05, h * 0.5, 0),
      ),
      ...[
        ...[0, 1].flatMap((row) =>
          ring(7, 1, row * 0.45).flatMap(([, , a], i) =>
            bigLeaf(
              0.5 - row * 0.12,
              0.17 - row * 0.03,
              {
                ...tint,
                color: i % 2 ? tint.color : (tint.top ?? tint.color),
              },
              0.35,
            )
              .slice(0, 1)
              .map((g) =>
                g
                  .rotateX(1.02 - row * 0.42)
                  .translate(0, 0, 0.05)
                  .rotateY(a),
              ),
          ),
        ),
        blob(0.13, 1, 0, { ...AMBER, at: [0, 0.07, 0], size: [1, 0.7, 1] }, 3),
        ...ring(8, 0.09, seed).map(([x, z]) =>
          blob(0.022, 1, 0, { ...AMBER, at: [x, 0.17, z] }, 1),
        ),
      ].map((g) => g.rotateX(0.35).translate(0, h, 0.1)),
    ],
    true,
  )

/** Une branche dressée où pend une lanterne. */
const lanternBough = (): PropModel =>
  model(2.2, [
    limb(
      [
        [0, -0.15, 0],
        [-0.1, 0.7, 0],
        [0.02, 1.5, 0.02],
        [0.42, 2, 0.05],
        [0.86, 2.02, 0.08],
      ],
      0.18,
      0.05,
      GIANT,
    ),
    limb(
      [
        [-0.06, 1, 0],
        [-0.42, 1.4, -0.05],
        [-0.55, 1.85, 0],
      ],
      0.08,
      0.03,
      GIANT,
    ),
    ...lantern([0.72, 2.02, 0.07], 0.42).map((g) => g),
    foliage(0.36, 4, 0.12, {
      ...LEAF,
      at: [-0.58, 1.98, 0],
      size: [1.15, 0.8, 1.1],
    }),
    foliage(0.24, 6, 0.12, {
      ...LEAF,
      at: [0.94, 2.14, 0.08],
      size: [1.2, 0.7, 1.1],
    }),
    ...vine(
      [
        [0.18, 0.05, 0.1],
        [-0.02, 0.5, 0.17],
        [0.06, 1, 0.13],
        [0.1, 1.45, 0.14],
      ],
      0.1,
    ),
    ...moss([0.1, 0.02, 0.12], 0.2, 5),
  ])

/** Une goutte de sève figée, une lumière prise dedans. */
export const drop = (r: number, at: At): BufferGeometry =>
  blob(r, 2, 0.03, { ...AMBER, at, size: [1, 1.18, 1] }, 4)

const SHAGGY = barkAt(17, 4, 0.8)
/** Un tronc géant : contreforts, écorce en longues crêtes. */
export const giantTrunk = (
  h: number,
  r: number,
  flare: number,
  p: Paint = GIANT,
): BufferGeometry =>
  bole(
    [
      [0, -0.3, 0],
      [0.06 * h * 0.3, h * 0.45, 0],
      [0, h, 0],
    ],
    {
      sides: isFine() ? 96 : 24,
      rings: isFine() ? 44 : 10,
      radius: (t, a) =>
        r * (1 - t * 0.22) +
        flare * (1 - t) ** 6 * (0.55 + 0.45 * Math.cos(a * 6 + 0.6)) +
        SHAGGY(t, a) * r * 0.11,
      shade: (t, a) => 0.6 + SHAGGY(t, a) * 0.52,
    },
    p,
  )

/** Une cabane perchée : planches rondes, toit de chaume, fenêtre allumée. */
export const treehouse = (k: number): BufferGeometry[] =>
  [
    drum(0.86, 0.78, 0.1, 24, { ...PLANK, at: [0, 0, 0] }),
    ...ring(16, 0.52).map(([x, z, a], i) =>
      plank(0.2, 0.74, 0.07, i, {
        ...PLANK,
        color: i % 3 ? PLANK.color : '#6f4a2c',
        turn: [0, Math.PI / 2 - a, 0],
        at: [x, 0.42, z],
      }),
    ),
    cone(0.92, 0.72, 22, { ...THATCH, at: [0, 1.12, 0] }),
    cone(0.62, 0.52, 22, { ...THATCH, at: [0, 1.38, 0] }),
    drum(0.93, 0.9, 0.07, 22, { color: '#8f6a28', at: [0, 0.79, 0] }),
    blob(0.09, 1, 0, { ...AMBER, at: [0, 1.7, 0] }, 2),
    ...ring(12, 0.8).map(([x, z]) =>
      drum(0.018, 0.022, 0.28, 6, { ...PLANK, at: [x, 0.18, z] }),
    ),
    arch(0.28, 0.5, 0.08, { color: '#4a2f1e', at: [0, 0.06, 0.53] }),
    ...[-0.75, 0.75].flatMap((a) => [
      drum(0.13, 0.13, 0.05, 16, {
        color: '#ffb84a',
        top: '#fff0b8',
        glow: 0.7,
        turn: [Math.PI / 2, 0, 0],
        at: [0, 0.48, 0.555],
      }).rotateY(a),
      drum(0.17, 0.17, 0.04, 16, {
        ...GIANT,
        turn: [Math.PI / 2, 0, 0],
        at: [0, 0.48, 0.545],
      }).rotateY(a),
    ]),
  ].map((g) => g.scale(k, k, k))

/** Des coulées de sève le long d'un tronc, une goutte au bout. */
export const sapRun = (
  a: number,
  from: number,
  to: number,
  r: (y: number) => number,
  w = 0.07,
): BufferGeometry[] => {
  const at = (y: number, off = 0): At => {
    const wide = r(y) + 0.015
    const turn = a + Math.sin(y * 3.1 + a) * 0.07 + off
    return [Math.sin(turn) * wide, y, Math.cos(turn) * wide]
  }
  const mid = (t: number) => from + (to - from) * t
  return [
    limb([at(from), at(mid(0.33)), at(mid(0.66)), at(to)], w * 0.55, w, AMBER),
    blob(w * 1.65, 1, 0.04, { ...AMBER, at: at(to), size: [1, 1.3, 1] }, 3),
  ]
}

const worldTree = (): PropModel => {
  const H = 4.1
  const r = (y: number) => 1.02 * (1 - (y / H) * 0.22) + 0.1
  return model(
    6,
    [
      giantTrunk(H, 1.02, 1.1),
      // Les maîtresses branches et leurs houppiers.
      ...(
        [
          [-1.5, 4.5, 0.3, 0.98],
          [1.55, 4.6, 0.1, 1.02],
          [0.1, 4.7, -1.3, 1.05],
          [-0.5, 5.2, 0.1, 1.02],
          [0.75, 5.35, -0.3, 0.95],
          [0.1, 4.75, 0.9, 0.7],
        ] as const
      ).flatMap(([x, y, z, k], i) => [
        limb(
          [
            [x * 0.2, H - 0.7, z * 0.2],
            [x * 0.55, H - 0.1, z * 0.55],
            [x * 0.9, y - 0.3, z * 0.9],
          ],
          0.34,
          0.12,
          GIANT,
        ),
        foliage(k, i + 2, 0.11, {
          ...LEAF,
          color: i % 2 ? LEAF.color : '#3f8a35',
          at: [x, y, z],
          size: [1.08, 0.72, 1.08],
        }),
      ]),
      ...sapRun(0.15, 3.1, 1.15, r, 0.085),
      ...sapRun(-0.5, 2.3, 0.9, r, 0.06),
      ...sapRun(0.75, 2.7, 1.7, r, 0.055),
      drop(0.3, [0.22, 0.2, 1.75]),
      drop(0.2, [-0.75, 0.12, 1.6]),
      ...treehouse(0.95).map((g) =>
        g.rotateY(-0.35).translate(1.35, 2.25, 0.7),
      ),
      limb(
        [
          [0.55, 1.35, 0.4],
          [0.95, 1.75, 0.55],
          [1.3, 2.2, 0.68],
        ],
        0.16,
        0.1,
        GIANT,
      ),
      // L'échelle de corde.
      ...[-0.11, 0.11].map((s) =>
        limb(
          [
            [1.62 + s, 2.24, 1.42],
            [1.6 + s, 1.2, 1.46],
            [1.62 + s, 0.05, 1.5],
          ],
          0.014,
          0.014,
          THATCH,
        ),
      ),
      ...Array.from({ length: 11 }, (_, i) =>
        box(0.27, 0.03, 0.05, { ...PLANK, at: [1.61, 0.18 + i * 0.19, 1.46] }),
      ),
      ...[
        [-0.95, 1.2, 0.6],
        [-1.02, 1.6, 0.35],
        [-0.85, 0.85, 0.85],
      ].map(([x, y, z], i) =>
        blob(
          0.32 - i * 0.05,
          i,
          0,
          {
            color: '#d8682f',
            top: '#ffc07a',
            at: [x, y, z],
            size: [1.1, 0.3, 1],
          },
          4,
        ),
      ),
      ...lantern([-1.15, 3.95, 0.62], 0.7),
      ...lantern([0.35, 3.95, 1.15], 0.5),
      ...moss([-0.6, 0.12, 1.6], 0.34, 3),
      ...moss([0.95, 0.1, 1.55], 0.28, 7),
    ],
    false,
  )
}

/** Une cime vue d'en haut : trois houppiers qui se bousculent. */
const crown = (seed: number, p: Paint): PropModel =>
  model(
    0.6,
    [
      foliage(0.72, seed, 0.12, {
        ...p,
        at: [0, 0, 0],
        size: [1.1, 0.72, 1.1],
      }),
      foliage(0.48, seed + 1, 0.12, {
        ...p,
        at: [0.68, -0.08, 0.2],
        size: [1.1, 0.7, 1.1],
      }),
      foliage(0.42, seed + 2, 0.12, {
        ...p,
        at: [-0.5, -0.1, 0.45],
        size: [1.1, 0.7, 1.1],
      }),
    ],
    true,
  )

export const canopy = (): PropSet => ({
  tall: [
    leafFan(2, 1.25, LEAF),
    leafFan(7, 1, { color: '#6aa83a', top: '#e4f27a' }),
    giantFlower(1.35, BLOSSOM, 1),
    giantFlower(1.05, { color: '#e8a52c', top: '#fff0a4' }, 5),
    giantFlower(1.6, { color: '#7a6ae0', top: '#d4ccff' }, 9),
    lanternBough(),
  ],
  low: [
    model(0.55, [
      ...mushroom([0, 0, 0], 0.24, { color: '#d8682f', top: '#ffb06a' }),
      ...mushroom([0.36, -0.02, 0.12], 0.15, {
        color: '#d8682f',
        top: '#ffb06a',
      }),
      ...moss([0.1, 0, 0.2], 0.16, 2),
    ]),
    model(0.5, fern([0, 0, 0], 0.62, LEAF), true),
    model(0.45, [
      drop(0.2, [0, 0.14, 0]),
      drop(0.12, [0.27, 0.07, 0.08]),
      ...moss([-0.12, 0.02, 0.18], 0.17, 6),
    ]),
    // Un gland tombé, sa cupule.
    model(0.5, [
      ...[
        blob(0.22, 1, 0, { ...PLANK, size: [1, 1.25, 1] }, 4),
        blob(
          0.245,
          3,
          0.03,
          { ...GIANT, at: [0, 0.14, 0], size: [1, 0.62, 1] },
          4,
        ),
        drum(0.025, 0.03, 0.14, 8, { ...GIANT, at: [0, 0.34, 0] }),
      ].map((g) => g.rotateZ(1.15).translate(0, 0.18, 0)),
      ...blades(6, 0.26, 0.26, 0.03, LEAF),
    ]),
    leafFan(4, 0.62, LEAF),
  ],
  cover: [
    model(0.3, blades(7, 0.28, 0.14, 0.03, LEAF), true),
    model(0.2, petals([0, 0.1, 0], 0.11, '#ffd0e2', '#ffd76a')),
    pebbles('#c06f14', '#ffc65a'),
  ],
  // Les cimes des autres arbres percent la brume.
  afloat: [
    crown(2, LEAF),
    crown(5, { color: '#3f8a35', top: '#a8dc58' }),
    crown(8, { color: '#6aa83a', top: '#e4f27a' }),
    crown(11, { color: '#d9762e', top: '#ffd06a' }),
  ],
  afloatTries: 420,
  landmark: worldTree(),
})

/** Une lame de lumière entre deux feuilles : le bord d'une plateforme. */
export const fringe = (r: number, n: number, y: number): BufferGeometry[] =>
  ring(n, r).map(([x, z], i) =>
    blade([x, y, z], [x * 1.12, y - 0.22 - hash(i, n) * 0.2, z * 1.12], 0.16, {
      ...LEAF,
      tone: 0.85 + hash(i, n, 2) * 0.3,
    }),
  )
