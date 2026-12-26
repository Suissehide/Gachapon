// Les bêtes des contrées tardives. Même contrat que `life.ts` : une pose par
// copie et par instant, sans état.
import {
  type Actor,
  fade,
  follow,
  fract,
  once,
  ripple,
  smooth,
  spotsOf,
  TAU,
  type World,
} from './life.ts'
import { blade, blob, cone, drum, limb } from './modeling.ts'
import { hash } from './noise.ts'
import { fish } from './props/abyss.ts'
import { ring } from './props/shared.ts'
import { isle } from './props/throne.ts'
import { LIQUID_TOP } from './terrain.ts'

// ── Forêt : des cerfs qui broutent ───────────────────────────────────────────

const COAT = { color: '#8a5330', top: '#c98a52' }
const CREAM = { color: '#e0c9a0', top: '#fff4dc' }

const stagBody = () => [
  blob(0.2, 2, 0.02, { ...COAT, at: [0, 0.52, 0], size: [0.82, 0.9, 1.6] }, 4),
  blob(0.17, 2, 0, { ...CREAM, at: [0, 0.46, 0], size: [0.72, 0.8, 1.55] }, 3),
  blob(
    0.07,
    1,
    0,
    { ...CREAM, at: [0, 0.58, -0.31], size: [0.8, 1.2, 0.7] },
    2,
  ),
  ...[-1, 1].flatMap((s) =>
    [-0.2, 0.2].flatMap((z) => [
      limb(
        [
          [s * 0.085, 0.45, z],
          [s * 0.09, 0.24, z + (z > 0 ? 0.015 : -0.03)],
          [s * 0.09, 0.02, z],
        ],
        0.05,
        0.02,
        COAT,
      ),
      drum(0.024, 0.028, 0.045, 8, {
        color: '#2b1d16',
        at: [s * 0.09, 0.015, z + 0.006],
      }),
    ]),
  ),
  // Les mouchetures du dos.
  ...Array.from({ length: 12 }, (_, i) =>
    blob(
      0.014,
      1,
      0,
      {
        ...CREAM,
        at: [
          (i % 2 ? 1 : -1) * (0.08 + (i % 3) * 0.03),
          0.67 - (i % 3) * 0.03,
          -0.22 + i * 0.036,
        ],
      },
      1,
    ),
  ),
]

/** L'encolure, la tête et les bois : ils pivotent ensemble pour brouter. */
const stagHead = () => [
  limb(
    [
      [0, 0, 0],
      [0, 0.17, 0.1],
      [0, 0.32, 0.15],
    ],
    0.1,
    0.06,
    COAT,
  ),
  blob(0.075, 1, 0, { ...COAT, at: [0, 0.36, 0.19], size: [0.9, 0.9, 1.2] }, 3),
  blob(
    0.045,
    1,
    0,
    { ...COAT, at: [0, 0.325, 0.28], size: [0.9, 0.85, 1.4] },
    3,
  ),
  blob(0.018, 1, 0, { color: '#20150f', at: [0, 0.335, 0.34] }, 2),
  ...[-1, 1].flatMap((s) => [
    blob(0.014, 1, 0, { color: '#17100c', at: [s * 0.062, 0.375, 0.225] }, 2),
    blade([s * 0.05, 0.4, 0.14], [s * 0.17, 0.45, 0.1], 0.07, COAT),
    limb(
      [
        [s * 0.03, 0.42, 0.16],
        [s * 0.11, 0.58, 0.1],
        [s * 0.1, 0.76, 0.15],
      ],
      0.017,
      0.006,
      { color: '#8a7355', top: '#efe0bd' },
    ),
    ...[0.5, 0.6, 0.68].map((y, i) =>
      limb(
        [
          [s * (0.08 + i * 0.012), y, 0.12],
          [s * (0.13 + i * 0.01), y + 0.05, 0.17],
          [s * (0.14 + i * 0.01), y + 0.11, 0.2],
        ],
        0.011,
        0.004,
        { color: '#8a7355', top: '#efe0bd' },
      ),
    ),
  ]),
]

export const deer = (world: World): Actor[] => {
  const spots = spotsOf(world, 3, false, { near: 1.4, far: 5, height: 1.2 })
  const stand = (i: number, t: number) => {
    const [x, z] = spots[i]
    const yaw = -0.5 + hash(i, 7) * 2.4 + Math.sin(t * 0.09 + i) * 0.3
    return { x, z, yaw, y: world.ground(x, z) }
  }
  return [
    {
      id: 'deer',
      count: spots.length,
      parts: [{ geometry: once('deer', stagBody) }],
      pose: (i, t, out) => {
        Object.assign(out, stand(i, t))
        out.size = 1.25
      },
    },
    {
      id: 'deer-head',
      count: spots.length,
      parts: [{ geometry: once('deer-head', stagHead) }],
      pose: (i, t, out) => {
        const at = stand(i, t)
        // Il broute, relève la tête, écoute, puis recommence.
        const wary = smooth(-0.25, 0.35, Math.sin(t * 0.42 + i * 2.1))
        out.yaw = at.yaw + wary * Math.sin(t * 0.8 + i) * 0.35
        out.pitch = (1 - wary) * 1.35 + Math.sin(t * 5 + i) * 0.03 * (1 - wary)
        out.x = at.x + Math.sin(at.yaw) * 0.26 * 1.25
        out.z = at.z + Math.cos(at.yaw) * 0.26 * 1.25
        out.y = at.y + 0.56 * 1.25
        out.size = 1.25
      },
    },
  ]
}

// ── Marais : grenouilles et libellules ───────────────────────────────────────

const frog = () => {
  const skin = { color: '#3f7a2c', top: '#b2d94e' }
  return [
    blob(0.13, 2, 0.02, { ...skin, at: [0, 0.1, 0], size: [1, 0.72, 1.25] }, 4),
    blob(
      0.115,
      1,
      0,
      {
        color: '#e3dc9a',
        top: '#f8f3c4',
        at: [0, 0.075, 0.045],
        size: [0.95, 0.6, 1.1],
      },
      3,
    ),
    ...[-1, 1].flatMap((s) => [
      blob(0.042, 1, 0, { ...skin, at: [s * 0.07, 0.19, 0.075] }, 3),
      blob(0.03, 1, 0, { color: '#ffd54a', at: [s * 0.085, 0.195, 0.095] }, 2),
      blob(
        0.017,
        1,
        0,
        {
          color: '#15151c',
          at: [s * 0.098, 0.197, 0.115],
          size: [1.3, 0.8, 0.8],
        },
        2,
      ),
      blob(
        0.075,
        1,
        0,
        { ...skin, at: [s * 0.13, 0.06, -0.07], size: [0.7, 0.75, 1.4] },
        3,
      ),
      limb(
        [
          [s * 0.1, 0.08, 0.09],
          [s * 0.17, 0.05, 0.12],
          [s * 0.17, 0.005, 0.17],
        ],
        0.028,
        0.016,
        skin,
      ),
      ...[-0.03, 0, 0.03].flatMap((k) => [
        blob(0.013, 1, 0, { ...skin, at: [s * 0.17 + k, 0.008, 0.2] }, 1),
        blob(0.014, 1, 0, { ...skin, at: [s * 0.18 + k, 0.008, 0.05] }, 1),
      ]),
    ]),
  ]
}

/** Des grenouilles assises au bord, qui sautent sur place de temps en temps. */
export const frogs = (world: World): Actor[] => {
  const spots = spotsOf(world, 6, false, { near: 0.9, far: 4, height: 0.4 })
  return [
    {
      id: 'frog',
      count: spots.length,
      parts: [{ geometry: once('frog', frog) }],
      pose: (i, t, out) => {
        const beat = 5 + hash(i, 1) * 4
        const lap = t / beat + hash(i, 2)
        const [turn, u] = [Math.floor(lap), fract(lap) * beat]
        const hop = Math.min(1, u / 0.55)
        const [x, z] = spots[i]
        // D'un appui à l'autre, à faible distance.
        const at = (k: number) => hash(i, k, 3) * TAU
        const [from, to] = [at(turn), at(turn + 1)]
        const place = (a: number) => [Math.cos(a) * 0.35, Math.sin(a) * 0.35]
        const [ax, az] = place(from)
        const [bx, bz] = place(to)
        out.x = x + ax + (bx - ax) * hop
        out.z = z + az + (bz - az) * hop
        out.y = world.ground(out.x, out.z) + Math.sin(hop * Math.PI) * 0.42
        out.yaw = Math.atan2(bx - ax, bz - az)
        out.pitch = hop < 1 ? (hop - 0.5) * 1.1 : 0
        // Au repos, la gorge palpite.
        out.size = 1.35 * (1 + (hop < 1 ? 0 : Math.sin(t * 9 + i) * 0.015))
      },
    },
  ]
}

const dragonfly = () => [
  blob(
    0.03,
    1,
    0,
    { color: '#1c6f8a', top: '#6fe0e6', at: [0, 0, 0.03], size: [1, 1, 1.5] },
    3,
  ),
  limb(
    [
      [0, 0, 0],
      [0, 0.008, -0.13],
      [0, -0.004, -0.28],
    ],
    0.016,
    0.009,
    { color: '#1c6f8a', top: '#8ff0e0' },
    7,
  ),
  ...[-1, 1].map((s) =>
    blob(
      0.019,
      1,
      0,
      { color: '#8a2f4a', top: '#ff9a9a', at: [s * 0.018, 0.01, 0.085] },
      2,
    ),
  ),
]

export const dragonflies = (world: World): Actor[] => {
  const spots = spotsOf(world, 6, true, { near: 0.8, far: 4 })
  const wings = (side: 1 | -1) => () =>
    [-0.02, 0.04].flatMap((z, i) => [
      blade([0, 0.015, z], [side * 0.26, 0.02, z + 0.05 - i * 0.02], 0.075, {
        color: '#d9f6ff',
        glow: 0.25,
      }),
      blade(
        [side * 0.2, 0.024, z + 0.03],
        [side * 0.25, 0.026, z + 0.04],
        0.02,
        {
          color: '#1f4a5c',
        },
      ),
    ])
  return [
    {
      id: 'dragonfly',
      count: spots.length,
      parts: [
        { geometry: once('dragonfly', dragonfly) },
        ...([1, -1] as const).map((side) => ({
          geometry: once(`dragonfly-wing${side}`, wings(side)),
          wing: side,
        })),
      ],
      pose: (i, t, out) => {
        const [x, z] = spots[i]
        // Il file d'un point à l'autre, puis se tient immobile.
        const lap = t / 2.4 + hash(i, 1) * 5
        const turn = Math.floor(lap)
        const u = smooth(0, 0.28, fract(lap))
        const spot = (k: number) => [
          (hash(i, k, 4) - 0.5) * 1.6,
          (hash(i, k, 5) - 0.5) * 1.6,
          hash(i, k, 6) * 0.45,
        ]
        const [a, b] = [spot(turn), spot(turn + 1)]
        out.x = x + a[0] + (b[0] - a[0]) * u
        out.z = z + a[1] + (b[1] - a[1]) * u
        out.y = 0.05 + a[2] + (b[2] - a[2]) * u + Math.sin(t * 3 + i) * 0.02
        out.yaw = Math.atan2(b[0] - a[0], b[1] - a[1])
        out.flap = Math.sin(t * 38 + i) * 0.4
        out.size = 1.3
      },
    },
  ]
}

// ── Abysses : méduses et bancs de poissons ───────────────────────────────────

const jelly = (color: string, top: string) => () => [
  blob(
    0.24,
    1,
    0,
    { color, top, glow: 0.45, at: [0, 0.32, 0], size: [1, 0.78, 1] },
    5,
  ),
  drum(0.235, 0.2, 0.07, 26, {
    color,
    top: color,
    glow: 0.35,
    at: [0, 0.23, 0],
  }),
  ...ring(8, 0.16).map(([x, z], i) =>
    blob(0.035, i, 0, { color: '#fff2ff', glow: 0.6, at: [x, 0.42, z] }, 1),
  ),
  // Les tentacules fins, et quatre bras froncés au centre.
  ...ring(11, 0.18).map(([x, z], i) =>
    limb(
      [
        [x, 0.2, z],
        [x * 1.15 + Math.sin(i * 3) * 0.04, -0.05, z * 1.15],
        [x * 0.9, -0.3, z * 0.9 + Math.cos(i * 2) * 0.05],
        [x * 1.05, -0.5 - (i % 3) * 0.08, z * 1.05],
      ],
      0.012,
      0.004,
      { color, top, glow: 0.4 },
    ),
  ),
  ...ring(4, 0.06).map(([x, z], i) =>
    limb(
      [
        [x, 0.22, z],
        [x * 1.6, 0.02, z * 0.6],
        [x * 0.6, -0.18, z * 1.6],
        [x * 1.4, -0.36, z],
      ],
      0.045,
      0.012,
      { color: top, glow: 0.35, top: i % 2 ? color : top },
    ),
  ),
]

export const jellyfish = (world: World): Actor[] => {
  const spots = spotsOf(world, 8, true, { near: 1, far: 6, height: 1.6 })
  const tints = [
    ['#8a5ae0', '#f0c9ff'],
    ['#e0568f', '#ffd6de'],
  ]
  return tints.map(([color, top], k) => ({
    id: `jelly-${k}`,
    count: Math.floor((spots.length + 1 - k) / 2),
    veiled: true,
    parts: [{ geometry: once(`jelly-${k}`, jelly(color, top)) }],
    pose: (i, t, out) => {
      const s = i * 2 + k
      const [x, z] = spots[s]
      // Chaque battement la pousse vers le haut ; elle redescend en planant.
      const beat = Math.sin(t * 1.6 + s * 1.9)
      out.x = x + Math.sin(t * 0.13 + s) * 0.35
      out.z = z + Math.cos(t * 0.11 + s * 2) * 0.35
      out.y = 0.55 + Math.sin(t * 0.4 + s * 1.3) * 0.45 + beat * 0.05
      out.yaw = t * 0.1 + s
      out.roll = Math.sin(t * 0.5 + s) * 0.14
      out.size = (1 + hash(s, 2) * 0.5) * (1 + beat * 0.035)
      out.veil = 0.92
    },
  }))
}

/** Des bancs qui longent le fond de l'écran, d'un bord à l'autre. */
export const shoals = ({ reach }: World): Actor[] =>
  [
    ['#2f7fd0', '#a5e6ff'],
    ['#e08a2e', '#ffe9a0'],
  ].map(([color, top], k) => ({
    id: `shoal-${k}`,
    count: 11,
    parts: [{ geometry: once(`shoal-${k}`, () => [fish(color, top)]) }],
    pose: (i, t, out) => {
      const way = k ? -1 : 1
      const u = fract(t / (34 + k * 9) + k * 0.4)
      const along = (u - 0.5) * 40 * way + (hash(i, k) - 0.5) * 2.6
      const weave = Math.sin(along * 0.35 + k) * 0.9
      const away =
        (k ? -1 : 1) * (reach + 2.4) + weave + (hash(i, k, 2) - 0.5) * 1.5
      out.x = (along + away) * Math.SQRT1_2
      out.z = (along - away) * Math.SQRT1_2
      out.y = 0.9 + hash(i, k, 3) * 0.9 + Math.sin(t * 0.8 + i) * 0.08
      out.yaw =
        (way > 0 ? Math.PI / 4 : (-3 * Math.PI) / 4) +
        Math.cos(along * 0.35 + k) * 0.3 +
        Math.sin(t * 10 + i * 2) * 0.14
      out.size = (1.05 + hash(i, k, 4) * 0.4) * fade(u, 0.05)
    },
  }))

// ── Sanctuaire : les carpes de l'étang ───────────────────────────────────────

const carp = (body: string, patch: string) => () => [
  blob(0.13, 1, 0, { color: body, top: body, size: [0.72, 0.55, 1.9] }, 4),
  ...[
    [0.01, 0.12, 0.8],
    [-0.02, -0.06, 1],
    [0.02, -0.2, 0.6],
  ].map(([x, z, r]) =>
    blob(
      0.07 * r,
      1,
      0.08,
      { color: patch, at: [x, 0.043, z], size: [1.1, 0.5, 1.3] },
      3,
    ),
  ),
  ...[-1, 1].flatMap((s) => [
    blade([s * 0.07, 0, 0.1], [s * 0.2, 0.01, 0.0], 0.1, { color: body }),
    blade([0, 0.01, -0.22], [s * 0.09, 0.015, -0.42], 0.1, { color: patch }),
    blob(0.013, 1, 0, { color: '#15151c', at: [s * 0.062, 0.03, 0.19] }, 1),
    limb(
      [
        [s * 0.03, 0, 0.24],
        [s * 0.05, 0, 0.27],
        [s * 0.06, -0.01, 0.29],
      ],
      0.005,
      0.003,
      { color: body },
    ),
  ]),
  blade([0, 0.05, 0.05], [0, 0.11, -0.13], 0.03, { color: patch }),
]

export const koi = ({ theme, reach }: World): Actor[] => {
  const course = theme.waters?.courses[0]
  if (!course) {
    return []
  }
  const path = follow(course, reach)
  const swim = (i: number, k: number, t: number) =>
    fract(0.3 + k * 0.11 + i * 0.045 + (t * 0.34) / path.length)
  const kinds = [
    ['#fdf6ee', '#e2532e'],
    ['#f2902e', '#fff2dc'],
    ['#fbeede', '#33333c'],
  ]
  return [
    ...kinds.map(
      ([body, patch], k): Actor => ({
        id: `koi-${k}`,
        count: 4,
        parts: [{ geometry: once(`koi-${k}`, carp(body, patch)) }],
        pose: (i, t, out) => {
          const u = swim(i, k, t)
          path.at(u, out, Math.sin(t * 0.45 + i * 2 + k) * 0.3)
          // Au ras de la surface, le dos à peine sorti.
          out.y = LIQUID_TOP + 0.015
          out.yaw += Math.sin(t * 4 + i * 2 + k) * 0.18
          out.size = 1.35 * fade(u, 0.03)
        },
      }),
    ),
    {
      id: 'wake',
      count: 6,
      parts: [ripple('wake', '#ffffff', 0.3)],
      pose: (i, t, out) => {
        const lap = t / 3 + i * 0.31
        const u = fract(lap)
        // L'onde naît où une carpe vient de passer.
        path.at(swim(i % 4, i % 3, Math.floor(lap) * 3 - i * 0.93), out)
        out.y = LIQUID_TOP + 0.02
        out.yaw = 0
        out.size = u < 0.5 ? 0.08 + u * 0.9 : 0
      },
    },
  ]
}

// ── Trône : des îles qui flottent sur les nuages ─────────────────────────────

export const isles = (world: World): Actor[] => {
  const spots = spotsOf(world, 7, true, { near: 1.5, far: 7, height: 1 })
  return [
    {
      id: 'isle',
      count: spots.length,
      parts: [{ geometry: once('isle', isle) }],
      pose: (i, t, out) => {
        const [x, z] = spots[i]
        out.x = x + Math.sin(t * 0.17 + i) * 0.25
        out.z = z + Math.cos(t * 0.14 + i * 2) * 0.25
        out.y = -0.05 + Math.sin(t * 0.6 + i * 1.9) * 0.18
        out.yaw = i * 2 + t * 0.06
        out.size = 0.75 + hash(i, 4) * 0.55
      },
    },
    {
      id: 'sunmote',
      count: 10,
      parts: [
        {
          geometry: once('sunmote', () =>
            ring(4, 1).flatMap(([, , a]) => [
              cone(0.02, 0.2, 4, {
                color: '#ffe593',
                glow: 0.9,
                at: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0],
                turn: [0, 0, a - Math.PI / 2],
              }),
            ]),
          ),
        },
      ],
      pose: (i, t, out) => {
        const u = fract(t * 0.09 + hash(i, 1))
        const a = hash(i, 2) * TAU
        const r = world.reach * (1.05 + hash(i, 3) * 0.6)
        out.x = Math.cos(a) * r
        out.z = Math.sin(a) * r
        out.y = 0.2 + u * 2.6
        out.yaw = -Math.PI / 4
        out.roll = t + i
        out.size = Math.sin(u * Math.PI) * (0.7 + Math.sin(t * 5 + i * 3) * 0.3)
      },
    },
  ]
}

// ── Forge : des salamandres qui se chauffent, puis filent ────────────────────

const salamander = () => {
  const skin = { color: '#2a2228', top: '#5d4a4c' }
  const hot = { color: '#ff7a1e', top: '#ffd66a', glow: 0.75 }
  return [
    limb(
      [
        [0.03, 0.07, 0.17],
        [-0.02, 0.08, 0],
        [0.03, 0.07, -0.17],
      ],
      0.062,
      0.055,
      skin,
    ),
    limb(
      [
        [0.03, 0.07, -0.16],
        [0.09, 0.06, -0.32],
        [-0.02, 0.06, -0.45],
        [0.03, 0.1, -0.56],
      ],
      0.05,
      0.012,
      skin,
    ),
    blob(
      0.075,
      1,
      0,
      { ...skin, at: [0.03, 0.09, 0.24], size: [1, 0.72, 1.25] },
      3,
    ),
    ...[-1, 1].flatMap((s) => [
      blob(0.017, 1, 0, { ...hot, at: [0.03 + s * 0.045, 0.125, 0.27] }, 2),
      ...[0.12, -0.12].map((z) =>
        limb(
          [
            [s * 0.03, 0.07, z],
            [s * 0.12, 0.075, z + 0.03],
            [s * 0.15, 0.01, z + 0.06],
          ],
          0.022,
          0.015,
          skin,
        ),
      ),
    ]),
    // Les taches de braise, le long du dos.
    ...[0.15, 0.07, -0.01, -0.09, -0.17, -0.27].map((z, i) =>
      blob(
        0.026 - i * 0.002,
        1,
        0,
        { ...hot, at: [i % 2 ? 0.025 : -0.005, 0.127 - i * 0.004, z] },
        2,
      ),
    ),
    blob(
      0.045,
      2,
      0.1,
      { ...hot, glow: 1, at: [0.03, 0.15, -0.57], size: [0.8, 1.5, 0.8] },
      2,
    ),
  ]
}

export const salamanders = (world: World): Actor[] => {
  const spots = spotsOf(world, 5, false, { near: 0.5, far: 4, height: 0.2 })
  return [
    {
      id: 'salamander',
      count: spots.length,
      parts: [{ geometry: once('salamander', salamander) }],
      pose: (i, t, out) => {
        const [x, z] = spots[i]
        // Elle file d'un trait, s'arrête, puis repart dans l'autre sens.
        const lap = t / (5 + (i % 3)) + i * 0.4
        const dash = smooth(0.62, 0.8, fract(lap))
        const back = Math.floor(lap) % 2
        const yaw = i * 1.9 + back * Math.PI
        const along = (dash - 0.5) * (back ? -0.9 : 0.9)
        out.x = x + Math.sin(i * 1.9) * along
        out.z = z + Math.cos(i * 1.9) * along
        out.y = world.ground(out.x, out.z)
        const turned = smooth(0, 0.12, fract(lap))
        out.yaw =
          yaw -
          (1 - turned) * Math.PI +
          Math.sin(t * 22) * 0.16 * Math.sin(dash * Math.PI)
        out.size = 1.25
      },
    },
  ]
}

// ── Canopée : des abeilles ───────────────────────────────────────────────────

const bee = () => [
  blob(
    0.062,
    1,
    0,
    { color: '#eda51f', top: '#ffe06a', size: [0.95, 0.92, 1.35] },
    4,
  ),
  ...[-0.035, 0.012, 0.055].map((z) =>
    drum(0.058, 0.058, 0.018, 16, {
      color: '#33241c',
      at: [0, 0, z - 0.012],
      turn: [Math.PI / 2, 0, 0],
      size: [1.02, 1, 1],
    }),
  ),
  blob(
    0.042,
    1,
    0,
    { color: '#33241c', top: '#5b4332', at: [0, 0.008, 0.095] },
    3,
  ),
  cone(0.012, 0.04, 6, {
    color: '#33241c',
    at: [0, 0, -0.095],
    turn: [-Math.PI / 2, 0, 0],
  }),
  ...[-1, 1].flatMap((s) => [
    blob(0.013, 1, 0, { color: '#ffffff', at: [s * 0.024, 0.02, 0.126] }, 1),
    limb(
      [
        [s * 0.012, 0.04, 0.11],
        [s * 0.024, 0.075, 0.14],
        [s * 0.034, 0.08, 0.165],
      ],
      0.004,
      0.003,
      { color: '#33241c' },
    ),
  ]),
]

const beeWing = (side: 1 | -1) => () => [
  blob(
    0.05,
    1,
    0,
    {
      color: '#dff3ff',
      top: '#ffffff',
      glow: 0.2,
      at: [side * 0.065, 0.055, -0.005],
      size: [1.35, 0.1, 0.72],
      turn: [0, side * 0.35, 0],
    },
    2,
  ),
]

export const bees = (world: World): Actor[] => {
  const spots = spotsOf(world, 9, false, { near: 0.7, far: 4 })
  return [
    {
      id: 'bee',
      count: spots.length,
      parts: [
        { geometry: once('bee', bee) },
        ...([1, -1] as const).map((side) => ({
          geometry: once(`bee-wing${side}`, beeWing(side)),
          wing: side,
        })),
      ],
      pose: (i, t, out) => {
        const [x, z] = spots[i]
        const s = i * 3.7
        // Un huit paresseux d'une fleur à l'autre.
        const at = (w: number) => [
          Math.sin(w * 0.8 + s) * 0.75,
          Math.sin(w * 1.6 + s * 2) * 0.45,
        ]
        const [dx, dz] = at(t)
        const [nx, nz] = at(t + 0.12)
        out.x = x + dx
        out.z = z + dz
        out.y = 0.55 + Math.sin(t * 1.3 + s) * 0.2 + Math.sin(t * 7 + s) * 0.03
        out.yaw = Math.atan2(nx - dx, nz - dz)
        out.pitch = 0.15
        out.flap = 0.35 + Math.sin(t * 46 + s) * 0.6
        out.size = 1.15
      },
    },
  ]
}
