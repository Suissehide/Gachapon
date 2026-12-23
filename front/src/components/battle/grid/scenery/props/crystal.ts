import { crag } from '../carving.ts'
import { blob, limb, shard } from '../modeling.ts'
import {
  boulder,
  crystals,
  model,
  type PropSet,
  pebbles,
  ring,
} from './shared.ts'

const CYAN = '#1aa9d6'
const PINK = '#cf3fb8'
const VIOLET = '#6a3be0'

const mushroom = (x: number, z: number, h: number, tint: string) => [
  limb(
    [
      [x, -0.05, z],
      [x + 0.03, h * 0.5, z],
      [x, h, z],
    ],
    0.06,
    0.045,
    { color: '#b9a8e8', top: '#f0e9ff' },
  ),
  blob(
    0.24 * h + 0.08,
    x,
    0.03,
    {
      color: tint,
      top: tint,
      glow: 0.3,
      at: [x, h, z],
      size: [1, 0.55, 1],
    },
    2,
  ),
]

export const crystal = (): PropSet => ({
  tall: [
    model(
      2.3,
      crystals(
        [
          [0, 0, 0.3, 2.3, 0.1, CYAN],
          [0.4, 0.1, 0.2, 1.5, 0.7, VIOLET],
          [-0.36, 0.16, 0.18, 1.2, 0.8, PINK],
          [0.05, 0.42, 0.14, 0.9, 0.8, CYAN],
        ],
        0.28,
      ),
    ),
    model(
      2,
      crystals(
        [
          [0, 0, 0.27, 2, 0.1, PINK],
          [-0.4, 0, 0.19, 1.3, 0.7, VIOLET],
          [0.34, 0.24, 0.16, 1.05, 0.8, CYAN],
        ],
        0.28,
      ),
    ),
    model(1.6, [
      ...mushroom(0, 0, 1.4, '#4fd3ea'),
      ...mushroom(0.4, 0.2, 0.9, '#e77ad8'),
      ...mushroom(-0.32, 0.26, 0.6, '#4fd3ea'),
    ]),
  ],
  low: [
    model(
      0.7,
      crystals(
        [
          [0, 0, 0.13, 0.7, 0.2, CYAN],
          [0.2, 0.1, 0.09, 0.5, 1, PINK],
          [-0.18, 0.1, 0.1, 0.45, 1, VIOLET],
        ],
        0.35,
      ),
    ),
    boulder(5, '#3f3170', '#9a88d6'),
    model(0.6, [
      ...mushroom(0, 0, 0.5, '#e77ad8'),
      ...mushroom(0.24, 0.1, 0.34, '#4fd3ea'),
    ]),
  ],
  cover: [
    pebbles('#4a3b80', '#a797de'),
    model(
      0.25,
      crystals(
        [
          [0, 0, 0.05, 0.28, 0.5, CYAN],
          [0.1, 0.03, 0.04, 0.2, 2, PINK],
        ],
        0.5,
      ),
    ),
  ],
  landmark: model(
    4.4,
    [
      ...ring(8, 1.35).map(([x, z], i) =>
        crag(0.78 + (i % 3) * 0.17, i + 4, {
          color: '#33265f',
          top: '#9a86dc',
          detail: 12,
          cracks: 4,
          at: [x, 0.1, z],
        }),
      ),
      ...crystals(
        [
          [0, 0, 0.62, 4.4, 0.05, CYAN],
          [0.75, 0.1, 0.42, 3, 0.35, VIOLET],
          [-0.72, 0.2, 0.4, 2.7, 0.4, PINK],
          [0.2, 0.75, 0.34, 2.1, 0.45, CYAN],
          [-0.3, -0.7, 0.36, 3.1, 0.35, VIOLET],
          [1.1, 0.6, 0.24, 1.6, 0.5, PINK],
          [-1.05, 0.65, 0.22, 1.4, 0.5, CYAN],
        ],
        0.3,
      ),
    ],
    false,
    [
      {
        id: 'orbit',
        count: 7,
        parts: [
          {
            geometry: shard(0.09, 0.42, {
              color: CYAN,
              top: '#d8fbff',
              glow: 0.5,
            }),
          },
        ],
        // Des éclats en orbite, montant et descendant autour du grand cristal.
        pose: (i, t, out) => {
          const a = t * 0.45 + (i / 7) * Math.PI * 2
          const r = 1.55 + (i % 3) * 0.28
          out.x = Math.cos(a) * r
          out.z = Math.sin(a) * r
          out.y = 2.5 + (i % 3) * 0.55 + Math.sin(t * 0.9 + i * 1.7) * 0.28
          out.yaw = t * 1.2 + i
          out.roll = 0.35
          out.size = 0.8 + (i % 2) * 0.45
        },
      },
    ],
  ),
})
