// Obstacles des six contrées tardives : forêt, marais, abysses, tempête,
// sanctuaire et trône.
import { type BufferGeometry, TorusGeometry } from 'three'

import { barkAt, bole, crag, hewn, plank } from '../../carving.ts'
import {
  blade,
  blob,
  box,
  cone,
  drum,
  foliage,
  limb,
  type Paint,
  paint,
} from '../../modeling.ts'
import { hash } from '../../noise.ts'
import { eaves } from '../sanctuary.ts'
import { model, petals, ring, TAU } from '../shared.ts'
import { wing } from '../throne.ts'
import {
  type At,
  candle,
  facing,
  fern,
  lantern,
  moss,
  mushroom,
  rubble,
  skull,
  tuft,
  vine,
} from './parts.ts'

const torus = (r: number, w: number, p: Paint) =>
  paint(new TorusGeometry(r, w, 10, 40), p)

// ── Forêt ────────────────────────────────────────────────────────────────────

const DARK_BARK = { color: '#3f3027', top: '#8f7050' }
const GLIM = { color: '#22a894', top: '#c6ffe6', glow: 0.65 }
const FERN = { color: '#2f7041', top: '#a4d45e' }

/** Un tronc creux dressé, une lueur au fond, des champignons à l'entrée. */
export const hollowTrunk = () => {
  const bark = barkAt(13, 5, 1.2)
  const mouth = (t: number, a: number) => {
    const da = Math.atan2(Math.sin(a), Math.cos(a))
    return Math.max(0, 1 - Math.hypot(da / 0.62, (t - 0.33) / 0.3)) ** 0.5
  }
  return facing(
    model(2.1, [
      bole(
        [
          [0, 0.08, 0],
          [0.05, 0.8, 0],
          [-0.04, 1.6, 0],
        ],
        {
          sides: 90,
          rings: 40,
          radius: (t, a) =>
            0.46 +
            0.26 * (1 - t) ** 5 * (0.6 + 0.4 * Math.cos(a * 5)) +
            bark(t, a) * 0.05 -
            mouth(t, a) * 0.3,
          shade: (t, a) =>
            (0.52 + bark(t, a) * 0.6) *
            (1 - Math.min(1, mouth(t, a) * 1.3) * 0.8),
          rim: (a) =>
            Math.sin(a * 2 + 1) * 0.16 +
            hash(Math.floor((a / TAU) * 13), 5) * 0.22,
        },
        DARK_BARK,
      ),
      blob(0.13, 1, 0, { ...GLIM, at: [0, 0.58, 0.2], size: [1, 1.2, 0.8] }, 3),
      ...mushroom([0.1, 0.16, 0.56], 0.11, GLIM),
      ...mushroom([-0.16, 0.16, 0.62], 0.08, GLIM),
      ...[0.5, 0.78, 1.02].map((y, i) =>
        blob(
          0.16 - i * 0.02,
          i,
          0,
          {
            ...GLIM,
            glow: 0.35,
            at: [0.48 - i * 0.02, y + 0.2, 0.2],
            size: [1.1, 0.32, 1],
          },
          4,
        ),
      ),
      ...[0.7, -0.9].map((x, i) =>
        limb(
          [
            [x * 0.45, 1.2 + i * 0.2, 0],
            [x * 0.8, 1.5 + i * 0.15, 0.08],
            [x * 0.95, 1.95, 0.1],
          ],
          0.1,
          0.025,
          DARK_BARK,
        ),
      ),
      ...foliageCrown(),
      ...vine(
        [
          [-0.5, 0.2, 0.42],
          [-0.44, 0.7, 0.32],
          [-0.42, 1.2, 0.28],
          [-0.4, 1.65, 0.2],
        ],
        0.11,
      ),
      ...moss([0.4, 0.28, 0.45], 0.17, 3),
      ...moss([-0.1, 1.72, 0.05], 0.18, 6),
      ...fern([-0.68, 0.13, 0.32], 0.36, FERN),
      ...fern([0.7, 0.13, -0.1], 0.32, FERN),
      ...rubble({ color: '#515c4e', top: '#97a386' }, 7, 0.76),
    ]),
  )
}

const foliageCrown = (): BufferGeometry[] =>
  [
    [0.66, 2.0, 0.1],
    [-0.84, 2.0, 0.1],
  ].map(([x, y, z], i) =>
    foliage(0.25, i + 3, 0.1, {
      color: '#1f5a3f',
      top: '#7fc35a',
      at: [x, y, z],
      size: [1.1, 0.75, 1.1],
    }),
  )

/** Un gardien de pierre endormi sous la mousse : deux yeux le trahissent. */
export const mossGuardian = () => {
  const STONE = { color: '#525c50', top: '#a9b39a' }
  return facing(
    model(1.9, [
      crag(0.62, 3, {
        ...STONE,
        at: [0, 0.55, -0.05],
        size: [1.05, 0.95, 0.85],
      }),
      crag(0.42, 7, {
        ...STONE,
        at: [0, 1.28, 0.02],
        size: [1.05, 0.95, 0.95],
      }),
      // L'arcade, le nez, la bouche close.
      hewn(0.62, 0.14, 0.22, 4, { ...STONE, at: [0, 1.4, 0.36] }),
      hewn(0.13, 0.3, 0.18, 6, { ...STONE, at: [0, 1.22, 0.42] }),
      hewn(0.36, 0.06, 0.1, 8, { color: '#2b312c', at: [0, 1.01, 0.38] }),
      ...[-1, 1].flatMap((s) => [
        blob(
          0.055,
          1,
          0,
          { ...GLIM, at: [s * 0.17, 1.28, 0.41], size: [1.3, 0.8, 0.6] },
          3,
        ),
        crag(0.27, 9 + s, {
          ...STONE,
          at: [s * 0.6, 0.62, 0.18],
          size: [0.8, 1.35, 0.9],
        }),
        crag(0.2, 14 + s, {
          ...STONE,
          at: [s * 0.42, 0.28, 0.52],
          size: [1.1, 0.8, 1.1],
        }),
      ]),
      // Une spirale gravée sur le ventre.
      torus(0.15, 0.018, { ...GLIM, glow: 0.45, at: [0, 0.62, 0.52] }),
      torus(0.075, 0.016, { ...GLIM, glow: 0.45, at: [0, 0.62, 0.55] }),
      ...moss([0, 1.68, 0], 0.32, 2),
      ...moss([-0.55, 0.98, 0.1], 0.18, 5),
      ...moss([0.58, 0.96, 0.1], 0.2, 8),
      limb(
        [
          [0.08, 1.7, 0],
          [0.14, 1.88, 0.02],
          [0.1, 2.02, 0.02],
        ],
        0.022,
        0.012,
        DARK_BARK,
      ),
      foliage(0.12, 4, 0.1, {
        color: '#3c7434',
        top: '#b0cf59',
        at: [0.1, 2.06, 0.02],
      }),
      ...fern([-0.7, 0.13, 0.4], 0.32, FERN),
      ...tuft(0.62, 0.55, FERN),
      ...rubble(STONE, 8, 0.8),
    ]),
  )
}

// ── Marais ───────────────────────────────────────────────────────────────────

const MIRE = { color: '#4a4235', top: '#8f8262' }
const SEDGE = { color: '#4d6a30', top: '#c1c766' }

/** Une plante carnivore, ses urnes ouvertes et son piège à dents. */
export const pitcherPlant = () => {
  const skin = { color: '#5b7f2e', top: '#c9d468' }
  const throat = { color: '#a8324a', top: '#f08a7a' }
  const urn = (x: number, z: number, h: number, r: number, seed: number) => {
    const lean = 0.18
    const at = (t: number): At => [
      x * (1 + t * lean),
      0.12 + h * t,
      z * (1 + t * lean),
    ]
    const [tx, ty, tz] = at(1)
    return [
      bole(
        [at(0), at(0.5), at(1)],
        {
          sides: 32,
          rings: 18,
          radius: (t, a) =>
            r *
            (0.35 + 0.75 * Math.sin(Math.min(1, t * 1.15) * 2.1) ** 1.2) *
            (1 + Math.sin(a * 6) * 0.04),
          shade: (t, a) => 0.78 + Math.sin(a * 6 + t * 4) * 0.12 + t * 0.15,
        },
        skin,
      ),
      paint(new TorusGeometry(r * 0.78, r * 0.19, 9, 26), {
        ...throat,
        at: [tx, ty, tz],
        turn: [Math.PI / 2 - 0.12, 0, 0],
      }),
      drum(r * 0.7, r * 0.7, 0.02, 20, {
        color: '#3a1420',
        at: [tx, ty + 0.01, tz],
      }),
      // Le couvercle, levé.
      ...[-0.5, 0, 0.5].map((k) =>
        blade(
          [tx + k * r * 0.5, ty, tz - r * 0.7],
          [tx + k * r * 1.5, ty + r * 1.7, tz - r * 0.35],
          r * 1.1,
          { ...throat, tone: 0.9 + hash(seed, k + 2) * 0.2 },
        ),
      ),
    ]
  }
  // Le piège : deux mâchoires ourlées de cils.
  const jaw = (s: 1 | -1) =>
    [
      blob(
        0.34,
        2,
        0.02,
        { ...skin, size: [1, 0.24, 0.85], at: [0, 0, 0.3] },
        4,
      ),
      blob(
        0.3,
        2,
        0,
        { ...throat, size: [0.98, 0.2, 0.84], at: [0, -s * 0.03, 0.31] },
        4,
      ),
      ...Array.from({ length: 11 }, (_, i) => {
        const a = -1.35 + i * 0.27
        const [x, z] = [Math.sin(a) * 0.32, 0.3 + Math.cos(a) * 0.28]
        return cone(0.022, 0.17, 6, {
          color: '#d9c98a',
          top: '#fff6d0',
          at: [x * 1.04, -s * 0.07, z * 1.04],
          turn: [s > 0 ? Math.PI : 0, 0, 0],
        })
      }),
    ].map((g) => g.rotateX(-s * 0.42).translate(-0.12, 1.66, 0.12))
  return facing(
    model(2.2, [
      crag(0.55, 6, {
        ...MIRE,
        cracks: 1,
        at: [0, 0.08, 0],
        size: [1.2, 0.35, 1.15],
      }),
      ...urn(0.46, 0.2, 0.95, 0.25, 1),
      ...urn(-0.52, 0.28, 0.66, 0.2, 2),
      ...urn(0.12, 0.62, 0.42, 0.15, 3),
      limb(
        [
          [0, 0.15, -0.1],
          [-0.2, 0.7, -0.14],
          [0.02, 1.25, -0.1],
          [-0.12, 1.66, 0.12],
        ],
        0.1,
        0.07,
        skin,
      ),
      ...jaw(1),
      ...jaw(-1),
      ...ring(8, 1, 0.3).map(([x, z], i) =>
        blade(
          [x * 0.2, 0.2, z * 0.2],
          [x * 0.8, 0.26 + (i % 3) * 0.12, z * 0.8],
          0.26,
          { ...skin, tone: 0.72 + (i % 2) * 0.2 },
        ),
      ),
      ...tuft(0.68, -0.3, SEDGE),
      ...tuft(-0.7, -0.15, SEDGE),
    ]),
  )
}

/** Un autel de vase : un pieu, des crânes, des bougies, une lanterne. */
export const bogTotem = () =>
  facing(
    model(2.2, [
      crag(0.58, 4, {
        ...MIRE,
        cracks: 2,
        at: [0, 0.1, 0],
        size: [1.15, 0.45, 1.1],
      }),
      bole(
        [
          [0, 0.1, 0],
          [0.05, 1, 0],
          [0, 1.9, 0],
        ],
        {
          sides: 48,
          rings: 26,
          radius: (t, a) => 0.17 - t * 0.04 + barkAt(8, 3, 3)(t, a) * 0.03,
          shade: (t, a) => 0.6 + barkAt(8, 3, 3)(t, a) * 0.5,
          rim: (a) => Math.abs(Math.sin(a * 1.5)) * 0.2,
        },
        MIRE,
      ),
      // La traverse, ligaturée.
      limb(
        [
          [-0.72, 1.38, 0.1],
          [0, 1.48, 0.12],
          [0.72, 1.4, 0.1],
        ],
        0.055,
        0.045,
        MIRE,
      ),
      ...[-1, 0, 1].map((k) =>
        torus(0.175, 0.02, {
          color: '#a98d5d',
          top: '#e0c890',
          at: [0, 1.44 + k * 0.05, 0],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      ...skull([0, 1.6, 0.17], 0.17),
      ...skull([-0.4, 0.3, 0.42], 0.14, -0.4),
      // Des cornes au-dessus du crâne.
      ...[-1, 1].map((s) =>
        limb(
          [
            [s * 0.1, 1.86, 0.14],
            [s * 0.36, 1.98, 0.12],
            [s * 0.44, 2.22, 0.1],
          ],
          0.05,
          0.01,
          { color: '#a8977a', top: '#efe3c6' },
          6,
        ),
      ),
      ...lantern([0.66, 1.4, 0.1], 0.2),
      // Des breloques : plumes et osselets.
      ...[-0.62, -0.46, -0.3].flatMap((x, i) => [
        drum(0.006, 0.006, 0.26 + i * 0.07, 4, {
          color: '#a98d5d',
          at: [x, 1.28 - i * 0.03, 0.1],
        }),
        blade(
          [x, 1.16 - i * 0.06, 0.1],
          [x + 0.03, 0.88 - i * 0.06, 0.12],
          0.1,
          {
            color: i % 2 ? '#8a3a3a' : '#4f8f86',
            top: '#f0e6cc',
          },
        ),
      ]),
      ...candle(0.36, 0.3, 0.46, 0.2),
      ...candle(0.52, 0.24, 0.3, 0.13),
      ...candle(0.14, 0.3, 0.58, 0.11),
      ...moss([-0.2, 0.36, -0.1], 0.2, 5, { color: '#5b7030', top: '#b3bd5c' }),
      ...tuft(0.7, -0.15, SEDGE),
      ...tuft(-0.72, 0.1, SEDGE),
    ]),
  )

// ── Abysses ──────────────────────────────────────────────────────────────────

const REEF = { color: '#3a4c6e', top: '#8ea9c0' }

/** Un bénitier géant, entrouvert sur sa perle. */
export const giantClam = () => {
  const shell = { color: '#7a6a9c', top: '#efe2f4' }
  const flesh = { color: '#2a6fb8', top: '#8ff0ff', glow: 0.25 }
  const valve = (s: 1 | -1) => {
    const ribs = Array.from({ length: 9 }, (_, i) => {
      const a = -1.2 + i * 0.3
      const long = 0.78 * (1 - Math.abs(a) * 0.12)
      return limb(
        [
          [0, 0, 0],
          [Math.sin(a) * long * 0.55, 0.22, Math.cos(a) * long * 0.55],
          [Math.sin(a) * long, 0.13, Math.cos(a) * long],
        ],
        0.07,
        0.135,
        shell,
      )
    })
    const mantle = Array.from({ length: 13 }, (_, i) => {
      const a = -1.25 + i * 0.208
      return blob(
        0.1,
        i,
        0.08,
        {
          ...flesh,
          at: [Math.sin(a) * 0.72, 0.03 + (i % 2) * 0.04, Math.cos(a) * 0.72],
          size: [1, 0.6, 1],
        },
        3,
      )
    })
    return [...ribs, ...mantle].map((g) => {
      // La valve basse est le reflet de la haute.
      if (s < 0) {
        g.rotateZ(Math.PI)
      }
      return g.rotateX(s > 0 ? -0.88 : 0.1).translate(0, 0.55, -0.42)
    })
  }
  return facing(
    model(1.7, [
      crag(0.62, 5, {
        ...REEF,
        cracks: 2,
        at: [0, 0.1, 0],
        size: [1.2, 0.42, 1.1],
      }),
      ...valve(1),
      ...valve(-1),
      blob(
        0.17,
        1,
        0,
        { color: '#d9c6e8', top: '#ffffff', glow: 0.4, at: [0, 0.76, 0.08] },
        5,
      ),
      ...branchCoral(
        [0.62, 0.2, 0.42],
        0.5,
        { color: '#c7477e', top: '#ffb0c0' },
        2,
      ),
      ...branchCoral(
        [-0.66, 0.18, 0.3],
        0.38,
        { color: '#d0873a', top: '#ffdc8a' },
        5,
      ),
      ...rubble(REEF, 8, 0.8),
    ]),
  )
}

const branchCoral = (
  [x, y, z]: At,
  h: number,
  p: Paint,
  seed: number,
): BufferGeometry[] =>
  ring(6, 1, seed).flatMap(([dx, dz], i) => {
    const long = h * (0.7 + hash(i, seed) * 0.5)
    const tip: At = [x + dx * long * 0.55, y + long, z + dz * long * 0.55]
    return [
      limb(
        [
          [x, y - 0.05, z],
          [x + dx * long * 0.4, y + long * 0.45, z + dz * long * 0.4],
          tip,
        ],
        0.055,
        0.03,
        p,
      ),
      limb(
        [
          [x + dx * long * 0.4, y + long * 0.45, z + dz * long * 0.4],
          [x + dx * long * 0.75, y + long * 0.6, z + dz * long * 0.6],
          [x + dx * long * 0.85, y + long * 0.85, z + dz * long * 0.75],
        ],
        0.038,
        0.024,
        p,
      ),
      blob(0.036, 1, 0, { color: p.top ?? p.color, at: tip }, 2),
    ]
  })

/** Une ancre fichée dans le récif, un coffre entrouvert à son pied. */
export const sunkenAnchor = () => {
  const iron = { color: '#4a4038', top: '#a08468' }
  const wood = { color: '#5a3d2a', top: '#a87a50' }
  const gold = { color: '#d99a2b', top: '#ffe58a', glow: 0.25 }
  const anchor = [
    limb(
      [
        [0, 0, 0],
        [0, 0.8, 0],
        [0, 1.62, 0],
      ],
      0.075,
      0.06,
      iron,
    ),
    limb(
      [
        [-0.62, 0.5, 0],
        [-0.36, 0.1, 0],
        [0, -0.02, 0],
        [0.36, 0.1, 0],
        [0.62, 0.5, 0],
      ],
      0.08,
      0.08,
      iron,
    ),
    ...[-1, 1].map((s) =>
      cone(0.15, 0.32, 4, {
        ...iron,
        flat: true,
        at: [s * 0.64, 0.6, 0],
        turn: [0, 0, s * 0.45],
        size: [1, 1, 0.45],
      }),
    ),
    drum(0.055, 0.055, 0.9, 14, {
      ...wood,
      at: [0, 1.36, 0],
      turn: [0, 0, Math.PI / 2],
    }),
    torus(0.15, 0.035, { ...iron, at: [0, 1.78, 0] }),
  ].map((g) => g.rotateZ(0.24).rotateX(-0.12).translate(0.1, 0.28, -0.2))
  const chest = [
    ...[0, 1].map((i) =>
      plank(0.56, 0.15, 0.36, i, { ...wood, at: [0, 0.09 + i * 0.15, 0] }),
    ),
    ...[-0.24, 0, 0.24].map((x) =>
      box(0.05, 0.33, 0.39, { ...iron, at: [x, 0.17, 0] }),
    ),
    ...Array.from({ length: 16 }, (_, i) =>
      drum(0.05, 0.05, 0.016, 12, {
        ...gold,
        at: [
          (hash(i, 1) - 0.5) * 0.42,
          0.33 + hash(i, 2) * 0.06,
          (hash(i, 3) - 0.5) * 0.25,
        ],
        turn: [hash(i, 4) * 0.9, 0, hash(i, 5) * 0.9],
      }),
    ),
    ...[0, 1, 2].map((i) =>
      plank(0.56, 0.05, 0.15, i + 4, {
        ...wood,
        at: [0, 0.36 + Math.sin(i * 0.9 + 0.3) * 0.1, -0.19 - i * 0.05],
        turn: [-1.2 + i * 0.5, 0, 0],
      }),
    ),
    blob(0.04, 1, 0, { ...gold, at: [0, 0.27, 0.2] }, 2),
  ].map((g) => g.rotateY(0.35).translate(-0.4, 0.2, 0.42))
  return facing(
    model(2.1, [
      crag(0.6, 9, {
        ...REEF,
        cracks: 3,
        at: [0, 0.12, -0.05],
        size: [1.2, 0.45, 1.1],
      }),
      ...anchor,
      // La chaîne, maillon par maillon.
      ...Array.from({ length: 19 }, (_, i) =>
        torus(0.055, 0.018, {
          ...iron,
          at: [
            0.02 + i * 0.045,
            1.95 - i * 0.025 - (i / 8) ** 2 * 0.3,
            -0.35 + i * 0.045,
          ],
          turn: [i % 2 ? 1.5 : 0, 0.6, 0.6],
        }),
      ),
      ...chest,
      ...branchCoral(
        [0.5, 0.25, 0.42],
        0.46,
        { color: '#8a48b8', top: '#e8b8ff' },
        3,
      ),
      ...Array.from({ length: 9 }, (_, i) =>
        blade(
          [0.45 + hash(i, 1) * 0.3, 0.15, -0.35],
          [
            0.5 + hash(i, 1) * 0.5,
            0.8 + hash(i, 2) * 0.5,
            -0.4 + hash(i, 3) * 0.3,
          ],
          0.11,
          { color: '#1f6f5c', top: '#9fdc82' },
        ),
      ),
      ...rubble(REEF, 8, 0.8),
    ]),
  )
}

// ── Tempête ──────────────────────────────────────────────────────────────────

const SLATE = { color: '#424b59', top: '#aab6c1' }
const VOLT = { color: '#3fa4ff', top: '#e6fbff', glow: 0.85 }

/** Un bloc d'ardoise fendu par la foudre, l'éclair encore dedans. */
export const thunderstone = () =>
  facing(
    model(2.1, [
      crag(0.68, 5, {
        ...SLATE,
        cracks: 6,
        seam: { color: '#7fd0ff', glow: 0.9 },
        at: [-0.1, 0.72, 0],
        size: [0.9, 1.5, 0.8],
        turn: [0, 0, 0.12],
      }),
      crag(0.4, 8, {
        ...SLATE,
        cracks: 4,
        seam: { color: '#7fd0ff', glow: 0.8 },
        at: [0.48, 0.42, 0.12],
        size: [0.85, 1.4, 0.8],
        turn: [0, 0, -0.25],
      }),
      crag(0.26, 11, { ...SLATE, at: [-0.55, 0.25, 0.4] }),
      // Des cristaux de fulgurite ont poussé dans la plaie.
      ...[
        [0.12, 0.3, 0.5, 0.6, -0.35],
        [0.28, 0.24, 0.56, 0.42, -0.7],
        [-0.12, 0.22, 0.6, 0.38, 0.3],
      ].map(([x, y, z, h, lean]) =>
        cone(0.07, h, 5, {
          ...VOLT,
          flat: true,
          at: [x, y + h / 2, z],
          turn: [0.3, 0, lean],
        }),
      ),
      ...tuft(0.7, 0.4, { color: '#4a6257', top: '#a3b39a' }),
      ...tuft(-0.72, -0.05, { color: '#4a6257', top: '#a3b39a' }),
      ...rubble(SLATE, 10, 0.8),
    ]),
  )

/** Une épave de cerf-volant à orage : la machine d'un savant, sa bobine. */
export const stormCoil = () => {
  const brass = { color: '#8f6a34', top: '#ecca82' }
  const copper = { color: '#a8542f', top: '#f0a578' }
  const wood = { color: '#4a382e', top: '#96765a' }
  return facing(
    model(2.3, [
      hewn(1.15, 0.2, 1.05, 4, { ...SLATE, at: [0, 0.2, 0] }),
      ...[-0.44, 0.44].flatMap((x) =>
        [-0.38, 0.38].map((z) =>
          plank(0.12, 0.34, 0.12, 3, { ...wood, at: [x, 0.44, z] }),
        ),
      ),
      plank(1.05, 0.09, 0.92, 5, { ...wood, at: [0, 0.62, 0] }),
      drum(0.36, 0.4, 0.12, 28, { ...brass, at: [0, 0.72, 0] }),
      // Le bobinage, spire par spire.
      drum(0.2, 0.2, 1, 24, { color: '#2b2f38', at: [0, 1.25, 0] }),
      ...Array.from({ length: 13 }, (_, i) =>
        torus(0.225 - i * 0.004, 0.03, {
          ...copper,
          at: [0, 0.83 + i * 0.066, 0],
          turn: [Math.PI / 2, 0, 0],
        }),
      ),
      torus(0.3, 0.1, {
        ...brass,
        at: [0, 1.82, 0],
        turn: [Math.PI / 2, 0, 0],
      }),
      blob(0.13, 1, 0, { ...VOLT, at: [0, 2.0, 0] }, 4),
      // Des arcs qui sautent vers les bornes.
      ...[-1, 1].flatMap((s) => [
        limb(
          [
            [s * 0.35, 1.85, 0.05],
            [s * 0.5, 1.7, 0.12],
            [s * 0.44, 1.5, 0.08],
            [s * 0.6, 1.28, 0.15],
          ],
          0.016,
          0.012,
          VOLT,
        ),
        drum(0.03, 0.03, 0.5, 10, { ...brass, at: [s * 0.6, 0.92, 0.15] }),
        blob(0.075, 1, 0, { ...brass, at: [s * 0.6, 1.21, 0.15] }, 3),
        drum(0.085, 0.1, 0.12, 14, {
          color: '#e9e4da',
          top: '#ffffff',
          at: [s * 0.6, 0.72, 0.15],
        }),
      ]),
      // Un cadran et une manivelle.
      drum(0.13, 0.13, 0.05, 22, {
        ...brass,
        at: [0, 0.48, 0.47],
        turn: [Math.PI / 2, 0, 0],
      }),
      drum(0.1, 0.1, 0.06, 22, {
        color: '#f4efe0',
        at: [0, 0.48, 0.475],
        turn: [Math.PI / 2, 0, 0],
      }),
      box(0.015, 0.09, 0.02, {
        color: '#b03a2e',
        at: [0.02, 0.5, 0.51],
        turn: [0, 0, -0.6],
      }),
      limb(
        [
          [0.5, 0.45, 0.4],
          [0.68, 0.42, 0.45],
          [0.7, 0.3, 0.6],
          [0.82, 0.16, 0.5],
        ],
        0.03,
        0.03,
        { color: '#23262e', top: '#5a616c' },
      ),
      ...rubble(SLATE, 7, 0.82),
      ...tuft(-0.66, 0.45, { color: '#4a6257', top: '#a3b39a' }),
    ]),
  )
}

// ── Sanctuaire ───────────────────────────────────────────────────────────────

const TEMPLE = { color: '#7f8179', top: '#d9dacb' }
const RED = { color: '#a82f28', top: '#ec6a4c' }

/** Un petit autel de bois rouge sous son toit de tuiles, une cloche dedans. */
export const bellShrine = () => {
  const bronze = { color: '#4f6a4c', top: '#c2b26a' }
  return facing(
    model(2.4, [
      hewn(1.25, 0.18, 1.2, 4, { ...TEMPLE, at: [0, 0.2, 0] }),
      hewn(1.0, 0.14, 0.95, 7, { ...TEMPLE, at: [0, 0.36, 0] }),
      ...[-0.36, 0.36].flatMap((x) =>
        [-0.34, 0.34].flatMap((z) => [
          drum(0.055, 0.065, 1.15, 16, { ...RED, at: [x, 1, z] }),
          drum(0.085, 0.09, 0.08, 16, { color: '#26272d', at: [x, 0.46, z] }),
        ]),
      ),
      ...[-0.34, 0.34].flatMap((k) => [
        plank(0.95, 0.075, 0.075, 3, { ...RED, at: [0, 1.42, k] }),
        plank(0.075, 0.075, 0.95, 4, { ...RED, at: [k, 1.5, 0] }),
      ]),
      // La cloche : un corps évasé, ses filets, ses boutons.
      bole(
        [
          [0, 0.72, 0],
          [0, 0.98, 0],
          [0, 1.28, 0],
        ],
        {
          sides: 40,
          rings: 18,
          radius: (t) => 0.235 - t * 0.05 - Math.max(0, t - 0.75) ** 2 * 1.6,
          shade: (t) =>
            Math.abs(t - 0.2) < 0.03 || Math.abs(t - 0.6) < 0.03 ? 0.7 : 1,
        },
        bronze,
      ),
      ...ring(12, 0.2).map(([x, z]) =>
        blob(0.02, 1, 0, { ...bronze, at: [x, 1.13, z] }, 1),
      ),
      drum(0.03, 0.03, 0.18, 8, { color: '#c9a85c', at: [0, 1.36, 0] }),
      // Le bélier de bois, sur ses cordes.
      ...[-0.05, 0.12].map((x) =>
        drum(0.01, 0.01, 0.5, 5, {
          color: '#c9a85c',
          at: [x + 0.42, 1.2, 0.44],
        }),
      ),
      drum(0.055, 0.055, 0.55, 14, {
        color: '#8a5f3e',
        top: '#d0a068',
        at: [0.45, 0.94, 0.44],
        turn: [0, 0, Math.PI / 2],
      }),
      ...eaves(1.55, 1.56, 0.42),
      drum(0.18, 0.24, 0.12, 4, {
        color: '#34495a',
        top: '#7f9cab',
        flat: true,
        at: [0, 2.0, 0],
        turn: [0, Math.PI / 4, 0],
      }),
      blob(
        0.08,
        1,
        0,
        {
          color: '#c98a24',
          top: '#ffe08a',
          at: [0, 2.13, 0],
          size: [1, 1.3, 1],
        },
        3,
      ),
      ...moss([-0.5, 0.32, 0.5], 0.14, 3),
      ...tuft(0.68, 0.45),
      ...petals([-0.6, 0.16, 0.62], 0.08, '#ffc4d4', '#ffd75e'),
      ...rubble(TEMPLE, 6, 0.84),
    ]),
  )
}

/** Un vieux pin en bonsaï, accroché à son rocher ceint d'une corde. */
export const sacredPine = () => {
  const bark = { color: '#4a332c', top: '#94694f' }
  const pad = (x: number, y: number, z: number, r: number, seed: number) =>
    foliage(r, seed, 0.1, {
      color: '#1f5240',
      top: '#8fc268',
      at: [x, y, z],
      size: [1.35, 0.5, 1.2],
    })
  return facing(
    model(2.3, [
      crag(0.68, 7, {
        ...TEMPLE,
        cracks: 4,
        at: [0, 0.42, 0],
        size: [1.1, 0.95, 1],
      }),
      crag(0.28, 12, { ...TEMPLE, at: [0.62, 0.2, 0.35] }),
      // La corde tressée et ses papiers.
      ...[0, 1].map((k) =>
        limb(
          Array.from({ length: 25 }, (_, i): At => {
            const a = (i / 24) * TAU
            const wind = a * 14 + k * Math.PI
            return [
              Math.sin(a) * (0.73 + Math.cos(wind) * 0.025),
              0.56 + Math.sin(wind) * 0.03 + Math.cos(a) * -0.03,
              Math.cos(a) * (0.68 + Math.cos(wind) * 0.025),
            ]
          }),
          0.04,
          0.04,
          { color: '#c9a85c', top: '#f8e8b0' },
        ),
      ),
      ...[-0.55, 0, 0.55].flatMap((a) =>
        [0, 1, 2].map((i) =>
          box(0.1, 0.1, 0.012, {
            color: '#ffffff',
            at: [
              Math.sin(a) * 0.76 + (i % 2) * 0.045,
              0.44 - i * 0.085,
              Math.cos(a) * 0.72,
            ],
            turn: [0, a, 0.3],
          }),
        ),
      ),
      limb(
        [
          [0, 0.85, 0],
          [0.24, 1.15, 0.05],
          [-0.08, 1.45, 0.02],
          [0.16, 1.85, 0],
        ],
        0.13,
        0.05,
        bark,
      ),
      ...[
        [0.2, 1.15, 0.62, 1.3],
        [-0.05, 1.42, -0.62, 1.55],
        [0.05, 1.62, 0.5, 1.8],
      ].map(([x, y, tx, ty]) =>
        limb(
          [
            [x, y, 0.03],
            [(x + tx) / 2, y + 0.02, 0.08],
            [tx, ty, 0.06],
          ],
          0.055,
          0.025,
          bark,
        ),
      ),
      ...ring(5, 0.2).map(([x, z]) =>
        limb(
          [
            [x * 0.3, 1.0, z * 0.3],
            [x * 1.2, 0.95, z * 1.2],
            [x * 2.3, 0.62, z * 2.3],
          ],
          0.05,
          0.02,
          bark,
        ),
      ),
      pad(0.66, 1.4, 0.06, 0.27, 2),
      pad(-0.64, 1.64, 0.06, 0.3, 4),
      pad(0.5, 1.88, 0.06, 0.24, 6),
      pad(0.12, 2.08, 0, 0.3, 8),
      ...moss([-0.3, 0.98, 0.3], 0.18, 3),
      ...tuft(-0.68, 0.42),
      ...rubble(TEMPLE, 7, 0.82),
    ]),
  )
}

// ── Trône ────────────────────────────────────────────────────────────────────

const MARBLE = { color: '#bdb5cc', top: '#ffffff' }
const GOLD = { color: '#c98a24', top: '#ffe593', glow: 0.14 }

/** Une sphère armillaire d'or, son étoile au centre. */
export const armillary = () => {
  const y = 1.45
  return facing(
    model(2.3, [
      hewn(1.05, 0.2, 1.05, 5, { ...MARBLE, at: [0, 0.2, 0] }),
      drum(0.36, 0.42, 0.14, 32, { ...MARBLE, at: [0, 0.36, 0] }),
      drum(0.13, 0.22, 0.3, 28, { ...GOLD, at: [0, 0.55, 0] }),
      drum(0.2, 0.1, 0.12, 28, { ...GOLD, at: [0, 0.74, 0] }),
      // Le berceau qui porte les anneaux.
      ...[-1, 1].map((s) =>
        limb(
          [
            [0, 0.78, 0],
            [s * 0.42, 0.86, 0],
            [s * 0.68, 1.15, 0],
            [s * 0.7, y, 0],
          ],
          0.045,
          0.035,
          GOLD,
        ),
      ),
      torus(0.66, 0.035, { ...GOLD, at: [0, y, 0] }),
      torus(0.6, 0.03, {
        ...GOLD,
        at: [0, y, 0],
        turn: [Math.PI / 2 - 0.4, 0, 0],
      }),
      torus(0.52, 0.028, { ...GOLD, at: [0, y, 0], turn: [0.3, 1.1, 0] }),
      torus(0.44, 0.024, { ...GOLD, at: [0, y, 0], turn: [1.1, 0.5, 0.6] }),
      // Les graduations de l'équateur.
      ...ring(24, 0.6).map(([x, z, a]) =>
        box(0.05, 0.016, 0.016, {
          color: '#6b4a1c',
          at: [x, 0, z],
          turn: [0, -a, 0],
        })
          .rotateX(-0.4)
          .translate(0, y, 0),
      ),
      drum(0.016, 0.016, 1.5, 8, {
        ...GOLD,
        at: [0, y, 0],
        turn: [0.4, 0, 0.2],
      }),
      blob(
        0.19,
        1,
        0,
        { color: '#ffb23d', top: '#fff6cf', glow: 0.8, at: [0, y, 0] },
        5,
      ),
      ...[
        [0.44, 0.12, 0.1, '#7f6cf0', '#d9ccff'],
        [-0.3, -0.24, 0.26, '#3fa4d0', '#c9f4ff'],
        [0.05, 0.36, 0.28, '#e0567f', '#ffd0dc'],
      ].map(([dx, dy, dz, color, top]) =>
        blob(
          0.062,
          1,
          0,
          {
            color: color as string,
            top: top as string,
            glow: 0.25,
            at: [dx as number, y + (dy as number), dz as number],
          },
          3,
        ),
      ),
      ...rubble(MARBLE, 6, 0.8),
    ]),
  )
}

/** Un autel ailé : la stèle, son bouclier, et deux ailes déployées. */
export const wingedStele = () =>
  facing(
    model(2.3, [
      hewn(1.15, 0.2, 0.86, 3, { ...MARBLE, at: [0, 0.2, 0] }),
      hewn(0.82, 0.16, 0.62, 6, { ...MARBLE, at: [0, 0.38, 0] }),
      hewn(0.5, 1.1, 0.34, 9, { ...MARBLE, at: [0, 1, 0] }),
      box(0.56, 0.07, 0.4, { ...GOLD, at: [0, 0.52, 0] }),
      box(0.58, 0.08, 0.42, { ...GOLD, at: [0, 1.56, 0] }),
      hewn(0.42, 0.14, 0.3, 11, { ...MARBLE, at: [0, 1.67, 0] }),
      ...wing(1, 0.95).map((g) => g.translate(0.13, 0.86, -0.12)),
      ...wing(-1, 0.95).map((g) => g.translate(-0.13, 0.86, -0.12)),
      // Le bouclier, frappé d'un soleil.
      drum(0.27, 0.27, 0.07, 36, {
        ...GOLD,
        at: [0, 1.08, 0.2],
        turn: [Math.PI / 2, 0, 0],
      }),
      drum(0.22, 0.22, 0.09, 36, {
        color: '#4a3a9c',
        top: '#9f8cf0',
        at: [0, 1.08, 0.2],
        turn: [Math.PI / 2, 0, 0],
      }),
      ...ring(10, 0.12).map(([x, z, a]) =>
        cone(0.022, 0.1, 5, {
          ...GOLD,
          at: [x, 1.08 + z, 0.255],
          turn: [0, 0, a - Math.PI / 2],
        }),
      ),
      blob(0.07, 1, 0, { ...GOLD, at: [0, 1.08, 0.25], size: [1, 1, 0.6] }, 3),
      // La flamme au sommet.
      drum(0.17, 0.09, 0.12, 22, { ...GOLD, at: [0, 1.8, 0] }),
      blob(0.13, 2, 0.08, {
        color: '#ffb23d',
        top: '#fff6cf',
        glow: 0.9,
        at: [0, 1.97, 0],
        size: [1, 1.5, 1],
      }),
      ...tuft(0.66, 0.42, { color: '#7aa860', top: '#e6f09c' }),
      ...tuft(-0.68, 0.36, { color: '#7aa860', top: '#e6f09c' }),
      ...rubble(MARBLE, 7, 0.8),
    ]),
  )
