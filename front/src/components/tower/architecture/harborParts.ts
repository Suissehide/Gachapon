// Les pièces de la Tour de Prisme : fenêtres et volets, vitraux, cloches,
// bardeaux. Chacune se modèle à plat, z vers le vide, avant d'aller au mur.
import {
  type BufferGeometry,
  ExtrudeGeometry,
  Path,
  Shape,
  TorusGeometry,
} from 'three'

import { plank } from '../../battle/grid/scenery/carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  type Paint,
  paint,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import { rowboat } from '../../battle/grid/scenery/props/boats.ts'
import {
  BRASS,
  CORAL,
  coil,
  DRIFTWOOD,
  ROPE,
  SLATE,
  SPECTRUM,
  torus,
} from '../../battle/grid/scenery/props/harbor.ts'
import { petals, ring } from '../../battle/grid/scenery/props/shared.ts'

/** La pierre blanche des encadrements, lisse et claire. */
export const TRIM = { color: '#dfe7ea', top: '#ffffff', glow: 0.08 }
const GLASS = { color: '#ffb65c', top: '#fff1c4', glow: 0.5 }
const LEAFAGE = { color: '#3f8a5a', top: '#9fdc8a' }

/** Le tour d'une baie en plein cintre, large de `w`, haute de `h`. */
const outline = <T extends Path>(path: T, w: number, h: number): T => {
  path.moveTo(-w / 2, 0)
  path.lineTo(w / 2, 0)
  path.lineTo(w / 2, h - w / 2)
  path.absarc(0, h - w / 2, w / 2, 0, Math.PI, false)
  path.lineTo(-w / 2, 0)
  return path
}

const extruded = (side: Shape, depth: number, bevel: number, p: Paint) => {
  const geo = new ExtrudeGeometry(side, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 2,
    curveSegments: isFine() ? 14 : 5,
  })
  return paint(geo, p)
}

/** Une baie pleine : vitre, porte. */
export const bay = (w: number, h: number, depth: number, p: Paint) =>
  extruded(outline(new Shape(), w, h), depth, 0, p)

/** Un encadrement, creusé : la vitre s'y voit en retrait. */
export const frame = (
  w: number,
  h: number,
  wide: number,
  depth: number,
  p: Paint,
) => {
  const side = outline(new Shape(), w + wide * 2, h + wide)
  side.holes.push(outline(new Path(), w, h))
  return extruded(side, depth, 0.018, p)
}

/** Une part de vitrail, d'un angle à l'autre autour du centre. */
const pane = (
  r0: number,
  r1: number,
  from: number,
  to: number,
  tint: string,
  at: readonly [number, number, number],
) => {
  const side = new Shape()
  side.absarc(0, 0, r1, from, to, false)
  side.absarc(0, 0, r0, to, from, true)
  return extruded(side, 0.02, 0, {
    color: tint,
    top: '#ffffff',
    glow: 0.34,
    at,
  })
}

/** Un reflet : deux traits clairs en biais sur le verre. */
const glare = (x: number, y: number, z: number, k: number) =>
  [0, 1].map((i) =>
    box(0.045 * k * (1 - i * 0.5), 0.34 * k, 0.004, {
      color: '#ffffff',
      glow: 0.5,
      at: [x + i * 0.07 * k, y - i * 0.03 * k, z],
      turn: [0, 0, -0.6],
    }),
  )

/** L'imposte d'une baie : un soleil de verre, une couleur par rayon. */
const fanlight = (w: number, y: number, z: number, shift: number) => {
  const r = w / 2 - 0.015
  const n = 6
  return [
    ...Array.from({ length: n }, (_, i) =>
      pane(
        r * 0.36,
        r,
        (i / n) * Math.PI + 0.035,
        ((i + 1) / n) * Math.PI - 0.035,
        SPECTRUM[(i + shift) % 6],
        [0, y, z],
      ),
    ),
    pane(0, r * 0.28, 0, Math.PI, '#fff0b8', [0, y, z]),
  ]
}

/** Un volet : son cadre, ses lames inclinées, ses ferrures. */
const shutter = (w: number, h: number, p: Paint): BufferGeometry[] => {
  const slats = isFine() ? 9 : 5
  return [
    box(w, h, 0.025, { ...p, at: [0, h / 2, 0] }),
    ...[-1, 1].flatMap((s) => [
      box(0.045, h, 0.07, { ...p, at: [(s * (w - 0.045)) / 2, h / 2, 0.01] }),
      box(w, 0.055, 0.07, {
        ...p,
        at: [0, h / 2 + (s * (h - 0.055)) / 2, 0.01],
      }),
    ]),
    box(w, 0.045, 0.07, { ...p, at: [0, h * 0.5, 0.01] }),
    ...Array.from({ length: slats }, (_, i) =>
      box(w - 0.09, 0.016, 0.075, {
        ...p,
        color: p.top ?? p.color,
        at: [0, 0.075 + ((i + 0.5) / slats) * (h - 0.15), 0.02],
        turn: [0.75, 0, 0],
      }),
    ),
    ...[0.2, 0.8].map((t) =>
      box(w * 0.5, 0.03, 0.02, { ...SLATE, at: [-w * 0.2, h * t, 0.055] }),
    ),
  ]
}

/** Une jardinière débordante. */
const flowerBox = (w: number, seed: number): BufferGeometry[] => [
  box(w, 0.15, 0.2, { ...CORAL, at: [0, 0, 0] }),
  box(w + 0.04, 0.03, 0.24, { ...TRIM, at: [0, 0.075, 0] }),
  ...Array.from({ length: isFine() ? 9 : 5 }, (_, i) => {
    const x = ((i + 0.5) / (isFine() ? 9 : 5) - 0.5) * w * 0.94
    const up = hash(i, seed) * 0.07
    return [
      blob(
        0.07,
        i,
        0.1,
        { ...LEAFAGE, at: [x, 0.11, 0.02 + (i % 2) * 0.04] },
        2,
      ),
      ...(i % 2
        ? petals(
            [x, 0.15 + up, 0.08],
            0.06,
            SPECTRUM[(i + seed) % 6],
            '#ffe07a',
          )
        : [
            blade([x, 0.07, 0.1], [x + 0.03, -0.14 - up, 0.15], 0.07, LEAFAGE),
            blob(
              0.028,
              1,
              0,
              {
                color: SPECTRUM[(i + seed) % 6],
                top: '#ffffff',
                at: [x + 0.03, -0.1 - up, 0.16],
              },
              1,
            ),
          ]),
    ]
  }).flat(),
]

/** La grande fenêtre : cintrée, son soleil de verre, ses persiennes. */
export const casement = (tint: Paint, seed: number): BufferGeometry[] => {
  const [w, h] = [0.66, 1.3]
  const spring = h - w / 2
  return [
    bay(w, h, 0.02, { ...GLASS, at: [0, 0, 0.02] }),
    frame(w, h, 0.1, 0.13, TRIM),
    ...fanlight(w, spring, 0.05, seed),
    // Les croisillons : fins, blancs, en avant du verre.
    box(0.035, spring, 0.05, { ...TRIM, at: [0, spring / 2, 0.06] }),
    ...[0.02, 0.34, 0.66, 1].map((t) =>
      box(w, 0.032, 0.05, { ...TRIM, at: [0, spring * t, 0.06] }),
    ),
    ...glare(-0.2, 0.62, 0.05, 0.8),
    // La clef et l'appui.
    drum(0.1, 0.065, 0.2, 4, {
      ...SLATE,
      flat: true,
      turn: [0, Math.PI / 4, 0],
      at: [0, h + 0.06, 0.1],
    }),
    box(w + 0.42, 0.07, 0.26, { ...TRIM, at: [0, -0.05, 0.1] }),
    ...[-0.36, 0.36].map((x) =>
      drum(0.05, 0.02, 0.15, 10, { ...SLATE, at: [x, -0.15, 0.08] }),
    ),
    ...[-1, 1]
      .flatMap((s) =>
        shutter(0.31, spring + 0.1, tint).map((g) =>
          g
            .scale(s < 0 ? -1 : 1, 1, 1)
            .rotateY(-s * 0.22)
            .translate(s * (w / 2 + 0.28), 0.02, 0.06),
        ),
      )
      .map(facingOut),
    ...flowerBox(0.82, seed).map((g) => g.translate(0, 0.06, 0.24)),
  ]
}

/** Un miroir retourne les triangles : on les remet à l'endroit. */
function facingOut(geo: BufferGeometry): BufferGeometry {
  const pos = geo.attributes.position
  const nor = geo.attributes.normal
  const at = (attribute: typeof pos, i: number) =>
    [attribute.getX(i), attribute.getY(i), attribute.getZ(i)] as const
  const [a, b, c] = [at(pos, 0), at(pos, 1), at(pos, 2)]
  const n = at(nor, 0)
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const outward =
    (u[1] * v[2] - u[2] * v[1]) * n[0] +
    (u[2] * v[0] - u[0] * v[2]) * n[1] +
    (u[0] * v[1] - u[1] * v[0]) * n[2]
  if (outward >= 0) {
    return geo
  }
  for (const attribute of Object.values(geo.attributes)) {
    for (let i = 0; i < attribute.count; i += 3) {
      for (let k = 0; k < attribute.itemSize; k++) {
        const kept = attribute.getComponent(i + 1, k)
        attribute.setComponent(i + 1, k, attribute.getComponent(i + 2, k))
        attribute.setComponent(i + 2, k, kept)
      }
    }
  }
  return geo
}

/** Un oriel : une verrière à cinq pans sous son petit toit d'écailles. */
export const oriel = (tint: Paint): BufferGeometry[] => {
  const r = 0.62
  const sides = [-1.12, -0.56, 0, 0.56, 1.12]
  const flat = 2 * r * Math.sin(0.28)
  return [
    drum(r + 0.06, 0.14, 0.42, 16, { ...SLATE, at: [0, -0.12, 0] }),
    blob(0.13, 1, 0, { ...BRASS, at: [0, -0.36, 0.05] }, 3),
    drum(r + 0.09, r + 0.09, 0.09, 24, { ...TRIM, at: [0, 0.12, 0] }),
    drum(r, r, 0.28, 24, { ...tint, at: [0, 0.28, 0] }),
    drum(r + 0.05, r + 0.05, 0.05, 24, { ...TRIM, at: [0, 0.43, 0] }),
    drum(r - 0.05, r - 0.05, 0.72, 24, { ...GLASS, at: [0, 0.8, 0] }),
    ...sides.flatMap((a) =>
      [
        box(flat, 0.035, 0.04, { ...TRIM, at: [0, 0.86, r - 0.02] }),
        box(flat * 0.8, 0.2, 0.02, {
          color: SPECTRUM[Math.round((a + 1.12) / 0.56)],
          top: '#ffffff',
          glow: 0.34,
          at: [0, 1.02, r - 0.035],
        }),
      ].map((g) => g.rotateY(a)),
    ),
    ...[-1.4, -0.84, -0.28, 0.28, 0.84, 1.4].map((a) =>
      box(0.05, 0.76, 0.06, {
        ...TRIM,
        at: [Math.sin(a) * r, 0.8, Math.cos(a) * r],
        turn: [0, a, 0],
      }),
    ),
    ...glare(-0.06, 0.7, r + 0.005, 0.6),
    drum(r + 0.1, r + 0.06, 0.08, 24, { ...TRIM, at: [0, 1.18, 0] }),
    ...scales((y) => (r + 0.2) * (1 - y / 0.62), 0, 0.5, SLATE, 0.2).map((g) =>
      g.translate(0, 1.22, 0),
    ),
    cone(r + 0.12, 0.6, 24, { ...SLATE, at: [0, 1.5, 0] }),
    drum(0.02, 0.03, 0.26, 8, { ...BRASS, at: [0, 1.88, 0] }),
    blob(0.05, 1, 0, { ...BRASS, at: [0, 2.02, 0] }, 2),
  ]
}

/** Une rosace : deux couronnes de verre serties de pierre. */
export const rose = (): BufferGeometry[] => {
  const at = [0, 0.75, 0.04] as const
  const n = 12
  return [
    drum(0.66, 0.66, 0.06, 40, {
      ...TRIM,
      turn: [Math.PI / 2, 0, 0],
      at: [0, 0.75, 0.01],
    }),
    ...Array.from({ length: n }, (_, i) => [
      pane(
        0.33,
        0.57,
        (i / n) * Math.PI * 2 + 0.05,
        ((i + 1) / n) * Math.PI * 2 - 0.05,
        SPECTRUM[Math.floor(i / 2) % 6],
        at,
      ),
      ...(i % 2
        ? [
            pane(
              0.12,
              0.29,
              (i / n) * Math.PI * 2 + 0.06,
              ((i + 2) / n) * Math.PI * 2 - 0.06,
              SPECTRUM[(Math.floor(i / 2) + 3) % 6],
              at,
            ),
          ]
        : []),
    ]).flat(),
    ...ring(n, 0.605).map(([x, y]) =>
      blob(0.045, 1, 0, { ...TRIM, at: [x, 0.75 + y, 0.09] }, 2),
    ),
    blob(
      0.1,
      1,
      0,
      { ...GLASS, glow: 0.8, at: [0, 0.75, 0.05], size: [1, 1, 0.5] },
      3,
    ),
    ...[0.31, 0.59, 0.69].map((r, i) =>
      torus(r, 0.026 + (i === 2 ? 0.03 : 0), { ...TRIM, at: [0, 0.75, 0.07] }),
    ),
  ]
}

/** Une porte vitrée sur son balcon de fer, du linge à la rambarde. */
export const balcony = (tint: Paint): BufferGeometry[] => {
  const [w, h] = [0.6, 1.24]
  const spring = h - w / 2
  const rail = ring(13, 0.66, 0).filter(([, z]) => z > -0.05)
  return [
    bay(w, h, 0.02, { ...GLASS, at: [0, 0.1, 0.02] }),
    frame(w, h, 0.09, 0.12, tint).translate(0, 0.1, 0),
    ...fanlight(w, spring + 0.1, 0.05, 2),
    box(w, 0.36, 0.04, { ...tint, at: [0, 0.28, 0.05] }),
    box(0.05, spring, 0.05, { ...tint, at: [0, spring / 2 + 0.1, 0.06] }),
    ...[0.46, 0.76, spring + 0.1].map((y) =>
      box(w, 0.035, 0.05, { ...tint, at: [0, y, 0.06] }),
    ),
    ...glare(-0.17, 0.72, 0.05, 0.6),
    // Le balcon, porté par deux volutes.
    drum(0.72, 0.6, 0.1, 26, { ...TRIM, at: [0, 0.02, 0.02] }),
    ...[-0.34, 0.34].map((x) =>
      limb(
        [
          [x, -0.03, 0.42],
          [x, -0.16, 0.34],
          [x, -0.4, 0.04],
        ],
        0.055,
        0.04,
        SLATE,
      ),
    ),
    ...rail.map(([x, z]) =>
      drum(0.014, 0.014, 0.36, 6, { ...SLATE, at: [x, 0.25, z] }),
    ),
    limb(
      rail.map(([x, z]) => [x, 0.44, z] as const),
      0.022,
      0.022,
      BRASS,
    ),
    // Deux serviettes mises à sécher, un pot fleuri.
    ...[-0.24, 0.12].map((x, i) =>
      box(0.22, 0.26, 0.02, {
        color: SPECTRUM[i * 3],
        top: '#fff4ea',
        at: [x, 0.32, 0.655 - Math.abs(x) * 0.1],
        turn: [0, x * 0.9, 0],
      }),
    ),
    drum(0.08, 0.055, 0.13, 12, { ...CORAL, at: [0.4, 0.13, 0.3] }),
    ...petals([0.4, 0.27, 0.3], 0.11, '#ff9f3d', '#fff0b8'),
    ...petals([0.45, 0.22, 0.36], 0.08, '#ff5a5a', '#fff0b8'),
  ]
}

/** Une barque mise au sec sur ses bossoirs. */
export const davits = (tint: Paint): BufferGeometry[] => [
  ...rowboat(tint).map((g) =>
    g.scale(1.05, 1.05, 1.05).rotateX(0.24).translate(0, 0.42, 0.42),
  ),
  ...[-0.38, 0.38].flatMap((x) => [
    limb(
      [
        [x, 0.1, 0.02],
        [x, 0.95, 0.06],
        [x, 1.32, 0.24],
        [x, 1.3, 0.46],
      ],
      0.045,
      0.03,
      TRIM,
    ),
    limb(
      [
        [x, 1.3, 0.46],
        [x, 1, 0.45],
        [x, 0.62, 0.43],
      ],
      0.013,
      0.013,
      ROPE,
    ),
    drum(0.06, 0.06, 0.05, 14, {
      ...BRASS,
      at: [x, 1.24, 0.46],
      turn: [0, 0, Math.PI / 2],
    }),
    box(0.16, 0.2, 0.06, { ...SLATE, at: [x, 0.12, 0.03] }),
  ]),
  ...coil([0.62, 0.1, 0.12], 0.13),
]

/** La cloche de brume, sous son arceau. */
export const fogBell = (): BufferGeometry[] => [
  ...[-0.42, 0.42].map((x) =>
    limb(
      [
        [x, 0.12, 0.02],
        [x, 0.7, 0.3],
        [x * 0.75, 1.28, 0.38],
      ],
      0.05,
      0.04,
      DRIFTWOOD,
    ),
  ),
  plank(1.05, 0.11, 0.14, 4, { ...DRIFTWOOD, at: [0, 1.32, 0.38] }),
  ...[0, 1].map((s) =>
    plank(1.2, 0.045, 0.3, s + 2, {
      ...CORAL,
      at: [0, 1.46, 0.38 + (s ? 0.12 : -0.12)],
      turn: [s ? 0.62 : -0.62, 0, 0],
    }),
  ),
  // La cloche : épaule ronde, robe évasée, battant et sa corde.
  drum(0.06, 0.06, 0.12, 12, { ...BRASS, at: [0, 1.22, 0.38] }),
  blob(0.2, 1, 0, { ...BRASS, at: [0, 1.04, 0.38], size: [1, 0.8, 1] }, 4),
  drum(0.2, 0.33, 0.34, 28, { ...BRASS, at: [0, 0.86, 0.38] }),
  drum(0.35, 0.35, 0.05, 28, { ...BRASS, at: [0, 0.68, 0.38] }),
  torus(0.235, 0.014, {
    ...SLATE,
    at: [0, 0.95, 0.38],
    turn: [Math.PI / 2, 0, 0],
  }),
  blob(0.07, 1, 0, { ...SLATE, at: [0, 0.63, 0.38] }, 3),
  limb(
    [
      [0, 0.6, 0.38],
      [0.03, 0.35, 0.4],
      [0, 0.08, 0.38],
    ],
    0.014,
    0.018,
    ROPE,
  ),
  blob(0.04, 3, 0.1, { ...ROPE, at: [0, 0.06, 0.38] }, 2),
]

/** Un filet qui sèche, ses flotteurs de verre, une ancre. */
export const netting = (seed: number): BufferGeometry[] => {
  const dip = (u: number, v: number) =>
    [
      (u - 0.5) * 1.35,
      1.4 -
        v * (0.95 + Math.sin(u * Math.PI) * 0.35) -
        Math.sin(u * 6.3) ** 2 * 0.07,
      0.09 + Math.sin(u * 9 + v * 4) * 0.03,
    ] as const
  const n = isFine() ? 9 : 5
  return [
    drum(0.03, 0.03, 1.5, 10, {
      ...DRIFTWOOD,
      at: [0, 1.42, 0.08],
      turn: [0, 0, Math.PI / 2],
    }),
    ...Array.from({ length: n * 2 }, (_, i) => {
      const lean = i % 2 ? 0.5 : -0.5
      const from = Math.floor(i / 2) / (n - 1)
      return limb(
        [0, 0.5, 1].map((v) =>
          dip(Math.min(1, Math.max(0, from + lean * v * 0.8)), v),
        ),
        0.011,
        0.011,
        { color: '#3f8f86', top: '#a4e0cc' },
      )
    }),
    limb(
      [0, 0.25, 0.5, 0.75, 1].map((u) => dip(u, 1)),
      0.02,
      0.02,
      ROPE,
    ),
    ...[0.08, 0.3, 0.52, 0.74, 0.94].map((u, i) => {
      const [x, y, z] = dip(u, 1)
      return blob(
        0.085,
        1,
        0,
        {
          color: SPECTRUM[(i + seed) % 6],
          top: '#ffffff',
          glow: 0.12,
          at: [x, y - 0.04, z + 0.05],
        },
        3,
      )
    }),
    // L'ancre, en travers.
    ...[
      limb(
        [
          [0, 0, 0],
          [0, 0.4, 0],
          [0, 0.82, 0],
        ],
        0.04,
        0.035,
        SLATE,
      ),
      limb(
        [
          [-0.32, 0.2, 0],
          [0, -0.03, 0],
          [0.32, 0.2, 0],
        ],
        0.03,
        0.03,
        SLATE,
      ),
      ...[-1, 1].map((s) =>
        cone(0.075, 0.16, 4, {
          ...SLATE,
          at: [s * 0.33, 0.23, 0],
          turn: [0, 0, s * 0.4],
        }),
      ),
      box(0.36, 0.05, 0.05, { ...DRIFTWOOD, at: [0, 0.66, 0] }),
      paint(new TorusGeometry(0.075, 0.02, 8, 18), {
        ...BRASS,
        at: [0, 0.9, 0],
      }),
    ].map((g) => g.rotateZ(0.32).translate(0.05, 0.42, 0.17)),
  ]
}

/** Des bardeaux arrondis, en rangs qui se chevauchent sur un corps rond. */
export const scales = (
  r: (y: number) => number,
  from: number,
  to: number,
  p: Paint,
  size: number,
  hidden = -0.2,
): BufferGeometry[] => {
  const rows = Math.ceil((to - from) / (size * 0.72))
  return Array.from({ length: rows }, (_, row) => {
    const y = from + ((row + 0.35) / rows) * (to - from)
    const wide = r(y)
    const n = Math.max(6, Math.round((Math.PI * 2 * wide) / (size * 0.98)))
    const lean = Math.atan2(r(y) - r(y + 0.05), 0.05)
    return ring(n, 1, ((row % 2) * Math.PI) / n).flatMap(([, , a], i) =>
      Math.cos(a) < hidden
        ? []
        : [
            drum(size * 0.52, size * 0.52, 0.035, isFine() ? 12 : 6, {
              ...p,
              color: hash(row, i) > 0.72 ? (p.top ?? p.color) : p.color,
              turn: [Math.PI / 2, 0, 0],
              size: [1, 1, 1.25],
            })
              .rotateX(-lean - 0.1)
              .translate(0, y, wide + 0.012)
              .rotateY(a),
          ],
    )
  }).flat()
}

/** Le hublot : une vitre bombée, sa bague de laiton, l'eau du ciel dedans. */
export const porthole = (tint: Paint): BufferGeometry[] => [
  drum(0.72, 0.72, 0.08, 40, {
    ...tint,
    turn: [Math.PI / 2, 0, 0],
    at: [0, 0.75, 0.02],
  }),
  torus(0.6, 0.085, { ...BRASS, at: [0, 0.75, 0.09] }),
  ...ring(12, 0.6).map(([x, y]) =>
    blob(0.034, 1, 0, { ...SLATE, at: [x, 0.75 + y, 0.18] }, 1),
  ),
  // Un verre par couleur, du bord vers le cœur.
  ...SPECTRUM.map((glass, i) =>
    drum(0.54 - i * 0.085, 0.54 - i * 0.085, 0.05, 40, {
      color: glass,
      top: '#ffffff',
      glow: 0.36,
      turn: [Math.PI / 2, 0, 0],
      at: [0, 0.75, 0.09 + i * 0.014],
    }),
  ),
  ...glare(-0.24, 1, 0.19, 0.9),
  ...[-0.13, 0.13].map((y) =>
    box(0.24, 0.09, 0.1, { ...BRASS, at: [-0.72, 0.75 + y, 0.09] }),
  ),
  drum(0.04, 0.04, 0.44, 12, { ...SLATE, at: [-0.8, 0.75, 0.11] }),
  box(0.26, 0.07, 0.07, {
    ...BRASS,
    at: [0.72, 0.8, 0.14],
    turn: [0, 0, 0.5],
  }),
]
