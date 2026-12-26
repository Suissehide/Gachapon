import {
  type BufferGeometry,
  Color,
  Float32BufferAttribute,
  PlaneGeometry,
} from 'three'

import { blob, drum, isFine, limb, paint, rock } from '../modeling.ts'
import { fbm, hash } from '../noise.ts'
import { plume } from './plume.ts'
import {
  boulder,
  model,
  type PropModel,
  type PropSet,
  pebbles,
  ring,
} from './shared.ts'

const BASALT = { color: '#2f2d38', top: '#75727f' }
const EMBER = { color: '#f0703a', top: '#ffc070', glow: 0.6 }

const basalt = (list: [number, number, number][]): BufferGeometry[] =>
  list.map(([x, z, h]) =>
    drum(0.25, 0.27, h, 6, {
      ...BASALT,
      flat: true,
      at: [x, h / 2 - 0.1, z],
      turn: [z * 0.08, x, -x * 0.08],
    }),
  )

const charred = (): PropModel =>
  model(2.2, [
    limb(
      [
        [0, -0.1, 0],
        [0.1, 0.7, 0],
        [-0.08, 1.4, 0.05],
        [0.08, 2.1, 0],
      ],
      0.17,
      0.03,
      BASALT,
    ),
    limb(
      [
        [0.06, 0.8, 0],
        [0.4, 1.15, 0.05],
        [0.55, 1.65, 0],
      ],
      0.08,
      0.02,
      BASALT,
    ),
    limb(
      [
        [-0.04, 1.1, 0],
        [-0.4, 1.35, -0.1],
        [-0.5, 1.8, 0],
      ],
      0.07,
      0.02,
      BASALT,
    ),
    limb(
      [
        [0.4, 1.15, 0.05],
        [0.7, 1.25, 0.15],
        [0.85, 1.5, 0.1],
      ],
      0.04,
      0.015,
      BASALT,
    ),
    blob(0.1, 1, 0.1, { ...EMBER, at: [0.2, 0, 0.18] }, 1),
  ])

const PEAK = 3.5
const CRATER = 0.62
/** Les coulées : leur cap, face à la caméra, et leur largeur. */
const FLOWS = [
  { heading: 1.75, width: 0.2 },
  { heading: 2.75, width: 0.14 },
  { heading: 0.55, width: 0.12 },
]

const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/**
 * Le cône, sculpté en relief : ravines, épaulements, cratère ébréché. La lave
 * y creuse ses lits au lieu d'être posée dessus.
 */
const cinderCone = (): BufferGeometry => {
  const around = isFine() ? 160 : 40
  const out = isFine() ? 90 : 18
  const geo = new PlaneGeometry(1, 1, around, out)
  const pos = geo.attributes.position
  const colors = new Float32Array(pos.count * 3)
  const glow = new Float32Array(pos.count)
  const ash = new Color('#2d2a34')
  const rust = new Color('#5f5258')
  const dust = new Color('#8a818a')
  const c = new Color()
  for (let i = 0; i <= out; i++) {
    for (let j = 0; j <= around; j++) {
      const k = i * (around + 1) + j
      const t = i / out
      // À rebours, pour que les faces regardent vers l'extérieur.
      const a = (((around - j) % around) / around) * Math.PI * 2
      const [dx, dz] = [Math.cos(a), Math.sin(a)]
      const rough = fbm(dx * 2.2 + 9, dz * 2.2 + t * 2 + 9, 3)
      const r = t * (3.5 + (rough - 0.5) * 0.9)
      const slope = Math.max(0, (r - CRATER) / 2.9)
      // Un flanc concave, raide en haut et étalé au pied.
      let y = PEAK * Math.max(0, 1 - slope) ** 1.75
      const gully =
        Math.abs(Math.sin(a * 6.5 + fbm(dx * 3, dz * 3, 2) * 5 + r * 0.5)) - 0.5
      y += gully * 0.34 * ease(0, 0.3, slope) * ease(1.05, 0.5, slope)
      y += (fbm(dx * r * 1.6 + 5, dz * r * 1.6 + 5, 3) - 0.5) * 0.42
      if (r < CRATER) {
        y = PEAK - 0.62 + ease(CRATER * 0.55, CRATER, r) * 0.62
      }
      // La lèvre est entamée là où la coulée principale déborde.
      let heat = 0
      for (const flow of FLOWS) {
        const bend = Math.sin(r * 2.1 + flow.heading * 5) * 0.16
        const off = Math.atan2(
          Math.sin(a - flow.heading - bend),
          Math.cos(a - flow.heading - bend),
        )
        const across = Math.abs(off) * Math.max(r, 0.35)
        const wide = flow.width * (0.7 + r * 0.34)
        const bed = ease(wide * 1.7, wide * 0.55, across)
        y -= bed * 0.17
        heat = Math.max(
          heat,
          ease(wide, wide * 0.45, across) * ease(3.6, 2.4, r),
        )
      }
      const pool = ease(CRATER * 0.8, CRATER * 0.5, r)
      heat = Math.max(heat, pool)
      pos.setXYZ(k, dx * r, y - 0.35, dz * r)
      c.lerpColors(ash, rust, ease(0.3, 0.75, rough + gully * 0.25))
      c.lerp(dust, ease(0.55, 1, 1 - slope) * 0.45)
      c.toArray(colors, k * 3)
      // La chaleur seule : le matériau y découpe la coulée.
      glow[k] = heat
    }
  }
  geo.computeVertexNormals()
  const painted = paint(geo, { color: '#ffffff' })
  // Peinture propre au volcan, plus fine qu'un dégradé du bas vers le haut.
  const flat = new PlaneGeometry(1, 1, around, out)
  flat.setAttribute('color', new Float32BufferAttribute(colors, 3))
  flat.setAttribute('glow', new Float32BufferAttribute(glow, 1))
  const loose = flat.toNonIndexed()
  painted.setAttribute('color', loose.attributes.color)
  painted.setAttribute('glow', loose.attributes.glow)
  return painted
}

const volcano = (): PropModel => ({
  molten: true,
  ...model(
    4,
    [
      cinderCone(),
      ...ring(9, 2.95, 0.4).map(([x, z], i) =>
        rock(0.26 + (i % 3) * 0.12, i + 2, {
          ...BASALT,
          at: [x, -0.02, z],
        }),
      ),
    ],
    false,
    [
      plume('plume', 12, [0, PEAK - 0.75, 0], {
        seed: 3,
        paint: { color: '#6d5f6b', top: '#e9dcd8', glow: 0.1 },
        rise: 2.5,
        // Vers la droite de l'écran, une fois tourné comme le volcan.
        drift: [3.5, 0.8],
        size: 1.15,
        speed: 0.055,
      }),
      plume('plume-low', 6, [0, PEAK - 0.75, 0], {
        seed: 8,
        paint: { color: '#c2573a', top: '#d8b6a8', glow: 0.22 },
        rise: 0.95,
        drift: [0.7, 0.16],
        size: 0.62,
        speed: 0.11,
      }),
      {
        id: 'ember',
        count: 22,
        parts: [{ geometry: rock(0.09, 5, { ...EMBER, glow: 0.9 }) }],
        // Des bombes de lave, lancées du cratère : une simple parabole.
        pose: (i, t, out) => {
          const u = (t * (0.42 + hash(i, 1) * 0.2) + hash(i, 2)) % 1
          const a = hash(i, 3) * Math.PI * 2
          const reach = 0.5 + hash(i, 4) * 1.9
          out.x = Math.cos(a) * u * reach
          out.z = Math.sin(a) * u * reach
          out.y = PEAK - 0.6 + u * (4.6 + hash(i, 5) * 1.6) - u * u * 7.4
          out.pitch = t * 5 + i
          out.size = (0.5 + hash(i, 6) * 0.9) * (1 - u ** 4)
        },
      },
    ],
  ),
})

export const lava = (): PropSet => ({
  tall: [
    model(1.9, [
      ...basalt([
        [0, 0, 1.9],
        [0.44, 0.1, 1.4],
        [-0.38, 0.24, 1.15],
        [0.12, 0.46, 0.8],
        [-0.2, -0.42, 1.55],
      ]),
      blob(0.13, 3, 0.1, { ...EMBER, at: [0.4, 0, 0.45] }, 1),
    ]),
    charred(),
  ],
  low: [
    boulder(6, '#2f2d38', '#75727f'),
    model(
      0.7,
      basalt([
        [0, 0, 0.6],
        [0.4, 0.15, 0.4],
        [-0.3, 0.3, 0.3],
      ]),
    ),
    model(0.5, [
      rock(0.38, 9, { ...BASALT, at: [0, 0.1, 0] }),
      rock(0.24, 4, { ...EMBER, at: [0.24, 0.1, 0.18] }),
      rock(0.18, 12, { ...BASALT, at: [0.45, 0.04, 0.1] }),
    ]),
  ],
  cover: [
    pebbles('#2f2d38', '#75727f'),
    model(0.1, [rock(0.07, 2, { ...EMBER, at: [0, 0.02, 0] })]),
  ],
  landmark: volcano(),
})
