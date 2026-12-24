// Prisme : le port du phare. Une côte d'ardoise battue par la mer, des
// bateaux de pêche, et la grande lentille qui défait la lumière en couleurs.
import { type BufferGeometry, Color, ConeGeometry, TorusGeometry } from 'three'

import { bole, crag, plank } from '../carving.ts'
import type { Actor } from '../life.ts'
import {
  blob,
  box,
  cone,
  drum,
  fuse,
  isFine,
  limb,
  type Paint,
  paint,
  rock,
  shard,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import type { At } from './blockers/parts.ts'
import { cutter, felucca, rowboat, trawler } from './boats.ts'
import {
  arch,
  blades,
  gable,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  ring,
  TAU,
} from './shared.ts'

export const SLATE = {
  color: '#46596b',
  top: '#9db4bd',
  skin: 'stone' as const,
}
export const WHITEWASH = {
  color: '#c9d6da',
  top: '#ffffff',
  skin: 'stone' as const,
}
export const CORAL = { color: '#c2402f', top: '#ff7d5a' }
export const DRIFTWOOD = {
  color: '#7a6250',
  top: '#d0b592',
  skin: 'wood' as const,
}
export const BRASS = {
  color: '#a87426',
  top: '#ffd97a',
  skin: 'metal' as const,
}
export const ROPE = { color: '#a98a56', top: '#ecd6a0' }
/** Le spectre, du rouge au violet. */
export const SPECTRUM = [
  '#ff5a5a',
  '#ff9f3d',
  '#ffe14a',
  '#58d98a',
  '#46c3f5',
  '#8a78f2',
] as const

export const torus = (r: number, w: number, p: Paint) =>
  paint(new TorusGeometry(r, w, 8, isFine() ? 32 : 12), p)

/** Une corde lovée : des tours empilés, de plus en plus étroits. */
export const coil = ([x, y, z]: At, r: number): BufferGeometry[] =>
  [0, 1, 2, 3].map((i) =>
    torus(r - (i % 2) * 0.03, 0.036, {
      ...ROPE,
      at: [x, y + 0.03 + i * 0.055, z],
      turn: [Math.PI / 2, 0, i],
    }),
  )

const RED = { color: '#d8452f', top: '#ff8a64' }
const SAFFRON = { color: '#e87a34', top: '#ffb464' }

/** Une bouée de pêche, son fanion. */
const buoy = (p: Paint): PropModel =>
  model(0.8, [
    blob(0.2, 1, 0, { ...p, at: [0, 0.04, 0], size: [1, 0.85, 1] }, 3),
    drum(0.205, 0.205, 0.07, 18, { ...WHITEWASH, at: [0, 0.06, 0] }),
    drum(0.016, 0.022, 0.55, 8, { ...DRIFTWOOD, at: [0, 0.42, 0] }),
    paint(new ConeGeometry(0.08, 0.2, 3), {
      ...p,
      at: [0.1, 0.6, 0],
      turn: [0, 0, -Math.PI / 2],
      size: [1, 1, 0.3],
    }),
  ])

/** Une maison de pêcheur sur pilotis, au bois peint. */
const cabin = (wall: Paint, roof: Paint): PropModel => ({
  ...model(2.2, [
    ...[-0.42, 0.42].flatMap((x) =>
      [-0.32, 0.32].map((z) =>
        drum(0.05, 0.06, 0.75, 10, { ...DRIFTWOOD, at: [x, 0.2, z] }),
      ),
    ),
    plank(1.25, 0.08, 1.05, 2, { ...DRIFTWOOD, at: [0, 0.55, 0.06] }),
    ...Array.from({ length: 6 }, (_, i) =>
      plank(1, 0.13, 0.76, i, {
        ...wall,
        color: i % 2 ? wall.color : (wall.top ?? wall.color),
        at: [0, 0.66 + i * 0.125, 0],
      }),
    ),
    ...[-0.38, 0.38].map((z) =>
      gable(1, 0.42, 0.8, { ...wall, at: [0, 1.36, z * 0] }),
    ),
    ...[-1, 1].flatMap((s) =>
      Array.from({ length: 4 }, (_, i) =>
        plank(1.24, 0.05, 0.17, i + 4, {
          ...roof,
          at: [0, 1.42 + i * 0.105, s * (0.46 - i * 0.125)],
          turn: [s * 0.7, 0, 0],
        }),
      ),
    ),
    // La porte et la fenêtre allumée, côté caméra.
    box(0.26, 0.52, 0.05, { ...DRIFTWOOD, at: [-0.2, 0.86, 0.39] }),
    box(0.3, 0.28, 0.05, { ...WHITEWASH, at: [0.24, 1, 0.38] }),
    box(0.22, 0.2, 0.06, {
      color: '#ffb84a',
      top: '#fff0b8',
      glow: 0.6,
      at: [0.24, 1, 0.39],
    }),
    torus(0.12, 0.04, { ...CORAL, at: [0.52, 0.8, 0.12], turn: [0, 1.57, 0] }),
  ]),
  faces: true,
})

/** Un mât de signaux, ses pavillons aux couleurs du prisme. */
const signalMast = (): PropModel =>
  model(
    2.7,
    [
      rock(0.3, 4, { ...SLATE, at: [0, 0.02, 0] }),
      drum(0.035, 0.06, 2.6, 12, { ...WHITEWASH, at: [0, 1.3, 0] }),
      drum(0.028, 0.028, 0.95, 8, {
        ...WHITEWASH,
        at: [0, 2.15, 0],
        turn: [0, 0, Math.PI / 2],
      }),
      blob(0.07, 1, 0, { ...BRASS, at: [0, 2.64, 0] }, 2),
      ...[-1, 1].flatMap((s) => [
        limb(
          [
            [s * 0.44, 2.13, 0],
            [s * 0.36, 1.2, 0],
            [s * 0.1, 0.35, 0],
          ],
          0.009,
          0.009,
          ROPE,
        ),
        ...[0, 1, 2].map((i) =>
          box(0.27, 0.19, 0.022, {
            color: SPECTRUM[(i * 2 + (s > 0 ? 1 : 0)) % 6],
            at: [s * (0.42 - i * 0.05) + 0.14, 1.96 - i * 0.27, 0],
            turn: [0, 0.35, 0.07],
          }),
        ),
      ]),
    ],
    true,
  )

/** Des pieux d'amarrage, liés par une corde. */
const pilings = (): PropModel =>
  model(1.4, [
    ...(
      [
        [0, 0, 1.3],
        [0.3, 0.12, 0.95],
        [-0.08, 0.32, 0.75],
      ] as const
    ).flatMap(([x, z, h], i) => [
      drum(0.12, 0.14, h, 14, { ...DRIFTWOOD, at: [x, h / 2 - 0.1, z] }),
      drum(0.13, 0.13, 0.05, 14, { ...WHITEWASH, at: [x, h - 0.12, z] }),
      ...(i ? [] : coil([x, 0.62, z], 0.16)),
    ]),
    ...blades(6, 0.2, 0.3, 0.03, { color: '#3f7a5a', top: '#8cc78a' }),
  ])

const crate = (at: At, k: number, turn: number, tint: Paint) =>
  [
    box(0.4, 0.34, 0.34, { ...tint, at: [0, 0.17, 0] }),
    ...[-1, 1].flatMap((s) => [
      box(0.44, 0.06, 0.38, { ...DRIFTWOOD, at: [0, 0.17 + s * 0.14, 0] }),
      box(0.05, 0.34, 0.38, { ...DRIFTWOOD, at: [s * 0.19, 0.17, 0] }),
    ]),
  ].map((g) =>
    g
      .scale(k, k, k)
      .rotateY(turn)
      .translate(...at),
  )

/** Un casier à homards : des arceaux, un filet. */
const lobsterPot = (): PropModel =>
  model(0.5, [
    plank(0.62, 0.05, 0.38, 3, { ...DRIFTWOOD, at: [0, 0.03, 0] }),
    ...[-0.27, -0.09, 0.09, 0.27].map((x) =>
      paint(new TorusGeometry(0.18, 0.022, 6, 14, Math.PI), {
        ...DRIFTWOOD,
        at: [x, 0.05, 0],
        turn: [0, Math.PI / 2, 0],
      }),
    ),
    ...[0.35, 0.8, 1.57, 2.34, 2.79].map((a) =>
      limb(
        [-0.3, 0, 0.3].map(
          (x) => [x, 0.05 + Math.sin(a) * 0.18, Math.cos(a) * 0.18] as const,
        ),
        0.012,
        0.012,
        ROPE,
      ),
    ),
    ...coil([0.52, 0, 0.12], 0.14),
  ])

/** La lentille du phare : des anneaux de verre taillé autour d'un feu. */
export const lens = (r: number, h: number): BufferGeometry[] => [
  blob(
    r * 0.42,
    1,
    0,
    { color: '#ffd35a', top: '#ffffff', glow: 1, at: [0, h / 2, 0] },
    3,
  ),
  ...Array.from({ length: 7 }, (_, i) => {
    const u = (i / 6) * 2 - 1
    const wide = r * Math.sqrt(1 - u * u * 0.6)
    return drum(wide * 0.94, wide, h / 8.5, 12, {
      color: SPECTRUM[Math.min(5, i)],
      top: '#ffffff',
      glow: 0.45,
      flat: true,
      at: [0, h / 2 + u * h * 0.44, 0],
    })
  }),
]

/** Un faisceau couché vers `yaw`, qui s'éteint en s'éloignant. */
const ray = (wide: number, long: number, tint: string, yaw: number) =>
  // Additif : le noir du bout lointain ne se voit pas.
  paint(new ConeGeometry(wide, long, 16, 6, true), { color: '#000', top: tint })
    .translate(0, -long / 2, 0)
    .rotateX(-Math.PI / 2)
    .rotateY(yaw)

/**
 * Le feu du phare : un rayon blanc d'un côté ; de l'autre, le même, défait en
 * six couleurs par la lentille.
 */
export const beams = (id: string, y: number, long: number): Actor => ({
  id,
  count: 1,
  beam: true,
  parts: [
    {
      geometry: fuse([
        ray(long * 0.1, long, '#8a8266', 0),
        ...SPECTRUM.map((tint, i) =>
          ray(
            long * 0.045,
            long,
            `#${new Color(tint).multiplyScalar(0.62).getHexString()}`,
            Math.PI + (i - 2.5) * 0.085,
          ),
        ),
      ]),
    },
  ],
  pose: (_, t, out) => {
    out.x = out.z = 0
    out.y = y
    out.yaw = t * 0.35
  },
})

const TOWER = 3.5
const shaft = (y: number) => 0.92 - (y / TOWER) * 0.34

const lighthouse = (): PropModel =>
  model(
    5.6,
    [
      ...ring(11, 1.42, 0.3).map(([x, z], i) =>
        crag(0.24 + hash(i, 4) * 0.16, i + 3, {
          ...SLATE,
          detail: 7,
          at: [x, -0.02, z],
        }),
      ),
      drum(1.3, 1.45, 0.3, 28, { ...SLATE, at: [0, 0.22, 0] }),
      bole(
        [
          [0, 0.3, 0],
          [0, 1.9, 0],
          [0, TOWER, 0],
        ],
        {
          sides: isFine() ? 48 : 16,
          rings: isFine() ? 40 : 8,
          radius: (t) => shaft(0.3 + t * (TOWER - 0.3)),
          shade: (t) => 0.9 + (Math.floor(t * 34) % 2) * 0.05,
        },
        { color: '#f1f1ea', top: '#ffffff', glow: 0.2 },
      ),
      // Les bandes de couleur, à peine plus larges que le fût.
      ...[0.9, 1.95, 3].map((y) =>
        drum(shaft(y + 0.24) + 0.012, shaft(y - 0.24) + 0.012, 0.48, 36, {
          ...CORAL,
          at: [0, y, 0],
        }),
      ),
      ...[1.42, 2.46].flatMap((y, i) => [
        arch(0.26, 0.42, 0.12, { ...BRASS })
          .translate(0, y - 0.18, shaft(y) - 0.03)
          .rotateY(i ? 0.5 : -0.35),
        arch(0.17, 0.32, 0.14, {
          color: '#ffb84a',
          top: '#fff0b8',
          glow: 0.6,
        })
          .translate(0, y - 0.15, shaft(y) - 0.02)
          .rotateY(i ? 0.5 : -0.35),
      ]),
      arch(0.5, 0.82, 0.16, { ...SLATE, at: [0, 0.36, 0.86] }),
      arch(0.36, 0.68, 0.18, { ...CORAL, at: [0, 0.37, 0.88] }),
      // La galerie, sa rambarde, la lanterne et son dôme.
      drum(0.98, 0.7, 0.18, 32, { ...SLATE, at: [0, TOWER + 0.06, 0] }),
      ...ring(14, 0.9).map(([x, z]) =>
        drum(0.018, 0.018, 0.34, 6, { ...BRASS, at: [x, TOWER + 0.3, z] }),
      ),
      torus(0.9, 0.024, {
        ...BRASS,
        at: [0, TOWER + 0.47, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...lens(0.42, 0.86).map((g) => g.translate(0, TOWER + 0.18, 0)),
      ...ring(8, 0.54).map(([x, z]) =>
        drum(0.022, 0.022, 0.95, 6, { ...BRASS, at: [x, TOWER + 0.62, z] }),
      ),
      cone(0.72, 0.5, 28, { ...CORAL, at: [0, TOWER + 1.34, 0] }),
      drum(0.68, 0.72, 0.08, 28, { ...BRASS, at: [0, TOWER + 1.1, 0] }),
      blob(0.1, 1, 0, { ...BRASS, at: [0, TOWER + 1.62, 0] }, 3),
      // La maison du gardien, au pied.
      ...[
        box(0.95, 0.62, 0.7, { ...WHITEWASH, at: [0, 0.31, 0] }),
        gable(1.06, 0.42, 0.84, { ...SLATE, at: [0, 0.6, 0] }),
        box(0.2, 0.36, 0.04, { ...CORAL, at: [-0.2, 0.2, 0.36] }),
        box(0.2, 0.18, 0.05, {
          color: '#ffb84a',
          top: '#fff0b8',
          glow: 0.6,
          at: [0.2, 0.34, 0.35],
        }),
      ].map((g) => g.rotateY(-0.4).translate(1.35, 0.32, 0.75)),
    ],
    false,
    [beams('lighthouse-beam', TOWER + 0.62, 6.5)],
  )

export const harbor = (): PropSet => ({
  tall: [
    cabin({ color: '#2f86a0', top: '#7fd0dc' }, SLATE),
    cabin(CORAL, WHITEWASH),
    cabin({ color: '#d99a2e', top: '#ffe08a' }, SLATE),
    signalMast(),
    pilings(),
    pilings(),
  ],
  low: [
    model(0.75, [
      ...crate([0, 0, 0], 1, 0.3, { color: '#c9884a', top: '#f2c27c' }),
      ...crate([0.42, 0, 0.2], 0.8, -0.4, { color: '#3f93a8', top: '#8fd9dc' }),
      ...crate([0.08, 0.34, 0.02], 0.75, 0.8, CORAL),
    ]),
    lobsterPot(),
    model(0.45, rowboat({ color: '#2f8fae', top: '#8fdce6' })),
    model(0.6, [
      rock(0.42, 7, { ...SLATE, at: [0, 0.12, 0], size: [1.1, 0.8, 1] }),
      rock(0.24, 3, { ...SLATE, at: [0.45, 0.03, 0.14] }),
      ...blades(9, 0.24, 0.42, 0.04, { color: '#2f7a5c', top: '#7fc28a' }),
    ]),
  ],
  cover: [
    pebbles('#5a6d7a', '#c3d3d4'),
    model(
      0.3,
      blades(7, 0.3, 0.13, 0.026, { color: '#6d9a6a', top: '#d6e6a0' }),
      true,
    ),
    model(0.12, [
      blob(
        0.07,
        1,
        0.05,
        {
          color: '#f0a58c',
          top: '#fff0e4',
          at: [0, 0.03, 0],
          size: [1, 0.6, 1],
        },
        2,
      ),
    ]),
  ],
  afloat: [
    model(2, cutter(RED, { color: '#f0b040', top: '#ffdc7a' })),
    model(1.7, trawler({ color: '#2f86b8', top: '#7fd0f0' })),
    model(2, felucca({ color: '#3f9a78', top: '#a4e4b8' }, SAFFRON)),
    model(2, cutter({ color: '#3a5f9a', top: '#86b4ea' }, RED)),
    model(0.45, rowboat({ color: '#e0a02c', top: '#ffe07a' })),
    buoy(CORAL),
    buoy({ color: '#e0a02c', top: '#ffe07a' }),
    buoy(CORAL),
  ],
  afloatTries: 120,
  landmark: lighthouse(),
})

/** Un éclat de verre du phare, planté droit : il garde sa couleur. */
export const splinter = (i: number, h: number, at: At) =>
  shard(h * 0.16, h, {
    color: SPECTRUM[i % 6],
    top: '#ffffff',
    glow: 0.35,
    at,
    turn: [hash(i, 5) * 0.5 - 0.25, i, hash(i, 6) * 0.5 - 0.25],
  })
export { TAU }
