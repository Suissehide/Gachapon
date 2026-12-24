// Les pièces murales de la Tour de Braise : huit machines à feu, quatre par
// côté, et trois façons d'armer le mur. Modelées à plat, z vers le vide.
import type { BufferGeometry } from 'three'

import {
  blob,
  box,
  cone,
  drum,
  isFine,
  limb,
  rock,
} from '../../battle/grid/scenery/modeling.ts'
import { hash } from '../../battle/grid/scenery/noise.ts'
import {
  BRASS,
  COAL,
  chain,
  firebox,
  hoop,
  IRON,
  MOLTEN,
  TIMBER,
} from '../../battle/grid/scenery/props/forge.ts'
import { arch, ring } from '../../battle/grid/scenery/props/shared.ts'
import { RADIUS } from '../climbLayout.ts'
import { mount, SPAN } from './kit.ts'

export const VOUSSOIR = {
  color: '#6b3a30',
  top: '#c98a6a',
  skin: 'stone' as const,
}
export const STEEL = {
  color: '#4a5060',
  top: '#98a2b4',
  skin: 'metal' as const,
}
const ENAMEL = { color: '#a8322a', top: '#f0705a' }
const FACING: readonly [number, number, number] = [Math.PI / 2, 0, 0]

const rivet = (x: number, y: number, z: number, r = 0.032) =>
  blob(r, 1, 0, { ...BRASS, at: [x, y, z] }, 1)

/** Un manomètre : son cadran, ses graduations, l'aiguille dans le rouge. */
export const gauge = (
  at: readonly [number, number, number],
  r: number,
  lean = 0.65,
) =>
  [
    drum(r, r, 0.08, 24, { color: '#fff4dc', turn: FACING }),
    hoop(r, r * 0.17, [0, 0, 0.03], BRASS),
    ...[-2, -1, 0, 1, 2].map((i) =>
      box(r * 0.07, r * 0.2, 0.012, {
        color: i > 0 ? '#c8362a' : '#3a3038',
        at: [
          Math.sin(i * 0.75) * r * 0.66,
          Math.cos(i * 0.75) * r * 0.66,
          0.045,
        ],
        turn: [0, 0, -i * 0.75],
      }),
    ),
    box(r * 0.09, r * 0.62, 0.014, {
      color: '#c8362a',
      at: [Math.sin(lean) * r * 0.26, Math.cos(lean) * r * 0.26, 0.052],
      turn: [0, 0, -lean],
    }),
    blob(r * 0.13, 1, 0, { ...IRON, at: [0, 0, 0.05] }, 1),
  ].map((g) => g.translate(...at))

/** Un volant de vanne, face au vide. */
const valve = (x: number, y: number, z: number, r: number) => [
  hoop(r, r * 0.17, [x, y, z], ENAMEL),
  ...[0, Math.PI / 2].map((a) =>
    box(r * 2, r * 0.2, r * 0.2, { ...ENAMEL, at: [x, y, z], turn: [0, 0, a] }),
  ),
  drum(r * 0.2, r * 0.2, 0.2, 10, {
    ...IRON,
    at: [x, y, z - 0.08],
    turn: FACING,
  }),
]

/** Le ventilateur de la soufflerie : ses pales devant la fournaise. */
export const ventilator = (): BufferGeometry[] => [
  drum(0.74, 0.74, 0.1, 8, {
    ...IRON,
    flat: true,
    turn: [Math.PI / 2, Math.PI / 8, 0],
    at: [0, 0.78, 0],
  }),
  drum(0.58, 0.58, 0.06, 32, {
    ...MOLTEN,
    color: '#ff6a1c',
    turn: FACING,
    at: [0, 0.78, 0.05],
  }),
  hoop(0.6, 0.07, [0, 0.78, 0.09], BRASS),
  ...[0, 1, 2, 3, 4].map((i) =>
    box(0.27, 0.5, 0.035, { ...STEEL, turn: [0, 0.5, 0], at: [0, 0.3, 0.13] })
      .rotateZ((i / 5) * Math.PI * 2)
      .translate(0, 0.78, 0),
  ),
  drum(0.15, 0.17, 0.16, 20, { ...BRASS, turn: FACING, at: [0, 0.78, 0.17] }),
  blob(0.08, 1, 0, { ...IRON, at: [0, 0.78, 0.26] }, 3),
  ...ring(8, 0.68, Math.PI / 8).map(([x, y]) => rivet(x, 0.78 + y, 0.06)),
]

/** L'orgue à vapeur : sept tuyaux de laiton, leurs bouches rougies. */
export const steamOrgan = (): BufferGeometry[] => [
  box(1.3, 0.2, 0.36, { ...IRON, at: [0, 0.1, 0.12] }),
  box(1.2, 0.09, 0.3, { ...BRASS, at: [0, 0.24, 0.12] }),
  ...[-3, -2, -1, 0, 1, 2, 3].flatMap((i) => {
    const long = 1.22 - Math.abs(i) * 0.14
    const x = i * 0.165
    return [
      drum(0.072, 0.072, long, 16, {
        ...BRASS,
        at: [x, 0.28 + long / 2, 0.14],
      }),
      drum(0.092, 0.075, 0.07, 16, {
        ...(i % 2 ? IRON : BRASS),
        at: [x, 0.3 + long, 0.14],
      }),
      drum(0.064, 0.064, 0.02, 14, {
        color: '#17131a',
        at: [x, 0.34 + long, 0.14],
      }),
      box(0.08, 0.055, 0.05, { ...MOLTEN, at: [x, 0.42, 0.2] }),
      cone(0.055, 0.1, 10, { ...IRON, at: [x, 0.5, 0.19] }),
    ]
  }),
  box(1.16, 0.07, 0.08, { ...IRON, at: [0, 0.78, 0.2] }),
  ...[-0.5, -0.17, 0.17, 0.5].map((x) => rivet(x, 0.78, 0.25)),
  ...valve(0, 0.1, 0.34, 0.12),
  ...[-0.45, 0.45].map((x) => rivet(x, 0.1, 0.31, 0.045)),
]

/** Deux meurtrières ardentes sous un écu frappé d'un marteau. */
export const twinWindow = (): BufferGeometry[] => [
  ...[-0.36, 0.36].flatMap((x) => [
    ...firebox(0.4, 0.98).map((g) => g.translate(x, 0, 0)),
    ...[0.18, 0.44, 0.7].flatMap((y, i) =>
      [-0.29, 0.29].map((d) =>
        box(0.13, 0.2, 0.19, {
          ...VOUSSOIR,
          color: i % 2 ? VOUSSOIR.color : '#7d4a3c',
          at: [x + d, y, 0.04],
        }),
      ),
    ),
  ]),
  box(1.46, 0.13, 0.36, { ...VOUSSOIR, at: [0, -0.06, 0.08] }),
  // L'écu, le marteau et la flamme.
  drum(0.27, 0.27, 0.1, 6, {
    ...IRON,
    flat: true,
    turn: FACING,
    at: [0, 1.32, 0.1],
  }),
  hoop(0.27, 0.03, [0, 1.32, 0.14], BRASS),
  box(0.045, 0.32, 0.04, { ...TIMBER, at: [0, 1.28, 0.18], turn: [0, 0, 0.5] }),
  box(0.2, 0.11, 0.08, {
    ...BRASS,
    at: [-0.075, 1.42, 0.19],
    turn: [0, 0, 0.5],
  }),
  ...[-0.7, 0.7].flatMap((x) => [
    limb(
      [
        [x, 0.62, 0.04],
        [x, 0.68, 0.22],
        [x, 0.84, 0.26],
      ],
      0.03,
      0.025,
      IRON,
    ),
    drum(0.1, 0.05, 0.12, 12, { ...IRON, at: [x, 0.9, 0.26] }),
    blob(
      0.075,
      2,
      0.1,
      { ...MOLTEN, glow: 0.9, at: [x, 0.99, 0.26], size: [1, 1.4, 1] },
      3,
    ),
  ]),
]

/** Le tableau du contremaître : trois cadrans, une vanne, des manettes. */
export const controlBoard = (): BufferGeometry[] => [
  box(1.24, 1.16, 0.09, { ...IRON, at: [0, 0.8, 0.03] }),
  ...[-1, 1].flatMap((s) => [
    box(0.07, 1.24, 0.13, { ...BRASS, at: [s * 0.62, 0.8, 0.04] }),
    box(1.3, 0.07, 0.13, { ...BRASS, at: [0, 0.8 + s * 0.6, 0.04] }),
  ]),
  ...gauge([-0.31, 1.08, 0.11], 0.21, 0.9),
  ...gauge([0.2, 1.16, 0.11], 0.13, -0.8),
  ...gauge([0.45, 0.96, 0.11], 0.12, 0.1),
  ...valve(-0.3, 0.52, 0.22, 0.17),
  ...[0.08, 0.27, 0.46].flatMap((x, i) => [
    box(0.08, 0.32, 0.05, { color: '#17181f', at: [x, 0.52, 0.09] }),
    limb(
      [
        [x, 0.52, 0.09],
        [x, 0.56 + i * 0.05, 0.2],
        [x, 0.6 + i * 0.08, 0.29],
      ],
      0.022,
      0.022,
      STEEL,
    ),
    blob(0.05, 1, 0, { ...ENAMEL, at: [x, 0.62 + i * 0.08, 0.31] }, 3),
  ]),
  // Trois voyants, dont un allumé.
  ...[0.1, 0.27, 0.44].map((x, i) =>
    blob(
      0.045,
      1,
      0,
      {
        ...(i === 1 ? { ...MOLTEN, glow: 1 } : { color: '#5a4a44' }),
        at: [x, 0.79, 0.09],
      },
      3,
    ),
  ),
  // Les conduites qui en partent.
  ...[-0.42, 0, 0.42].map((x, i) =>
    limb(
      [
        [x, 0.22, 0.06],
        [x, 0.05 - i * 0.05, 0.16],
        [x + 0.12, -0.16, 0.04],
      ],
      0.045,
      0.045,
      i % 2 ? STEEL : BRASS,
    ),
  ),
]

/** La trémie à charbon : elle déborde sur son petit wagonnet. */
export const coalChute = (): BufferGeometry[] => [
  arch(0.86, 0.86, 0.16, VOUSSOIR).translate(0, 0.78, 0),
  arch(0.62, 0.68, 0.18, { color: '#191319' }).translate(0, 0.82, 0.02),
  ...[-1, 1].map((s) =>
    box(0.06, 0.3, 0.72, {
      ...IRON,
      at: [s * 0.31, 0.72, 0.26],
      turn: [0.62, 0, 0],
    }),
  ),
  box(0.6, 0.05, 0.74, { ...IRON, at: [0, 0.62, 0.26], turn: [0.62, 0, 0] }),
  ...Array.from({ length: isFine() ? 13 : 6 }, (_, i) =>
    rock(0.1 + hash(i, 4) * 0.05, i + 2, {
      ...(i % 5 === 2 ? MOLTEN : COAL),
      at: [
        (hash(i, 1) - 0.5) * 0.44,
        0.98 - (i / 13) * 0.5,
        0.08 + (i / 13) * 0.46,
      ],
    }),
  ),
  // Le wagonnet sur sa console.
  box(1.08, 0.07, 0.56, { ...TIMBER, at: [0, -0.04, 0.3] }),
  ...[-0.42, 0.42].map((x) =>
    limb(
      [
        [x, -0.06, 0.5],
        [x, -0.24, 0.3],
        [x, -0.46, 0],
      ],
      0.05,
      0.05,
      IRON,
    ),
  ),
  drum(0.48, 0.34, 0.32, 4, {
    ...STEEL,
    flat: true,
    at: [0, 0.23, 0.42],
    turn: [0, Math.PI / 4, 0],
    size: [1.2, 1, 0.75],
  }),
  ...[-0.24, 0.24].map((x) =>
    drum(0.09, 0.09, 0.06, 16, { ...BRASS, at: [x, 0.05, 0.62], turn: FACING }),
  ),
  ...[-0.24, -0.06, 0.12, 0.27].map((x, i) =>
    rock(0.115, i + 20, {
      ...(i === 1 ? MOLTEN : COAL),
      at: [x, 0.41, 0.42 + (i % 2) * 0.06],
    }),
  ),
  ...chain([0.5, 1.5, 0.12], 0.8, 1.1),
]

/** Le mur nu, plaqué de fer, ou épaulé de contreforts ardents. */
export const armour = (k: number): BufferGeometry[] => {
  switch (k % 3) {
    case 1:
      // Une ceinture de tôle rivetée, du palier au plafond.
      return [
        drum(RADIUS + 0.05, RADIUS + 0.05, 1.18, 48, {
          ...STEEL,
          at: [0, 2.62, 0],
        }),
        ...[2.04, 3.2].flatMap((y) => [
          drum(RADIUS + 0.09, RADIUS + 0.09, 0.08, 48, {
            ...BRASS,
            at: [0, y, 0],
          }),
          ...ring(isFine() ? 44 : 16, RADIUS + 0.07).flatMap(([x, z]) =>
            z < -0.6 ? [] : [rivet(x, y + (y > 3 ? -0.12 : 0.12), z, 0.034)],
          ),
        ]),
        ...ring(12, RADIUS + 0.06, 0.12).flatMap(([x, z, a]) =>
          z < -0.6
            ? []
            : [
                box(0.05, 1.1, 0.09, {
                  ...IRON,
                  at: [x, 2.62, z],
                  turn: [0, Math.PI / 2 - a, 0],
                }),
              ],
        ),
      ]
    case 2:
      // Des contreforts de pierre, une fente de feu entre chacun.
      return [-0.98, 0.02, 0.98].flatMap((a, i) =>
        mount(
          [
            box(0.34, SPAN - 0.1, 0.22, {
              ...VOUSSOIR,
              at: [0, SPAN / 2, 0.04],
            }),
            ...[0.5, 1.4, 2.3, 3.1].map((y) =>
              box(0.42, 0.14, 0.3, { ...IRON, at: [0, y, 0.05] }),
            ),
            ...(i === 1
              ? []
              : [0.95, 1.85, 2.7].map((y) =>
                  box(0.1, 0.46, 0.06, { ...MOLTEN, at: [0, y, 0.15] }),
                )),
          ],
          a,
          0,
        ),
      )
    default:
      return []
  }
}
