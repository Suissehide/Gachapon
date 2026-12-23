import { ConeGeometry } from 'three'

import { blob, box, isFine, limb, paint, shard } from '../modeling.ts'
import {
  BARK,
  boulder,
  bridge,
  gable,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  reeds,
  ring,
} from './shared.ts'

const SNOW = '#ffffff'

const pine = (h: number, snowy: string): PropModel => {
  const tiers = isFine() ? 8 : 5
  return model(h, [
    limb(
      [
        [0, -0.1, 0],
        [0, h * 0.3, 0],
        [0, h * 0.8, 0],
      ],
      0.13,
      0.04,
      BARK,
    ),
    ...Array.from({ length: tiers }, (_, i) => {
      const t = i / tiers
      const r = 0.82 * (1 - t * 0.8)
      const geo = new ConeGeometry(
        r,
        h * (isFine() ? 0.25 : 0.34),
        isFine() ? 66 : 22,
        isFine() ? 5 : 2,
        true,
      )
      // Le bord de chaque étage retombe en branches.
      const pos = geo.attributes.position
      for (let k = 0; k < pos.count; k++) {
        const [x, y, z] = [pos.getX(k), pos.getY(k), pos.getZ(k)]
        const reach = Math.hypot(x, z) / r
        const a = Math.atan2(z, x)
        // De grosses branches, frangées d'aiguilles.
        const wave =
          1 +
          (Math.cos(a * 7 + i * 2) * 0.13 +
            (isFine() ? Math.cos(a * 33 + i) * 0.055 : 0)) *
            reach
        pos.setXYZ(
          k,
          x * wave,
          y - reach * reach * 0.05 * (1 + Math.cos(a * 7 + i * 2)),
          z * wave,
        )
      }
      geo.computeVertexNormals()
      return paint(geo, {
        color: '#24594f',
        top: snowy,
        at: [0, h * (0.27 + t * 0.62), 0],
        turn: [0, i, 0],
      })
    }),
  ])
}

const cabin = (): PropModel => {
  const log = { color: '#6b4630', top: '#a87850' }
  const [w, d] = [2.1, 1.7]
  return model(
    2.9,
    [
      ...Array.from({ length: 6 }, (_, i) =>
        box(w + (i % 2) * 0.16, 0.2, d + ((i + 1) % 2) * 0.16, {
          ...log,
          at: [0, 0.1 + i * 0.21, 0],
        }),
      ),
      gable(w - 0.1, 1, d - 0.06, { ...log, at: [0, 1.24, 0] }),
      gable(w + 0.5, 1.22, d + 0.75, {
        color: '#cfe2f2',
        top: SNOW,
        at: [0, 1.3, 0],
      }),
      blob(0.3, 3, 0.05, {
        color: SNOW,
        at: [-0.7, 2.42, 0],
        size: [1.8, 0.4, 0.8],
      }),
      box(0.34, 1, 0.34, {
        color: '#7b7672',
        top: '#aaa49e',
        at: [0.6, 2.2, -0.35],
      }),
      blob(
        0.24,
        1,
        0.05,
        { color: SNOW, at: [0.6, 2.72, -0.35], size: [1, 0.5, 1] },
        2,
      ),
      box(0.46, 0.85, 0.08, { color: '#4a2f20', at: [-0.4, 0.5, 0.92] }),
      ...[0.42].map((x) =>
        box(0.5, 0.46, 0.08, {
          color: '#ffb84d',
          top: '#ffe08a',
          glow: 0.8,
          at: [x, 0.72, 0.92],
        }),
      ),
      box(0.06, 0.46, 0.1, { color: '#4a2f20', at: [0.42, 0.72, 0.93] }),
      box(0.5, 0.06, 0.1, { color: '#4a2f20', at: [0.42, 0.72, 0.93] }),
      ...ring(7, 1.45).map(([x, z], i) =>
        blob(
          0.42,
          i,
          0.06,
          {
            color: '#d9e9f6',
            top: SNOW,
            at: [x, -0.05, z * 0.85],
            size: [1.3, 0.5, 1],
          },
          2,
        ),
      ),
    ],
    false,
    { at: [0.6, 2.75, -0.35], size: 0.8, color: '#e9f0f6' },
  )
}

const ICE = { color: '#6bb8dd', top: '#effaff' }

export const snow = (): PropSet => ({
  tall: [pine(2.7, '#eef7fb'), pine(2.1, SNOW), pine(3.1, '#cfe6ea')],
  low: [
    boulder(4, '#7890a6', '#b8cbdb', SNOW),
    model(0.5, [
      blob(0.42, 2, 0.05, {
        color: '#cfe2f2',
        top: SNOW,
        at: [0, 0.02, 0],
        size: [1.4, 0.7, 1.1],
      }),
      blob(0.26, 6, 0.05, {
        color: '#cfe2f2',
        top: SNOW,
        at: [0.5, 0, 0.2],
        size: [1.3, 0.7, 1],
      }),
    ]),
    model(0.8, [
      shard(0.13, 0.8, {
        ...ICE,
        glow: 0.08,
        at: [0, -0.06, 0],
        turn: [0.1, 0, -0.1],
      }),
      shard(0.1, 0.55, {
        ...ICE,
        glow: 0.08,
        at: [0.2, -0.06, 0.08],
        turn: [0.1, 1, -0.5],
      }),
      shard(0.09, 0.45, {
        ...ICE,
        glow: 0.08,
        at: [-0.17, -0.06, 0.1],
        turn: [0.2, 2, 0.5],
      }),
    ]),
  ],
  cover: [pebbles('#7f96ab', '#c3d4e2', SNOW)],
  shore: [reeds('#8a7a5c', '#e2d8bd', '#c9a27a')],
  bridge: bridge({ color: '#6d4c38', top: '#a87d5c', cap: SNOW }, false),
  landmark: cabin(),
  blocker: model(2.2, [
    blob(0.8, 4, 0.04, {
      color: '#c4dcee',
      top: SNOW,
      at: [0, 0.12, 0],
      size: [1.05, 0.38, 1.05],
    }),
    ...(
      [
        [0, 0, 0.36, 2.2, 0.08],
        [0.44, 0.08, 0.26, 1.6, 0.45],
        [-0.4, 0.16, 0.25, 1.4, 0.5],
        [0.1, 0.46, 0.2, 1.05, 0.5],
      ] as const
    ).map(([x, z, r, h, lean]) =>
      shard(
        r,
        h,
        {
          ...ICE,
          glow: 0.06,
          at: [x, 0, z],
          turn: [z * lean, x * 4, -x * lean],
        },
        5,
      ),
    ),
  ]),
})
