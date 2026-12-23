import { blob, box, foliage, pillar, rock } from '../modeling.ts'
import {
  blades,
  boulder,
  bridge,
  capital,
  column,
  cypress,
  gable,
  leafyTree,
  lilies,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
} from './shared.ts'

const STONE = { color: '#8f887e', top: '#dcd4c4' }
const IVY = { color: '#3f6d35', top: '#8db554' }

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
    pillar(0.27, 0.3, 1.4, {
      ...STONE,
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
    foliage(0.34, 7, 0.1, {
      ...IVY,
      at: [-1.1, 3.62, 0.42],
      size: [1.8, 0.6, 0.6],
    }),
  ])

export const stone = (): PropSet => ({
  tall: [
    cypress(),
    leafyTree('#4b7038', '#b3c65a', 5),
    leafyTree('#4b7038', '#b3c65a', 5),
    model(2.7, [
      ...column(1.9, [0, 0, 0]),
      ...capital(1.9, 0, 0),
      foliage(0.2, 2, 0.1, {
        ...IVY,
        at: [0.22, 0.6, 0.16],
        size: [0.8, 1.6, 0.6],
      }),
    ]),
    cypress(),
    model(1.5, [
      ...column(0.95, [0, 0, 0]),
      rock(0.24, 6, { ...STONE, at: [0, 1.24, 0], size: [1, 0.6, 1] }),
      foliage(0.2, 3, 0.1, { ...IVY, at: [-0.16, 1.15, 0.16] }),
    ]),
  ],
  low: [
    boulder(9, '#7d776f', '#c9c1b2', '#93ab62'),
    model(0.5, [
      pillar(0.28, 0.3, 1, {
        ...STONE,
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
      foliage(0.16, 4, 0.1, { ...IVY, at: [-0.3, 0.2, 0.2] }),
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
  shore: [reeds('#5f7d3f', '#b3c472')],
  afloat: [lilies('#4d7f45', '#9dbf6a', '#fff4e0')],
  bridge: bridge({ ...STONE, cap: '#a9b27c' }, true),
  landmark: gate(),
  blocker: model(2, [
    box(1.15, 0.24, 1.15, { ...STONE, at: [0, 0.2, 0] }),
    pillar(0.44, 0.5, 1.3, {
      ...STONE,
      at: [0, 0.95, 0],
    }),
    rock(0.42, 6, { ...STONE, at: [0, 1.65, 0], size: [1.1, 0.6, 1.1] }),
    pillar(0.26, 0.28, 0.75, {
      ...STONE,
      at: [0.52, 0.34, 0.46],
      turn: [Math.PI / 2, 0, 0.8],
    }),
    box(0.4, 0.34, 0.36, {
      ...STONE,
      at: [-0.52, 0.26, 0.46],
      turn: [0, 0.6, 0.1],
    }),
    foliage(0.22, 2, 0.1, {
      ...IVY,
      at: [-0.2, 0.9, 0.42],
      size: [0.9, 1.8, 0.6],
    }),
  ]),
})
