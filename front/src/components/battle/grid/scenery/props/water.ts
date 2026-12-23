import {
  type BufferGeometry,
  ConeGeometry,
  Float32BufferAttribute,
} from 'three'

import { circling } from '../life.ts'
import { blob, box, cone, drum, fuse, limb, rock } from '../modeling.ts'
import {
  boulder,
  model,
  type PropModel,
  type PropSet,
  palm,
  pebbles,
  reeds,
  ring,
} from './shared.ts'

const coral = (tint: string, light: string): PropModel => {
  const p = { color: tint, top: light }
  return model(0.8, [
    limb(
      [
        [0, -0.1, 0],
        [0.02, 0.3, 0],
        [-0.1, 0.72, 0],
      ],
      0.09,
      0.06,
      p,
    ),
    limb(
      [
        [0.01, 0.2, 0],
        [0.24, 0.42, 0.05],
        [0.26, 0.75, 0.05],
      ],
      0.07,
      0.05,
      p,
    ),
    limb(
      [
        [0, 0.12, 0],
        [-0.26, 0.3, 0.1],
        [-0.34, 0.6, 0.12],
      ],
      0.07,
      0.045,
      p,
    ),
    limb(
      [
        [0.2, 0.38, 0.05],
        [0.42, 0.48, 0.1],
        [0.46, 0.66, 0.1],
      ],
      0.05,
      0.035,
      p,
    ),
  ])
}

const rowboat = (): BufferGeometry[] => {
  const wood = { color: '#7a4f33', top: '#c08a58' }
  return [
    blob(0.5, 1, 0, { ...wood, at: [0, 0.12, 0], size: [1.9, 0.5, 0.8] }),
    box(1.35, 0.06, 0.55, { color: '#4f3322', at: [0, 0.35, 0] }),
    box(0.16, 0.06, 0.66, { ...wood, at: [0.25, 0.41, 0] }),
    box(0.16, 0.06, 0.62, { ...wood, at: [-0.3, 0.41, 0] }),
  ]
}

/** Le faisceau du phare : clair à la lanterne, éteint au loin. */
const beam = () => {
  const long = 5.5
  const geo = new ConeGeometry(0.8, long, 32, 14, true)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, 0, long / 2)
  const pos = geo.attributes.position
  geo.setAttribute(
    'color',
    new Float32BufferAttribute(
      Array.from({ length: pos.count }, (_, i) => {
        const lit = 0.12 * Math.max(0, 1 - pos.getZ(i) / long) ** 1.3
        return [lit, lit * 0.85, lit * 0.5]
      }).flat(),
      3,
    ),
  )
  return geo
}

const lighthouse = (): PropModel => {
  const wall = { color: '#e4ded0', top: '#ffffff' }
  const band = (y: number, r: number) =>
    drum(r - 0.05, r, 0.5, 18, {
      color: '#c74636',
      top: '#ea6a54',
      at: [0, y, 0],
    })
  return model(
    5,
    [
      ...ring(7, 1.15).map(([x, z], i) =>
        rock(0.55 + (i % 3) * 0.14, i + 3, {
          color: '#7d8078',
          top: '#c3bfae',
          cap: '#d8cda6',
          at: [x, 0.05, z],
        }),
      ),
      drum(0.42, 0.72, 3.3, 18, { ...wall, at: [0, 1.95, 0] }),
      band(1.15, 0.71),
      band(2.15, 0.62),
      band(3.15, 0.53),
      drum(0.66, 0.58, 0.14, 18, { color: '#5b5560', at: [0, 3.66, 0] }),
      drum(0.3, 0.3, 0.52, 12, {
        color: '#ffd76a',
        top: '#fff3b8',
        glow: 0.9,
        at: [0, 3.98, 0],
      }),
      ...ring(6, 0.34).map(([x, z]) =>
        box(0.05, 0.52, 0.05, { color: '#5b5560', at: [x, 3.98, z] }),
      ),
      cone(0.5, 0.55, 14, {
        color: '#a83628',
        top: '#e2604a',
        at: [0, 4.5, 0],
      }),
      box(0.34, 0.62, 0.1, {
        color: '#6b4a34',
        at: [0, 0.75, 0.68],
        turn: [-0.09, 0, 0],
      }),
    ],
    false,
    undefined,
    [
      {
        id: 'rowboat',
        count: 1,
        parts: [{ geometry: fuse(rowboat()) }],
        pose: (_, t, out) => {
          out.x = 2.15 + Math.sin(t * 0.4) * 0.08
          out.y = -0.47 + Math.sin(t * 1.3) * 0.045
          out.z = 1.5
          out.yaw = Math.sin(t * 0.33) * 0.16
          out.pitch = Math.sin(t * 1.1) * 0.05
          out.roll = Math.sin(t * 1.3 + 1) * 0.09
        },
      },
      {
        id: 'beam',
        count: 2,
        beam: true,
        parts: [{ geometry: beam() }],
        pose: (i, t, out) => {
          out.x = 0
          out.y = 3.98
          out.z = 0
          out.yaw = t * 0.7 + i * Math.PI
        },
      },
      circling(
        'gull',
        {
          body: { color: '#dfe5ea', top: '#ffffff' },
          wing: { color: '#a9b7c4', top: '#ffffff' },
          beak: '#f0a030',
          tip: '#4a5562',
          belly: '#ffffff',
        },
        { count: 4, radius: 2.9, height: 3 },
      ),
    ],
  )
}

export const water = (): PropSet => ({
  tall: [palm(), palm()],
  low: [
    coral('#d8506a', '#ff9f9a'),
    coral('#e07a2f', '#ffc46a'),
    boulder(3, '#7c8b88', '#cfd0bd', '#e9dcae'),
    reeds(),
  ],
  cover: [
    pebbles('#b8a888', '#f3ead2'),
    model(0.08, [
      ...ring(5, 0.07).map(([x, z, a]) =>
        cone(0.045, 0.16, 5, {
          color: '#ef7d4a',
          top: '#ffb07a',
          at: [x, 0.03, z],
          turn: [Math.PI / 2, 0, a - Math.PI / 2],
          size: [1, 1, 0.5],
        }),
      ),
    ]),
  ],
  landmark: lighthouse(),
})
