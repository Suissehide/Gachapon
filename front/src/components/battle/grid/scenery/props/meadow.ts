import type { BufferGeometry } from 'three'

import { blob, box, cone, drum, foliage, fuse } from '../modeling.ts'
import {
  blades,
  boulder,
  bridge,
  leafyTree,
  lilies,
  model,
  type PropModel,
  type PropSet,
  reeds,
  ring,
} from './shared.ts'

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
        at: [cx * 0.95, cy * 0.95, 0.02],
        turn: [0, 0, -a],
      }),
      box(0.42, 1.35, 0.03, {
        color: '#efe3c8',
        top: '#fffaf0',
        at: [cx * 1.15 + cy * 0.24, cy * 1.15 - cx * 0.24, 0],
        turn: [0, 0, -a],
      }),
    ]
  }
  return model(
    4.9,
    [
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
      cone(0.86, 1.1, 10, {
        color: '#a8452f',
        top: '#dd7350',
        at: [0, 3.55, 0],
      }),
      box(0.4, 0.75, 0.12, {
        ...plank,
        at: [0, 0.75, 0.88],
        turn: [-0.1, 0, 0],
      }),
      box(0.26, 0.3, 0.1, {
        color: '#5b4632',
        at: [0, 1.9, 0.76],
        turn: [-0.1, 0, 0],
      }),
      drum(0.09, 0.09, 0.5, 8, {
        ...plank,
        at: [0, 3.05, 0.78],
        turn: [Math.PI / 2, 0, 0],
      }),
    ],
    false,
    undefined,
    [
      {
        id: 'sails',
        count: 1,
        parts: [{ geometry: fuse([0, 1, 2, 3].flatMap(sail)) }],
        pose: (_, t, out) => {
          out.x = 0
          out.y = 3.05
          out.z = 0.96
          out.roll = -t * 0.55
        },
      },
    ],
  )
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

export const meadow = (): PropSet => ({
  tall: [
    leafyTree('#3f7a35', '#a5cf52', 1),
    leafyTree('#4c8a3a', '#bcd95c', 4),
    leafyTree('#c56b2c', '#ffc65a', 7),
    leafyTree('#c95f83', '#ffc4d4', 9),
  ],
  low: [
    model(0.6, [
      foliage(0.36, 2, 0.09, {
        color: '#3f7a35',
        top: '#a5cf52',
        at: [0, 0.18, 0],
      }),
      foliage(0.26, 5, 0.09, {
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
  shore: [reeds(), reeds('#5a8f37', '#b9d765')],
  afloat: [lilies('#3f8a45', '#8fcf62', '#ffd0de')],
  bridge: bridge({ color: '#7b563a', top: '#c79a6a' }, false),
  landmark: windmill(),
})
