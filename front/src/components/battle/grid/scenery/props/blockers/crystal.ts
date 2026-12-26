// Obstacles du cristal.
import { TorusGeometry } from 'three'

import { bole, crag, gem, plank } from '../../carving.ts'
import { blob, box, drum, limb, paint } from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { model, PALE, ring, TAU } from '../shared.ts'
import { type At, facing, lantern, rubble } from './parts.ts'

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

const WOOD = { color: '#7d5232', top: '#c9966a' }
const BEAM = { color: '#54382a', top: '#8f6a4c' }
const IRON = { color: '#363848', top: '#959bb0' }
const STEEL = { color: '#6f7690', top: '#d5dbea' }

/** Une roue de fonte : jante à boudin, rayons, moyeu, tournée vers +z. */
const wheel = (x: number, y: number, z: number, r: number) =>
  [
    paint(new TorusGeometry(r, 0.032, 10, 30), IRON),
    paint(new TorusGeometry(r * 0.86, 0.03, 8, 30), {
      ...STEEL,
      at: [0, 0, 0.012],
    }),
    ...Array.from({ length: 6 }, (_, i) =>
      box(0.03, r * 0.84, 0.03, {
        ...IRON,
        at: [
          Math.sin((i / 6) * TAU) * r * 0.42,
          Math.cos((i / 6) * TAU) * r * 0.42,
          0,
        ],
        turn: [0, 0, (-i / 6) * TAU],
      }),
    ),
    drum(0.05, 0.06, 0.09, 14, {
      ...STEEL,
      at: [0, 0, 0.02],
      turn: [Math.PI / 2, 0, 0],
    }),
  ].map((g) => g.translate(x, y, z))

/** Un wagonnet de mine sur son bout de voie, débordant de cristaux. */
export const mineCart = () => {
  const [LONG, WIDE, LOW, HIGH] = [1.04, 0.66, 0.46, 1.04]
  const FLARE = 0.2
  /** Débord des parois à une hauteur donnée : la caisse s'évase. */
  const out = (y: number) => ((y - LOW) / (HIGH - LOW)) * FLARE * 0.5
  const ROWS = 4
  const tall = (HIGH - LOW) / ROWS
  const lean = Math.atan2(FLARE * 0.5, HIGH - LOW)
  const walls = Array.from({ length: ROWS }, (_, i) => {
    const y = LOW + tall * (i + 0.5)
    const [l, w] = [LONG + out(y) * 2, WIDE + out(y) * 2]
    return [-1, 1].flatMap((s) => [
      plank(l, tall - 0.014, 0.05, i * 3 + s, {
        ...WOOD,
        at: [0, y, (s * w) / 2],
        turn: [s * lean, 0, 0],
      }),
      plank(0.05, tall - 0.014, w, i * 5 + s, {
        ...WOOD,
        at: [(s * l) / 2, y, 0],
        turn: [0, 0, -s * lean],
      }),
    ])
  }).flat()
  /** Une ferrure montante, plaquée sur un long côté, et ses rivets. */
  const strap = (x: number, s: number) => [
    box(0.075, HIGH - LOW + 0.04, 0.03, {
      ...IRON,
      at: [x, (LOW + HIGH) / 2, s * (WIDE / 2 + FLARE * 0.25 + 0.035)],
      turn: [s * lean, 0, 0],
    }),
    ...[0.12, 0.5, 0.88].map((t) => {
      const y = LOW + (HIGH - LOW) * t
      return blob(
        0.018,
        1,
        0,
        { ...STEEL, at: [x, y, s * (WIDE / 2 + out(y) + 0.055)] },
        1,
      )
    }),
  ]
  const [topL, topW] = [LONG + FLARE, WIDE + FLARE]
  const lip = [-1, 1].flatMap((s) => [
    box(topL + 0.12, 0.06, 0.07, { ...IRON, at: [0, HIGH, (s * topW) / 2] }),
    box(0.07, 0.06, topW + 0.12, { ...IRON, at: [(s * topL) / 2, HIGH, 0] }),
  ])
  const corners = [-1, 1].flatMap((i) =>
    [-1, 1].map((j) =>
      limb(
        [
          [(i * LONG) / 2, LOW - 0.03, (j * WIDE) / 2],
          [(i * (LONG + topL)) / 4, (LOW + HIGH) / 2, (j * (WIDE + topW)) / 4],
          [(i * topL) / 2, HIGH + 0.02, (j * topW) / 2],
        ],
        0.05,
        0.05,
        IRON,
      ),
    ),
  )
  const load: Point[] = [
    [-0.06, 0, 0.17, 1.12, 0.51, CYAN],
    [0.3, 0.06, 0.13, 0.82, 1.53, PINK],
    [-0.38, 0.04, 0.14, 0.86, 1.53, VIOLET],
    [0.12, 0.24, 0.1, 0.6, 1.7, VIOLET],
    [-0.2, 0.26, 0.1, 0.56, 1.7, PINK],
    [0.1, -0.22, 0.11, 0.86, 1.36, PINK],
    [-0.24, -0.22, 0.1, 0.74, 1.53, CYAN],
    [0.42, -0.16, 0.09, 0.56, 1.7, CYAN],
    [0.46, 0.24, 0.07, 0.4, 1.7, CYAN],
    [-0.46, 0.27, 0.07, 0.42, 1.7, CYAN],
  ]
  const cart = [
    box(LONG + 0.1, 0.09, 0.12, { ...BEAM, at: [0, 0.4, 0.2] }),
    box(LONG + 0.1, 0.09, 0.12, { ...BEAM, at: [0, 0.4, -0.2] }),
    box(LONG, 0.05, WIDE, { ...BEAM, at: [0, LOW, 0] }),
    ...walls,
    ...lip,
    ...corners,
    ...[-0.24, 0.24].flatMap((x) => [...strap(x, 1), ...strap(x, -1)]),
    // Les essieux et leurs roues, posées sur les rails.
    ...[-0.32, 0.32].flatMap((x) => [
      drum(0.028, 0.028, 0.84, 10, {
        ...IRON,
        at: [x, 0.36, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...wheel(x, 0.36, 0.38, 0.145),
      ...wheel(x, 0.36, -0.38, 0.145),
    ]),
    // L'attelage : un crochet et son anneau.
    box(0.16, 0.06, 0.08, { ...IRON, at: [LONG / 2 + 0.1, 0.4, 0] }),
    paint(new TorusGeometry(0.06, 0.018, 8, 18), {
      ...STEEL,
      at: [LONG / 2 + 0.2, 0.35, 0],
    }),
    // Le minerai, et les cristaux plantés dedans.
    ...ring(9, 0.3, 0.5).map(([x, z], i) =>
      crag(0.15 + hash(i, 4) * 0.05, i + 2, {
        ...NIGHT,
        at: [x * 1.35, HIGH - 0.03 + hash(i, 6) * 0.05, z * 0.95],
      }),
    ),
    crag(0.34, 7, { ...NIGHT, at: [0, HIGH - 0.04, 0], size: [1.4, 0.6, 1] }),
    ...points(load, 0.28, HIGH - 0.02),
    ...lantern([-(topL / 2) - 0.1, 1.02, 0.24], 0.1),
    limb(
      [
        [-topL / 2, 1.02, 0.24],
        [-(topL / 2) - 0.06, 1.07, 0.24],
        [-(topL / 2) - 0.1, 1.02, 0.24],
      ],
      0.016,
      0.012,
      IRON,
    ),
  ]
  // Une pioche posée contre la caisse.
  const pick = [
    limb(
      [
        [0, 0, 0],
        [0.01, 0.42, 0],
        [0, 0.84, 0],
      ],
      0.026,
      0.032,
      { color: '#8a5c38', top: '#dcae78' },
    ),
    limb(
      [
        [0, 0.8, 0],
        [0.17, 0.78, 0],
        [0.33, 0.68, 0],
      ],
      0.045,
      0.01,
      STEEL,
    ),
    limb(
      [
        [0, 0.8, 0],
        [-0.17, 0.78, 0],
        [-0.33, 0.68, 0],
      ],
      0.045,
      0.01,
      STEEL,
    ),
    box(0.1, 0.1, 0.09, { ...IRON, at: [0, 0.8, 0] }),
  ].map((g) => g.rotateX(-0.36).rotateY(0.1).translate(0.12, 0.14, 0.78))
  return facing(
    model(2, [
      ...[
        // La voie : traverses, rails, éclisses.
        ...[-0.6, -0.3, 0, 0.3, 0.6].map((x, i) =>
          plank(0.14, 0.07, 1, i + 4, {
            ...BEAM,
            at: [x, 0.13, 0],
            turn: [0, (hash(i, 3) - 0.5) * 0.12, 0],
          }),
        ),
        ...[-0.38, 0.38].flatMap((z) => [
          box(1.5, 0.025, 0.1, { ...IRON, at: [0, 0.175, z] }),
          box(1.5, 0.045, 0.05, { ...STEEL, at: [0, 0.205, z] }),
        ]),
        ...cart,
      ].map((g) => g.rotateY(0.42)),
      ...pick,
      // Ce qui est tombé en route.
      ...points(
        [
          [0.66, 0.44, 0.07, 0.3, 0.9, PINK],
          [-0.5, 0.66, 0.06, 0.26, 0.9, CYAN],
          [-0.62, 0.56, 0.05, 0.2, 0.9, VIOLET],
        ],
        0.3,
        0.12,
      ),
      ...rubble(NIGHT, 8, 0.78),
    ]),
  )
}

type Shroom = {
  at: At
  /** Hauteur du pied, rayon du chapeau, penchant. */
  h: number
  r: number
  lean: At
  seed: number
  cap: string
  crown: string
}

/** Un champignon géant : pied fibreux, collerette, lamelles, chapeau charnu. */
const giant = ({ at: [x, y, z], h, r, lean, seed, cap, crown }: Shroom) => {
  const [dx, , dz] = lean
  const top: At = [x + dx, y + h, z + dz]
  const flesh = { color: '#8d7cc4', top: '#f3ebff' }
  const wave = (a: number) =>
    Math.sin(a * 5 + seed) * 0.03 + Math.sin(a * 3 - seed) * 0.035
  /** Le chapeau, en coupe : l'ourlet rentre, puis le dôme se referme. */
  const dome = (t: number) =>
    t < 0.12
      ? 0.92 + Math.sin((t / 0.12) * (Math.PI / 2)) * 0.08
      : Math.cos(((t - 0.12) / 0.88) * (Math.PI / 2)) ** 0.74
  const tall = r * 0.86
  // Les petits se contentent d'un maillage plus lâche.
  const mesh = (n: number) => Math.round(n * Math.min(1, 0.45 + r * 0.85))
  const spots = Array.from({ length: 22 }, (_, i) => {
    const a = i * 2.39996 + seed
    const t = 0.2 + (i / 22) * 0.66
    // À demi noyées : elles affleurent sans hérisser le chapeau.
    const far = dome(t) * r * 0.95 * (1 + wave(a) * (1 - t))
    return blob(
      r * (0.055 + hash(i, seed) * 0.07),
      i,
      0.05,
      {
        color: '#bff4ff',
        top: '#ffffff',
        glow: 0.3,
        at: [
          top[0] + Math.sin(a) * far,
          top[1] + tall * (t - 0.035),
          top[2] + Math.cos(a) * far,
        ],
        size: [1, 0.85, 1],
      },
      2,
    )
  })
  return [
    bole(
      [
        [x, y, z],
        [x + dx * 0.2, y + h * 0.35, z + dz * 0.2],
        [x + dx * 0.75, y + h * 0.75, z + dz * 0.75],
        [top[0], top[1] + r * 0.12, top[2]],
      ],
      {
        sides: mesh(40),
        rings: mesh(26),
        radius: (t, a) =>
          r *
          (0.25 + (1 - t) ** 3 * 0.2 + t ** 6 * 0.1) *
          (1 +
            Math.sin(a * 13 + t * 3) * 0.035 +
            Math.sin(a * 3 + seed) * 0.06),
        shade: (t, a) => 0.94 + Math.sin(a * 13 + t * 3) * 0.13,
      },
      flesh,
    ),
    // La collerette, en jupe froissée sous le chapeau.
    bole(
      [
        [x + dx * 0.62, y + h * 0.6, z + dz * 0.62],
        [x + dx * 0.7, y + h * 0.68, z + dz * 0.7],
        [x + dx * 0.78, y + h * 0.76, z + dz * 0.78],
      ],
      {
        sides: mesh(48),
        rings: 8,
        radius: (t, a) =>
          r * (0.52 - t * 0.24) * (1 + Math.sin(a * 9 + seed) * 0.09 * (1 - t)),
        shade: (_, a) => 0.95 + Math.sin(a * 9 + seed) * 0.16,
      },
      { color: '#b7a5e6', top: '#fbf6ff' },
    ),
    // Les lamelles : un cône retourné, plissé, qui éclaire le pied.
    bole(
      [
        [top[0], top[1] - r * 0.1, top[2]],
        [top[0], top[1] - r * 0.02, top[2]],
        [top[0], top[1] + r * 0.05, top[2]],
      ],
      {
        sides: mesh(120),
        rings: 5,
        radius: (t) => r * (0.3 + t * 0.62),
        shade: (_, a) => (Math.sin(a * 30) > 0 ? 1.1 : 0.62),
      },
      { color: '#5fd9ef', top: '#c8f8ff', glow: 0.6 },
    ),
    bole(
      [
        [top[0], top[1], top[2]],
        [top[0], top[1] + tall * 0.5, top[2]],
        [top[0], top[1] + tall, top[2]],
      ],
      {
        sides: mesh(60),
        rings: mesh(34),
        radius: (t, a) =>
          r * Math.max(0.004, dome(t)) * (1 + wave(a) * (1 - t)),
        shade: (t, a) =>
          0.92 +
          Math.sin(a * 17 + Math.sin(t * 6) * 2) * 0.13 * (1 - t) +
          (t < 0.1 ? 0.35 : 0),
      },
      { color: cap, top: crown, glow: 0.14 },
    ),
    ...spots,
  ]
}

/** Un bouquet de champignons géants, poussé sur une souche de cristal. */
export const giantMushrooms = () => {
  const teal = { cap: '#0b5c98', crown: '#58e2f0' }
  const pink = { cap: '#8a2390', crown: '#ff93dd' }
  const young = (x: number, z: number, h: number, seed: number) =>
    giant({
      at: [x, 0.12, z],
      h,
      r: h * 0.5,
      lean: [x * 0.12, 0, z * 0.12],
      seed,
      ...(seed % 2 ? teal : pink),
    })
  return model(2.3, [
    crag(0.6, 5, {
      ...NIGHT,
      cracks: 5,
      at: [0, 0.12, 0],
      size: [1.1, 0.4, 1.1],
    }),
    ...giant({
      at: [-0.14, 0.16, -0.14],
      h: 1.42,
      r: 0.66,
      lean: [0.05, 0, -0.03],
      seed: 1,
      ...teal,
    }),
    ...giant({
      at: [0.34, 0.14, 0.26],
      h: 0.76,
      r: 0.42,
      lean: [0.13, 0, 0.1],
      seed: 4,
      ...pink,
    }),
    ...young(-0.5, 0.4, 0.42, 3),
    ...young(-0.2, 0.6, 0.27, 6),
    ...young(0.66, -0.3, 0.34, 5),
    ...rubble(NIGHT, 9, 0.78),
  ])
}
