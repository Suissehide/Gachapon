// Forêt des Murmures : un sous-bois très ancien. Des géants aux racines
// ouvertes, des fougères, et des lueurs que personne n'a posées là.
import type { BufferGeometry } from 'three'

import { barkAt, bole, plank } from '../carving.ts'
import {
  blade,
  blob,
  drum,
  foliage,
  isFine,
  limb,
  type Paint,
} from '../modeling.ts'
import { hash } from '../noise.ts'
import {
  type At,
  fern,
  lantern,
  moss,
  mushroom,
  tuft,
  vine,
} from './blockers/parts.ts'
import {
  arch,
  blades,
  boulder,
  bridge,
  cypress,
  leafyTree,
  lilies,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
} from './shared.ts'

const BARK = { color: '#3f3027', top: '#7d6147' }
const LEAF = { color: '#1f5a3f', top: '#6fb352' }
const FERN = { color: '#2f7041', top: '#a4d45e' }
const MOSS = '#6f9a45'
/** La lumière du sous-bois. */
const GLIM = { color: '#22a894', top: '#c6ffe6', glow: 0.6 }

/** Un fût d'arbre géant : l'écorce, et des contreforts qui s'ouvrent au pied. */
const trunk = (h: number, r: number, seed: number): BufferGeometry => {
  const bark = barkAt(11, seed, 1.5)
  return bole(
    [
      [0, -0.15, 0],
      [0.06, h * 0.4, 0.03],
      [-0.04, h * 0.75, 0],
      [0.02, h, 0],
    ],
    {
      sides: isFine() ? 44 : 9,
      rings: isFine() ? 18 : 5,
      radius: (t, a) =>
        r * (1 - t * 0.45) +
        r * 1.5 * (1 - t) ** 9 * (0.5 + 0.5 * Math.cos(a * 5 + seed)) +
        bark(t, a) * r * 0.13,
      shade: (t, a) => 0.62 + bark(t, a) * 0.5,
    },
    BARK,
  )
}

const giant = (seed: number, leaf: Paint): PropModel =>
  model(
    4.1,
    [
      trunk(2.9, 0.27, seed),
      ...ring(4, 1, seed).map(([x, z], i) =>
        limb(
          [
            [0, 1.7 + i * 0.22, 0],
            [x * 0.4, 2.05 + i * 0.2, z * 0.4],
            [x * 0.8, 2.6 + i * 0.12, z * 0.8],
          ],
          0.1,
          0.04,
          BARK,
        ),
      ),
      ...ring(5, 0.78, seed).map(([x, z], i) =>
        foliage(0.6 + (i % 2) * 0.12, seed + i, 0.1, {
          ...leaf,
          at: [x, 2.6 + (i % 3) * 0.24, z],
          size: [1.1, 0.78, 1.1],
        }),
      ),
      foliage(0.84, seed + 8, 0.1, {
        ...leaf,
        at: [0, 3.34, 0],
        size: [1.1, 0.8, 1.1],
      }),
      // Des mousses pendent sous les branches basses.
      ...ring(isFine() ? 9 : 4, 0.72, seed + 1).map(([x, z], i) =>
        blade(
          [x, 2.5, z],
          [x * 1.04, 1.75 + hash(i, seed) * 0.35, z * 1.04],
          0.13,
          { color: '#5f8a4a', top: '#a9c670' },
        ),
      ),
    ],
    true,
  )

/** Un tronc couché, creux, où tout repousse. */
const nurseLog = (): PropModel =>
  model(0.75, [
    ...[
      bole(
        [
          [0, -0.95, 0],
          [0.05, 0, 0],
          [0, 0.95, 0],
        ],
        {
          sides: isFine() ? 30 : 9,
          rings: isFine() ? 12 : 3,
          radius: (t, a) => 0.26 + barkAt(9, 4)(t, a) * 0.04,
          shade: (t, a) => 0.6 + barkAt(9, 4)(t, a) * 0.5,
        },
        BARK,
      ),
      drum(0.2, 0.2, 0.04, 16, { color: '#20160f', at: [0, 0.96, 0] }),
    ].map((g) => g.rotateX(Math.PI / 2).translate(0, 0.2, 0)),
    ...moss([0.02, 0.44, -0.3], 0.2, 3),
    ...moss([-0.04, 0.44, 0.35], 0.16, 5),
    ...mushroom([0.05, 0.42, 0.05], 0.09, GLIM),
    ...mushroom([-0.1, 0.4, 0.16], 0.06, GLIM),
    ...fern([0.34, 0, 0.4], 0.4, FERN),
  ])

const glimcaps = (): PropModel =>
  model(0.6, [
    ...mushroom([0, 0, 0], 0.17, GLIM),
    ...mushroom([0.24, 0, 0.1], 0.11, GLIM),
    ...mushroom([-0.17, 0, 0.17], 0.08, GLIM),
    ...tuft(0.05, 0.24, FERN, 0),
  ])

const ferns = (): PropModel =>
  model(
    0.5,
    [
      ...fern([0, 0, 0], 0.55, FERN),
      ...fern([0.34, 0, 0.22], 0.34, { color: '#3b7a3a', top: '#c0dc6c' }),
    ],
    true,
  )

const HOUSE = { color: '#ffb347', top: '#ffe9a6', glow: 0.7 }

/** L'arbre-maison : une porte entre les racines, un balcon, des lanternes. */
const treeHouse = (): PropModel => {
  const wood = { color: '#7a5233', top: '#bd8c56' }
  const r = 0.62
  const round = (a: number, y: number, out: number): At => [
    Math.sin(a) * out,
    y,
    Math.cos(a) * out,
  ]
  const porthole = (a: number, y: number, size: number) => {
    const [x, , z] = round(a, y, r * 0.98)
    return [
      drum(size * 1.3, size * 1.3, 0.12, 22, {
        ...wood,
        turn: [Math.PI / 2, 0, 0],
      }),
      drum(size, size, 0.15, 22, { ...HOUSE, turn: [Math.PI / 2, 0, 0] }),
      plank(size * 2, 0.03, 0.17, 2, wood),
      plank(0.03, size * 2, 0.17, 3, wood),
    ].map((g) => g.rotateY(a).translate(x, y, z))
  }
  const DECK = 2.05
  return model(
    5.2,
    [
      trunk(3.7, 0.62, 2),
      ...[
        arch(0.78, 1.1, 0.16, { ...wood, at: [0, -0.02, 0.86] }),
        arch(0.6, 0.94, 0.2, {
          color: '#8d3f2c',
          top: '#d0764a',
          at: [0, 0, 0.88],
        }),
        blob(0.035, 1, 0, { ...HOUSE, at: [0.18, 0.42, 1.0] }, 2),
        ...[-0.14, 0.14].map((x) =>
          plank(0.02, 0.7, 0.02, 4, {
            color: '#5a2a1e',
            at: [x, 0.4, 0.985],
          }),
        ),
        ...[0, 1, 2].map((i) =>
          drum(0.34 - i * 0.03, 0.38 - i * 0.03, 0.1, 14, {
            color: '#6f7568',
            top: '#b9bea6',
            cap: MOSS,
            at: [i * 0.13, -0.05 - i * 0.03, 1.2 + i * 0.42],
          }),
        ),
      ],
      ...porthole(-0.75, 1.3, 0.17),
      ...porthole(0.85, 1.05, 0.13),
      ...porthole(0.15, 2.62, 0.2),
      ...porthole(-1.2, 2.7, 0.15),
      // Le balcon fait le tour, sur ses jambes de force.
      ...Array.from({ length: 26 }, (_, i) =>
        plank(0.22, 0.05, 0.5, i, { ...wood, at: [0, DECK, 0.82] }).rotateY(
          (i / 26) * Math.PI * 2,
        ),
      ),
      ...ring(9, 1.03, 0.2).flatMap(([x, z]) => [
        drum(0.03, 0.035, 0.44, 8, { ...wood, at: [x, DECK + 0.22, z] }),
        limb(
          [
            [x * 0.5, DECK - 0.55, z * 0.5],
            [x * 0.85, DECK - 0.2, z * 0.85],
            [x, DECK - 0.02, z],
          ],
          0.045,
          0.035,
          wood,
        ),
      ]),
      limb(
        [...ring(18, 1.03), ...ring(1, 1.03)].map(
          ([x, z]): At => [x, DECK + 0.42, z],
        ),
        0.028,
        0.028,
        wood,
      ),
      // L'échelle de corde.
      ...[-0.13, 0.13].map((s) =>
        limb(
          [
            [0.86 + s * 0.7, DECK, 0.66 - s * 0.7],
            [1.0 + s * 0.7, 1, 0.8 - s * 0.7],
            [1.1 + s * 0.7, -0.05, 0.9 - s * 0.7],
          ],
          0.016,
          0.016,
          { color: '#a98d5d', top: '#e0c890' },
        ),
      ),
      ...Array.from({ length: 8 }, (_, i) => {
        const t = (i + 0.5) / 8
        return plank(0.28, 0.035, 0.05, i, {
          ...wood,
          at: [1.1 - t * 0.24, t * DECK, 0.9 - t * 0.24],
          turn: [0, Math.PI / 4, 0],
        })
      }),
      ...ring(5, 1, 0.5).map(([x, z], i) =>
        limb(
          [
            [x * 0.3, 2.9 + i * 0.13, z * 0.3],
            [x * 0.8, 3.35, z * 0.8],
            [x * 1.4, 3.65 + (i % 2) * 0.2, z * 1.4],
          ],
          0.17,
          0.05,
          BARK,
        ),
      ),
      ...ring(6, 1.32, 0.5).map(([x, z], i) =>
        foliage(0.76 + (i % 2) * 0.14, i, 0.1, {
          ...LEAF,
          at: [x, 3.75 + (i % 3) * 0.2, z],
          size: [1.1, 0.75, 1.1],
        }),
      ),
      foliage(1.15, 9, 0.1, {
        ...LEAF,
        at: [0, 4.35, 0],
        size: [1.15, 0.72, 1.15],
      }),
      ...lantern([1.2, 3.35, 0.55], 0.55),
      ...lantern([-0.55, 3.3, 1.2], 0.75),
      ...lantern([0.55, 3.35, 1.3], 0.4),
      ...vine(
        [
          round(-0.35, 0.1, 0.95),
          round(-0.5, 0.9, 0.7),
          round(-0.3, 1.9, 0.66),
        ],
        0.12,
      ),
      ...moss([0.72, 0.35, 0.72], 0.22, 4),
      ...moss([-0.75, 0.3, 0.75], 0.24, 6),
      ...mushroom([-0.5, 0, 1.35], 0.15, GLIM),
      ...mushroom([-0.78, 0, 1.2], 0.1, GLIM),
      ...fern([0.9, 0, 1.3], 0.45, FERN),
    ],
    false,
  )
}

export const forest = (): PropSet => ({
  tall: [
    giant(1, LEAF),
    giant(4, { color: '#1d5a52', top: '#5fb08a' }),
    leafyTree('#245f45', '#74bb62', 3),
    leafyTree('#3c7434', '#b0cf59', 6),
    cypress('#1f4d3c', '#5f9a5a'),
  ],
  low: [
    ferns(),
    ferns(),
    glimcaps(),
    nurseLog(),
    boulder(6, '#515c4e', '#97a386', MOSS),
  ],
  cover: [
    model(
      0.3,
      blades(6, 0.32, 0.15, 0.03, { color: '#2f7041', top: '#9fd05c' }),
      true,
    ),
    model(0.2, fern([0, 0, 0], 0.24, FERN), true),
    pebbles('#5a6455', '#a7b295', MOSS),
  ],
  shore: [reeds('#2f7048', '#9bc765')],
  afloat: [lilies('#2f7a55', '#8ed17a', '#d6f7ff')],
  bridge: bridge({ color: '#5b4430', top: '#a5835a', cap: MOSS }, false),
  landmark: treeHouse(),
})
