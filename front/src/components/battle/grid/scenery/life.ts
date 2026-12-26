// Ce qui bouge dans un décor : bêtes, feuilles, bulles, buissons roulants.
// Chaque acteur est une fonction pure du temps, sans état : elle place la
// copie `i` à l'instant `t`, et l'horloge arrêtée fige toute la scène.
import { type BufferGeometry, RingGeometry, Vector3 } from 'three'

import type { BoardTheme, ThemeId } from '../boardThemes.ts'
import { bole } from './carving.ts'
import { hidesBoard } from './layout.ts'
import {
  blade,
  blob,
  cone,
  fuse,
  limb,
  type Paint,
  paint,
  rock,
  shard,
} from './modeling.ts'
import { hash, seeded } from './noise.ts'
import { distanceTo, type Ground, LIQUID_TOP, type Spot } from './terrain.ts'
import { type CoursePoint, traceOf } from './waters.ts'
import {
  bees,
  deer,
  dragonflies,
  frogs,
  isles,
  jellyfish,
  koi,
  salamanders,
  shoals,
} from './wildlife.ts'

/** Où est une copie : l'avant du modèle regarde vers +z. */
export type Pose = {
  x: number
  y: number
  z: number
  yaw: number
  pitch: number
  roll: number
  size: number
  /** Ouverture des ailes, en radians. */
  flap: number
  /** Ce qu'on en voit, de 0 à 1, pour un acteur qui se dissipe. */
  veil: number
}

export type Actor = {
  id: string
  count: number
  parts: {
    geometry: BufferGeometry
    /** Une aile : elle bat autour de l'axe du corps, d'un côté ou de l'autre. */
    wing?: 1 | -1
  }[]
  pose: (i: number, t: number, out: Pose) => void
  /** Un faisceau de lumière : transparent, sans ombre. */
  beam?: boolean
  /** Un fantôme : translucide, il paraît et s'efface sans changer de taille. */
  veiled?: boolean
  /** Nuage ou fumée : des aplats, et le voile le troue au lieu de le pâlir. */
  puff?: boolean
  /** Une langue de feu, dessinée face à la caméra. */
  flame?: boolean
  /** Une pièce du décor (roue, phare) : elle reste, même en mode léger. */
  fixture?: boolean
}

export type World = {
  board: string
  theme: BoardTheme
  land: Spot[]
  reach: number
  ground: Ground
}

export const TAU = Math.PI * 2
export const fract = (v: number) => v - Math.floor(v)
export const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Naît et s'efface aux deux bouts d'un trajet qui recommence. */
export const fade = (u: number, edge = 0.06) =>
  smooth(0, edge, u) * smooth(1, 1 - edge, u)

const kept = new Map<string, BufferGeometry>()
/** Une géométrie bâtie au premier usage, puis gardée. */
export const once = (
  id: string,
  build: () => BufferGeometry[],
): BufferGeometry => {
  const made = kept.get(id) ?? fuse(build())
  kept.set(id, made)
  return made
}

// ── Où vivent-ils ? ──────────────────────────────────────────────────────────

/** Des endroits visibles autour du plateau, au sec ou sur le liquide. */
export function spotsOf(
  { board, land, reach, ground }: World,
  count: number,
  wet: boolean,
  { near = 0.9, far = 6, height = 0 } = {},
): Spot[] {
  const random = seeded(`life-${board}-${wet}-${count}`)
  const spots: Spot[] = []
  for (let i = 0; i < 900 && spots.length < count; i++) {
    const a = random() * TAU
    const r = reach + near + random() * (far - near)
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r]
    const y = ground(x, z)
    if (
      distanceTo(x, z, land) > near &&
      (wet ? y < LIQUID_TOP - 0.4 : y > LIQUID_TOP + 0.15) &&
      spots.every(([sx, sz]) => Math.hypot(sx - x, sz - z) > 1.1) &&
      !hidesBoard(x, z, height, land)
    ) {
      spots.push([x, z])
    }
  }
  return spots
}

const here = new Vector3()
const ahead = new Vector3()

/** Suit un tracé, à la part `u` de sa longueur, le nez dans la marche. */
export const follow = (points: readonly CoursePoint[], reach: number) => {
  const trace = traceOf(points, reach)
  const length = trace.getLength()
  return {
    length,
    at(u: number, out: Pose, aside = 0) {
      trace.getPointAt(Math.min(0.995, Math.max(0, u)), here)
      trace.getPointAt(Math.min(1, Math.max(0, u) + 0.005), ahead)
      out.yaw = Math.atan2(ahead.x - here.x, ahead.z - here.z)
      out.x = here.x + Math.cos(out.yaw) * aside
      out.z = here.z - Math.sin(out.yaw) * aside
    },
  }
}

// ── Les modèles ──────────────────────────────────────────────────────────────

type Plumage = {
  body: Paint
  wing: Paint
  beak: string
  /** Bout des rémiges. */
  tip?: string
  /** Gorge et ventre. */
  belly?: string
  span?: number
  /** Ailes de peau et oreilles, au lieu de plumes et d'un bec. */
  bat?: boolean
}

/**
 * Une aile de plumes, attachée à l'origine et tendue vers +x ou -x : un bras
 * charnu, les couvertures, puis les rémiges en éventail.
 */
const feathered = (side: 1 | -1, span: number, p: Plumage) => {
  const QUILLS = 9
  return [
    blob(
      0.5,
      1,
      0,
      {
        ...p.wing,
        at: [side * span * 0.3, 0.004, 0.035],
        size: [span * 0.68, 0.035, 0.1],
        turn: [0, side * 0.1, 0],
      },
      3,
    ),
    ...Array.from({ length: QUILLS }, (_, i) => {
      const t = i / (QUILLS - 1)
      const root = side * span * (0.08 + t * 0.52)
      // Courtes et vers l'arrière près du corps, longues et ouvertes au bout.
      const open = t * t * 1.25
      const long = 0.17 + t * 0.09 + span * t * 0.22
      return blade(
        [root, -0.004 * i, 0.045 - t * 0.01],
        [
          root + side * Math.sin(open) * long,
          0.012 * t,
          0.045 - Math.cos(open) * long,
        ],
        0.084,
        {
          ...(t > 0.55 && p.tip ? { color: p.tip } : p.wing),
          tone: 0.84 + (i % 2) * 0.2,
        },
      )
    }),
    // Les couvertures, plus claires, par-dessus.
    ...Array.from({ length: 6 }, (_, i) => {
      const root = side * span * (0.07 + i * 0.085)
      return blade(
        [root, 0.018, 0.055],
        [root + side * i * 0.008, 0.02, -0.045],
        0.06,
        { color: p.wing.top ?? p.wing.color, tone: 0.95 + (i % 2) * 0.12 },
      )
    }),
  ]
}

/** Une aile de peau : le bras, trois doigts, la membrane festonnée. */
const leathery = (side: 1 | -1, span: number, p: Plumage) => {
  const wrist = [side * span * 0.42, 0.02, 0.07] as const
  const tips = [
    [side * span, 0, -0.02],
    [side * span * 0.74, 0, -0.17],
    [side * span * 0.42, 0, -0.2],
    [side * 0.04, 0, -0.13],
  ] as const
  return [
    limb(
      [[0, 0, 0.03], [side * span * 0.2, 0.02, 0.06], wrist],
      0.017,
      0.012,
      p.wing,
    ),
    ...tips.map((to) =>
      limb(
        [
          wrist,
          [(wrist[0] + to[0]) / 2, 0.014, (wrist[2] + to[2]) / 2 + 0.012],
          to,
        ],
        0.009,
        0.004,
        p.wing,
      ),
    ),
    ...tips.map((to, i) =>
      blade(wrist, to, i === 0 ? 0.1 : 0.17, {
        color: p.tip ?? p.wing.color,
        tone: 0.8 + (i % 2) * 0.16,
      }),
    ),
  ]
}

const bird = (id: string, p: Plumage) => {
  const { body, beak, belly, bat, span = 0.46 } = p
  const [x, y] = [0.038, 0.068]
  return [
    {
      geometry: once(`${id}-body`, () => [
        blob(0.1, 1, 0, { ...body, size: [0.82, 0.78, 1.95] }, 4),
        blob(
          0.088,
          1,
          0,
          {
            color: belly ?? body.top ?? body.color,
            at: [0, -0.016, 0.03],
            size: [0.8, 0.76, 1.7],
          },
          3,
        ),
        blob(0.062, 1, 0, { ...body, at: [0, 0.045, 0.19] }, 3),
        ...[-1, 1].flatMap((s) => [
          blob(
            0.013,
            1,
            0,
            { color: '#fdf6e4', at: [s * x, y - 0.012, 0.224] },
            1,
          ),
          blob(
            0.009,
            1,
            0,
            { color: '#15151c', at: [s * (x + 0.005), y - 0.012, 0.23] },
            1,
          ),
        ]),
        ...(bat
          ? [-1, 1].flatMap((s) => [
              cone(0.026, 0.085, 6, {
                ...body,
                at: [s * 0.034, 0.115, 0.175],
                turn: [0, 0, -s * 0.25],
              }),
              cone(0.006, 0.022, 4, {
                color: '#f4efe4',
                at: [s * 0.012, 0.012, 0.245],
                turn: [Math.PI, 0, 0],
              }),
            ])
          : [
              // Le bec : deux mandibules, la haute un peu crochue.
              cone(0.018, 0.075, 8, {
                color: beak,
                at: [0, 0.04, 0.272],
                turn: [Math.PI / 2 + 0.12, 0, 0],
              }),
              cone(0.012, 0.05, 6, {
                color: beak,
                at: [0, 0.029, 0.26],
                turn: [Math.PI / 2, 0, 0],
              }),
              // La queue, en éventail, et les pattes repliées.
              ...[-2, -1, 0, 1, 2].map((i) =>
                blade(
                  [i * 0.012, 0.004, -0.14],
                  [
                    i * 0.045,
                    0.008 - Math.abs(i) * 0.004,
                    -0.34 + Math.abs(i) * 0.02,
                  ],
                  0.055,
                  {
                    ...(p.tip && i % 2 ? { color: p.tip } : p.wing),
                    tone: 0.88 + (i & 1) * 0.16,
                  },
                ),
              ),
              ...[-1, 1].map((s) =>
                limb(
                  [
                    [s * 0.03, -0.055, -0.05],
                    [s * 0.03, -0.075, -0.11],
                    [s * 0.028, -0.06, -0.19],
                  ],
                  0.008,
                  0.005,
                  { color: beak },
                ),
              ),
            ]),
      ]),
    },
    ...([1, -1] as const).map((side) => ({
      geometry: once(`${id}-wing${side}`, () =>
        bat ? leathery(side, span, p) : feathered(side, span, p),
      ),
      wing: side,
    })),
  ]
}

/** Une paire d'ailes de papillon : bord sombre, plage vive, ocelles. */
const scaly = (side: 1 | -1, color: string, top: string) => {
  /** Un lobe à plat, cerné : chaque couche, plus petite, passe devant. */
  const lobe = (
    [x, z]: readonly [number, number],
    [w, d]: readonly [number, number],
    turn: number,
  ) =>
    (
      [
        ['#2e2430', 1, 0],
        [color, 0.86, 0.003],
        [top, 0.56, 0.006],
      ] as const
    ).map(([tint, k, y]) =>
      blob(
        1,
        1,
        0,
        {
          color: tint,
          at: [side * x, y, z],
          size: [w * k, 0.004, d * k],
          turn: [0, side * turn, 0],
        },
        2,
      ),
    )
  const dot = (x: number, z: number, r: number, tint: string) =>
    blob(
      1,
      1,
      0,
      { color: tint, at: [side * x, 0.011, z], size: [r, 0.003, r] },
      1,
    )
  return [
    ...lobe([0.088, 0.058], [0.095, 0.062], -0.5),
    ...lobe([0.064, -0.048], [0.066, 0.056], 0.45),
    // Les nervures.
    ...[-0.2, 0.25, 0.7].map((a) =>
      limb(
        [
          [side * 0.012, 0.01, 0.012],
          [side * Math.cos(a) * 0.08, 0.013, 0.012 + Math.sin(a) * 0.08],
          [side * Math.cos(a) * 0.15, 0.008, 0.012 + Math.sin(a) * 0.15],
        ],
        0.0032,
        0.0018,
        { color: '#2e2430' },
      ),
    ),
    dot(0.13, 0.092, 0.015, '#fff8ea'),
    dot(0.152, 0.062, 0.01, '#fff8ea'),
    dot(0.076, -0.066, 0.019, '#2e2430'),
    dot(0.076, -0.066, 0.01, '#fff8ea'),
  ]
}

const butterfly = () => {
  const coat = { color: '#2c2126', top: '#6b5348' }
  return [
    blob(
      0.015,
      1,
      0,
      { ...coat, at: [0, 0, -0.045], size: [0.9, 0.9, 3.6] },
      2,
    ),
    blob(0.021, 1, 0, { ...coat, at: [0, 0.002, 0.02], size: [1, 1, 1.5] }, 2),
    blob(0.016, 1, 0, { ...coat, at: [0, 0.004, 0.062] }, 2),
    ...[-1, 1].flatMap((s) => [
      limb(
        [
          [s * 0.006, 0.012, 0.072],
          [s * 0.022, 0.034, 0.11],
          [s * 0.044, 0.038, 0.142],
        ],
        0.0028,
        0.002,
        coat,
      ),
      blob(0.0065, 1, 0, { ...coat, at: [s * 0.045, 0.038, 0.144] }, 1),
    ]),
  ]
}

const duck = (id: string, body: Paint, head: Paint) => ({
  geometry: once(id, () => [
    blob(0.2, 1, 0, { ...body, at: [0, 0.08, 0], size: [0.85, 0.7, 1.35] }, 3),
    blade([0, 0.1, -0.2], [0, 0.27, -0.36], 0.17, body),
    limb(
      [
        [0, 0.1, 0.17],
        [0, 0.22, 0.21],
        [0, 0.3, 0.22],
      ],
      0.07,
      0.06,
      head,
    ),
    blob(0.1, 1, 0, { ...head, at: [0, 0.34, 0.23] }, 3),
    blob(
      0.055,
      1,
      0,
      {
        color: '#e58a24',
        top: '#ffbf57',
        at: [0, 0.32, 0.35],
        size: [1, 0.4, 1.3],
      },
      2,
    ),
    ...[-1, 1].flatMap((s) => [
      blob(0.016, 1, 0, { color: '#1c1c22', at: [s * 0.075, 0.37, 0.29] }, 2),
      blob(
        0.13,
        1,
        0,
        { ...body, at: [s * 0.14, 0.12, -0.03], size: [0.35, 0.6, 1.3] },
        3,
      ),
    ]),
  ]),
})

const penguin = () => {
  const coat = { color: '#262b3a', top: '#4a5268' }
  const foot = { color: '#e58a24', top: '#ffb04a' }
  return {
    geometry: once('penguin', () => [
      blob(0.2, 1, 0, { ...coat, at: [0, 0.28, 0], size: [0.9, 1.3, 0.82] }, 3),
      blob(
        0.17,
        1,
        0,
        {
          color: '#dfe8f0',
          top: '#ffffff',
          at: [0, 0.26, 0.055],
          size: [0.82, 1.25, 0.72],
        },
        3,
      ),
      blob(0.13, 1, 0, { ...coat, at: [0, 0.56, 0.02] }, 3),
      ...[-1, 1].flatMap((s) => [
        blob(0.055, 1, 0, { color: '#ffffff', at: [s * 0.05, 0.57, 0.105] }, 2),
        blob(0.02, 1, 0, { color: '#14161d', at: [s * 0.05, 0.58, 0.155] }, 2),
        blob(
          0.13,
          1,
          0,
          {
            ...coat,
            at: [s * 0.2, 0.3, 0],
            size: [0.25, 1.05, 0.6],
            turn: [0, 0, s * 0.35],
          },
          2,
        ),
        blob(
          0.07,
          1,
          0,
          { ...foot, at: [s * 0.08, 0.02, 0.07], size: [0.8, 0.35, 1.4] },
          2,
        ),
      ]),
      cone(0.035, 0.11, 8, {
        ...foot,
        at: [0, 0.53, 0.18],
        turn: [Math.PI / 2, 0, 0],
      }),
    ]),
  }
}

const dolphin = () => {
  const skin = { color: '#dfeef4', top: '#3f7fa6' }
  return {
    geometry: once('dolphin', () => [
      blob(0.24, 1, 0, { ...skin, size: [0.8, 0.85, 2.3] }, 4),
      blob(
        0.09,
        1,
        0,
        { ...skin, at: [0, -0.03, 0.56], size: [0.8, 0.6, 1.8] },
        3,
      ),
      cone(0.1, 0.26, 10, {
        color: '#3f7fa6',
        at: [0, 0.27, -0.07],
        size: [0.35, 1, 1],
        turn: [-0.45, 0, 0],
      }),
      ...[-1, 1].flatMap((s) => [
        blob(
          0.13,
          1,
          0,
          {
            color: '#3f7fa6',
            at: [s * 0.12, 0, -0.62],
            size: [1.2, 0.16, 0.7],
            turn: [0, s * 0.6, 0],
          },
          2,
        ),
        blob(
          0.11,
          1,
          0,
          {
            color: '#3f7fa6',
            at: [s * 0.22, -0.1, 0.14],
            size: [1.2, 0.16, 0.6],
            turn: [0, s * 0.5, -s * 0.5],
          },
          2,
        ),
        blob(0.02, 1, 0, { color: '#14161d', at: [s * 0.13, 0.03, 0.42] }, 2),
      ]),
    ]),
  }
}

/** Un buisson roulant : une pelote de brindilles. */
const tumbleweed = () => ({
  geometry: once('tumbleweed', () =>
    Array.from({ length: 46 }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / 46
      const a = i * 2.39996
      const flat = Math.sqrt(1 - y * y)
      const n = [Math.cos(a) * flat, y, Math.sin(a) * flat] as const
      // Chaque brindille s'enroule autour de la pelote.
      const turn = 0.7 + hash(i, 3) * 0.7
      const side = [-n[2], hash(i, 5) - 0.5, n[0]] as const
      const point = (k: number, r: number): readonly [number, number, number] =>
        [
          (n[0] * Math.cos(k) + side[0] * Math.sin(k)) * r,
          (n[1] * Math.cos(k) + side[1] * Math.sin(k)) * r,
          (n[2] * Math.cos(k) + side[2] * Math.sin(k)) * r,
        ] as const
      return limb(
        [
          point(0, 0.13),
          point(turn * 0.5, 0.3),
          point(turn, 0.37),
          point(turn * 1.7, 0.33),
        ],
        0.024,
        0.009,
        { color: '#8a6433', top: '#d9b46c' },
      )
    }),
  ),
})

/**
 * Un fantôme : un seul drap, du sommet du crâne à la pointe de la traîne. Le
 * matériau voilé fait onduler le bas et l'estompe : rien ne dessine d'ourlet.
 */
const ghost = () => {
  const veil = { color: '#7fd0d0', top: '#f6fffd', glow: 0.4 }
  const ink = { color: '#17303a' }
  const folds = (a: number) => Math.sin(a * 5 + 0.6)
  // La taille : le drap s'élargit jusque-là, puis s'arrondit en tête.
  const waist = 0.62
  return [
    bole(
      [
        [0.24, -0.74, 0.02],
        [0.05, -0.55, -0.1],
        [-0.03, -0.2, -0.05],
        [0, 0.17, 0],
        [0, 0.5, 0.02],
      ],
      {
        sides: 48,
        rings: 44,
        radius: (t, a) => {
          const full =
            t < waist
              ? smooth(-0.25, 1, t / waist) * (t / waist) ** 0.8
              : Math.sqrt(Math.max(0, 1 - ((t - waist) / (1 - waist)) ** 2))
          const loose = Math.max(0, 1 - Math.abs(t - 0.4) / 0.4)
          return 0.238 * full + folds(a) * 0.016 * loose
        },
        shade: (t, a) =>
          1 + folds(a) * 0.08 * Math.max(0, 1 - Math.abs(t - 0.35) / 0.4),
      },
      veil,
    ),
    // Deux petites manches qui flottent devant.
    ...[-1, 1].flatMap((s) => [
      limb(
        [
          [s * 0.15, 0.2, 0.08],
          [s * 0.26, 0.17, 0.16],
          [s * 0.29, 0.21, 0.25],
        ],
        0.075,
        0.042,
        veil,
      ),
      blob(0.043, 1, 0, { ...veil, at: [s * 0.29, 0.212, 0.252] }, 3),
      blob(
        0.043,
        1,
        0,
        {
          ...ink,
          at: [s * 0.085, 0.33, 0.205],
          size: [0.8, 1.4, 0.5],
          turn: [0, 0, s * 0.12],
        },
        3,
      ),
      blob(
        0.013,
        1,
        0,
        { color: '#ffffff', glow: 0.8, at: [s * 0.085 + 0.012, 0.36, 0.226] },
        1,
      ),
      blob(
        0.03,
        1,
        0,
        {
          color: '#ff9fb4',
          glow: 0.3,
          at: [s * 0.145, 0.255, 0.185],
          size: [1.1, 0.6, 0.4],
        },
        2,
      ),
    ]),
    blob(
      0.034,
      1,
      0,
      { ...ink, at: [0, 0.235, 0.232], size: [0.85, 1.15, 0.4] },
      3,
    ),
  ]
}

export const ripple = (id: string, color: string, glow: number) => ({
  geometry: once(id, () => [
    paint(new RingGeometry(0.86, 1, 40), {
      color,
      glow,
      turn: [-Math.PI / 2, 0, 0],
    }),
  ]),
})

// ── Les comportements ────────────────────────────────────────────────────────

/** Une cane et ses petits, à la file dans le courant. */
export const ducks = ({ theme, reach }: World): Actor[] => {
  const course = theme.waters?.courses[0]
  if (!course) {
    return []
  }
  const path = follow(course, reach)
  const swim =
    (rank: number) =>
    (i: number, t: number, out: Pose): void => {
      const lag = (rank + i) * 0.62
      const u = fract(0.36 + (t * 0.42) / path.length)
      path.at(
        u - lag / path.length,
        out,
        Math.sin((t - lag) * 0.35) * 0.22 + (rank ? Math.sin(i * 9) * 0.1 : 0),
      )
      out.y = LIQUID_TOP + Math.sin(t * 2.1 + i + rank) * 0.022
      out.yaw += Math.sin(t * 1.3 + i * 2) * 0.12
      out.roll = Math.sin(t * 2.4 + i * 1.7) * 0.06
      out.size = (rank ? 0.66 : 1.15) * fade(u, 0.03)
    }
  const down = { color: '#e3ab2e', top: '#ffe37a' }
  return [
    {
      id: 'duck',
      count: 1,
      parts: [
        duck(
          'duck',
          { color: '#a98a64', top: '#f4ead6' },
          { color: '#1f6b4a', top: '#4fae72' },
        ),
      ],
      pose: swim(0),
    },
    {
      id: 'duckling',
      count: 4,
      parts: [duck('duckling', down, down)],
      pose: swim(1.25),
    },
  ]
}

/** Des manchots qui patinent sur la rivière gelée. */
const penguins = ({ theme, reach }: World): Actor[] => {
  const course = theme.waters?.courses[0]
  if (!course) {
    return []
  }
  const path = follow(course, reach)
  return [
    {
      id: 'penguin',
      count: 5,
      parts: [penguin()],
      pose: (i, t, out) => {
        const u = fract(
          0.62 - i * 0.022 + (t * (0.62 + (i % 3) * 0.02)) / path.length,
        )
        path.at(u, out, Math.sin(t * 0.5 + i * 2.2) * 0.42)
        out.y = LIQUID_TOP + 0.01
        // Il prend appui d'un pied sur l'autre ; un sur trois tournoie.
        out.roll = Math.sin(t * 4.2 + i * 1.9) * 0.2
        const spin = i % 3 === 2 ? smooth(0.7, 0.95, fract(t * 0.13 + i)) : 0
        out.yaw += Math.sin(t * 2.1 + i) * 0.25 + spin * TAU * 2
        out.size = 1.15 * fade(u, 0.03)
      },
    },
  ]
}

export const butterflies = (
  world: World,
  tints: [string, string][],
): Actor[] => {
  const spots = spotsOf(world, tints.length * 3, false, { far: 4 })
  return tints.map(([color, top], k) => ({
    id: `butterfly-${k}`,
    count: Math.floor(spots.length / tints.length),
    parts: [
      {
        geometry: once('butterfly-body', butterfly),
      },
      ...([1, -1] as const).map((side) => ({
        geometry: once(`butterfly-${color}-${side}`, () =>
          scaly(side, color, top),
        ),
        wing: side,
      })),
    ],
    pose: (i, t, out) => {
      const [x, z] = spots[i * tints.length + k]
      const s = i * 5.1 + k * 2.3
      const at = (w: number) => [
        Math.sin(w * 0.45 + s) * 0.9 + Math.sin(w * 1.1 + s * 2) * 0.35,
        Math.cos(w * 0.37 + s) * 0.9 + Math.sin(w * 0.9 + s) * 0.35,
      ]
      const [dx, dz] = at(t)
      // Le cap se lit sur une demi-seconde : à l'arrêt, il pivoterait d'un coup.
      const [bx, bz] = at(t - 0.25)
      const [nx, nz] = at(t + 0.25)
      out.x = x + dx
      out.z = z + dz
      out.y = 0.35 + Math.sin(t * 1.7 + s) * 0.18 + Math.sin(t * 5 + s) * 0.05
      out.yaw = Math.atan2(nx - bx, nz - bz)
      out.pitch = -0.3
      out.flap = 0.55 + Math.sin(t * 13 + s) * 0.75
      out.size = 1.05
    },
  }))
}

/** Un vol en V qui passe au fond, puis revient. */
export const flock = (
  { reach }: World,
  plumage: Plumage,
  id: string,
): Actor => ({
  id,
  count: 5,
  parts: bird(id, plumage),
  pose: (i, t, out) => {
    const rank = Math.ceil(i / 2)
    const side = i % 2 ? 1 : -1
    const u = fract(t / 24 + 0.3)
    const along = (u - 0.5) * 46 - rank * 0.85
    const away = reach + 2.6 + side * rank * 0.62 + Math.sin(u * 9) * 0.8
    out.x = (along + away) * Math.SQRT1_2
    out.z = (along - away) * Math.SQRT1_2
    out.y = 3.6 + Math.sin(t * 0.9 + i) * 0.14
    out.yaw = Math.PI / 4
    out.flap = 0.1 + Math.sin(t * 7.5 + i * 0.9) * 0.55
    out.size = 0.9 * fade(u, 0.04)
  },
})

/** Des oiseaux qui tournent autour de la pièce maîtresse. */
export const circling = (
  id: string,
  plumage: Plumage,
  {
    count = 3,
    radius = 2.6,
    height = 4.6,
    speed = 0.5,
    beat = 2.4,
    size = 0.95,
  },
): Actor => ({
  id,
  count,
  parts: bird(id, plumage),
  pose: (i, t, out) => {
    const a = -t * speed * (1 + (i % 3) * 0.12) + (i / count) * TAU
    const r = radius * (0.8 + (i % 3) * 0.2) + Math.sin(t * 0.6 + i * 2) * 0.3
    out.x = Math.cos(a) * r
    out.z = Math.sin(a) * r
    out.y = height + (i % 3) * 0.35 + Math.sin(t * 0.8 + i * 1.7) * 0.25
    out.yaw = Math.PI - a
    out.roll = -0.3
    // Quelques battements, puis il plane.
    const effort = smooth(-0.2, 0.5, Math.sin(t * 0.7 + i * 2.1))
    out.flap = 0.12 + Math.sin(t * beat * 3 + i) * 0.5 * (0.12 + effort)
    out.size = size
  },
})

/** Des feuilles ou des pétales que le vent arrache. */
export const leaves = ({ reach }: World, tints: [string, string][]): Actor[] =>
  tints.map(([color, top], k) => ({
    id: `leaf-${k}`,
    count: 14,
    parts: [
      {
        geometry: once(`leaf-${color}`, () => [
          blade([0, 0, -0.09], [0, 0, 0.09], 0.12, { color, top }),
        ]),
      },
    ],
    pose: (i, t, out) => {
      const s = hash(i, k, 7)
      const u = fract(t * (0.1 + s * 0.05) + hash(i, k, 8))
      const wide = reach * 1.7
      out.x =
        (hash(i, k, 9) * 2 - 1) * wide +
        u * 3.4 +
        Math.sin(t * 1.6 + s * 20) * 0.35
      out.z = (hash(i, k, 10) * 2 - 1) * wide + u * 1.2
      out.y = 3.6 - u * 4 + Math.sin(t * 2.3 + s * 30) * 0.12
      out.yaw = t * (1 + s) + s * 9
      out.pitch = Math.sin(t * 2.6 + s * 12) * 1.1
      out.roll = t * 1.9 + s * 7
      out.size = 1.15 * fade(u, 0.12)
    },
  }))

/** Des buissons secs que le vent pousse, en rebondissant. */
const tumbleweeds = ({ theme, reach, ground }: World): Actor[] =>
  (theme.trails ?? []).map((trail, k) => {
    const path = follow(trail, reach)
    return {
      id: `tumbleweed-${k}`,
      count: 2,
      parts: [tumbleweed()],
      pose: (i, t, out) => {
        const gust = Math.sin(t * 0.7 + i * 3 + k) * 0.9
        const run = t * 2.1 + gust
        const u = fract(run / path.length + i * 0.47 + k * 0.33 + 0.28)
        path.at(u, out)
        const size = (0.95 + (i % 2) * 0.35) * fade(u, 0.05)
        const hop = Math.abs(Math.sin(run * 1.5 + i)) ** 0.8
        out.y = ground(out.x, out.z) + size * 0.34 + hop * 0.34
        out.pitch = (u * path.length) / (0.36 * Math.max(0.3, size))
        out.size = size
      },
    }
  })

/** Des dauphins qui sautent, et l'onde de leur plongeon. */
const dolphins = (world: World): Actor[] => {
  const spots = spotsOf(world, 4, true, { near: 1.7, far: 4.5, height: 0.6 })
  const BEAT = 7
  const leap = (i: number, t: number) => fract(t / BEAT + i * 0.27) * BEAT
  const heading = (i: number) => 0.9 + hash(i, 3) * 1.4
  return [
    {
      id: 'dolphin',
      count: spots.length,
      parts: [dolphin()],
      pose: (i, t, out) => {
        const u = leap(i, t) / 1.35
        const [x, z] = spots[i]
        const yaw = heading(i)
        const along = (Math.min(1, u) - 0.5) * 2
        out.x = x + Math.sin(yaw) * along
        out.z = z + Math.cos(yaw) * along
        out.y = LIQUID_TOP - 0.5 + (1 - along * along) * 1.45
        out.yaw = yaw
        out.pitch = along * 1.05
        out.size = u < 1 ? 1.25 : 0
      },
    },
    {
      id: 'splash',
      count: spots.length * 2,
      parts: [ripple('splash', '#ffffff', 0.4)],
      pose: (i, t, out) => {
        const jump = i >> 1
        const exit = i % 2
        const u = (leap(jump, t) - (exit ? 1.1 : 0.12)) / 1.3
        const [x, z] = spots[jump]
        const yaw = heading(jump)
        const side = exit ? 0.8 : -0.8
        out.x = x + Math.sin(yaw) * side
        out.z = z + Math.cos(yaw) * side
        out.y = LIQUID_TOP + 0.02
        out.size = u > 0 && u < 1 ? 0.15 + u * 0.75 : 0
      },
    },
  ]
}

/** Des bulles qui gonflent, crèvent, et laissent un anneau sur la lave. */
const bubbles = (world: World): Actor[] => {
  const spots = spotsOf(world, 18, true, { near: 0.5, far: 6 })
  const life = (i: number, t: number) =>
    fract(t / (3.2 + hash(i, 2) * 2.4) + hash(i, 4))
  return [
    {
      id: 'bubble',
      count: spots.length,
      parts: [
        {
          geometry: once('bubble', () => [
            blob(1, 1, 0, { color: '#e2502a', top: '#ffd073', glow: 0.55 }, 4),
          ]),
        },
      ],
      pose: (i, t, out) => {
        const u = life(i, t)
        const [x, z] = spots[i]
        const grown = smooth(0.1, 0.62, u) * smooth(0.7, 0.66, u)
        out.x = x
        out.z = z
        out.size = (0.2 + hash(i, 5) * 0.22) * grown
        out.y = LIQUID_TOP - out.size * 0.25 + Math.sin(t * 9 + i) * 0.01
      },
    },
    {
      id: 'pop',
      count: spots.length,
      parts: [ripple('pop', '#ffc765', 0.45)],
      pose: (i, t, out) => {
        const u = (life(i, t) - 0.68) / 0.24
        const [x, z] = spots[i]
        out.x = x
        out.z = z
        out.y = LIQUID_TOP + 0.02
        out.size =
          u > 0 && u < 1 ? (0.16 + hash(i, 5) * 0.2) * (1 + u * 0.9) : 0
      },
    },
  ]
}

/** Des îlots de roche et de cristal qui flottent dans le vide. */
const driftingShards = (world: World): Actor[] => {
  const spots = spotsOf(world, 9, true, { near: 1.2, far: 6, height: 0.9 })
  const kinds: [string, string][] = [
    ['#1aa9d6', '#8deaf7'],
    ['#cf3fb8', '#ff9fe6'],
    ['#6a3be0', '#b99bff'],
  ]
  return [
    ...kinds.map(
      ([color, top], k): Actor => ({
        id: `shard-${k}`,
        count: Math.floor((spots.length + 2 - k) / 3),
        parts: [
          {
            geometry: once(`shard-${color}`, () => [
              rock(0.3, k + 4, {
                color: '#33265f',
                top: '#7f6cc0',
                size: [1.1, 0.7, 1.1],
              }),
              shard(0.14, 0.75, { color, top, glow: 0.35, at: [0, 0.05, 0] }),
              shard(0.09, 0.45, {
                color,
                top,
                glow: 0.35,
                at: [0.16, 0.05, 0.05],
                turn: [0, 0, -0.5],
              }),
            ]),
          },
        ],
        pose: (i, t, out) => {
          const s = i * 3 + k
          const [x, z] = spots[s]
          out.x = x + Math.sin(t * 0.21 + s) * 0.3
          out.z = z + Math.cos(t * 0.17 + s * 2) * 0.3
          out.y = -0.25 + Math.sin(t * 0.8 + s * 1.9) * 0.22
          out.yaw = t * 0.25 + s
          out.roll = Math.sin(t * 0.5 + s) * 0.14
          out.size = 0.8 + hash(s, 6) * 0.5
        },
      }),
    ),
    {
      id: 'comet',
      count: 3,
      parts: [
        {
          geometry: once('comet', () => [
            cone(0.035, 2.8, 8, {
              color: '#d8fbff',
              top: '#6a5bd0',
              glow: 1,
              at: [0, 0, -1.4],
              turn: [-Math.PI / 2, 0, 0],
            }),
            blob(0.06, 1, 0, { color: '#ffffff', glow: 1 }, 2),
          ]),
        },
      ],
      pose: (i, t, out) => {
        const lap = t / 8 + i * 0.37
        const turn = Math.floor(lap)
        const u = fract(lap) / 0.16
        const away = world.reach * (hash(turn, i) * 2.4 - 0.9)
        const along = (u - 0.5) * 22
        // Sous le plateau : l'étoile file au fond du gouffre.
        out.x = (along + away) * Math.SQRT1_2
        out.z = (along - away) * Math.SQRT1_2
        out.y = LIQUID_TOP + 0.03
        out.yaw = Math.PI / 4
        out.size = u < 1 ? fade(u, 0.3) : 0
      },
    },
  ]
}

/** Combien de temps un fantôme se montre, d'une apparition à l'autre. */
const HAUNT = 17

const ghosts = (world: World): Actor => {
  const spots = spotsOf(world, 4, false, { near: 1.6, far: 4.5, height: 1.2 })
  return {
    id: 'ghost',
    count: spots.length,
    veiled: true,
    parts: [{ geometry: once('ghost', ghost) }],
    pose: (i, t, out) => {
      const [x, z] = spots[i]
      const s = i * 2.4
      const u = fract(t / HAUNT + i * 0.31)
      // Il se condense en montant du sol, puis se dissipe en s'élevant.
      const born = smooth(0, 0.16, u)
      const gone = smooth(0.8, 1, u)
      out.veil = born * (1 - gone)
      out.x = x + Math.sin(t * 0.33 + s) * 0.7
      out.z = z + Math.cos(t * 0.27 + s) * 0.7
      out.y =
        world.ground(x, z) +
        0.78 +
        Math.sin(t * 1.4 + s) * 0.1 -
        (1 - born) * 0.35 +
        gone * 0.55
      out.yaw = -Math.PI / 4 + Math.sin(t * 0.5 + s) * 0.8
      out.roll = Math.sin(t * 1.1 + s) * 0.08
      out.size = 1.15
    },
  }
}

const LIFE: Record<ThemeId, (world: World) => Actor[]> = {
  meadow: (w) => [
    ...ducks(w),
    ...butterflies(w, [
      ['#e8892b', '#ffd36b'],
      ['#4a86d8', '#b3dcff'],
      ['#f0eee4', '#ffffff'],
    ]),
    ...leaves(w, [
      ['#e58aa6', '#ffd6e2'],
      ['#d98a35', '#ffd072'],
    ]),
    flock(
      w,
      {
        body: { color: '#e9e4da', top: '#ffffff' },
        wing: { color: '#c9d3dc', top: '#ffffff' },
        beak: '#e58a24',
        tip: '#8e9dac',
        belly: '#ffffff',
      },
      'dove',
    ),
  ],
  lava: bubbles,
  water: dolphins,
  crystal: driftingShards,
  snow: penguins,
  sand: tumbleweeds,
  stone: (w) => [
    ...ducks(w),
    ...butterflies(w, [
      ['#f0eee4', '#ffffff'],
      ['#d8b13a', '#fff0a0'],
    ]),
    ...leaves(w, [
      ['#7f9a3c', '#cdd98a'],
      ['#b98a3a', '#ecc97a'],
    ]),
    flock(
      w,
      {
        body: { color: '#4a4f5c', top: '#7d8492' },
        wing: { color: '#3d424e', top: '#6d7482' },
        beak: '#d9a441',
        tip: '#23262f',
        belly: '#e6c9a4',
      },
      'swallow',
    ),
  ],
  shadow: (w) => [ghosts(w), ...leaves(w, [['#6a4a9c', '#c39ad6']])],
  forest: (w) => [
    ...deer(w),
    ...butterflies(w, [['#1fa89a', '#b9fff0']]),
    ...leaves(w, [['#4f8a3a', '#c0dc6c']]),
  ],
  swamp: (w) => [...frogs(w), ...dragonflies(w)],
  abyss: (w) => [...jellyfish(w), ...shoals(w)],
  storm: (w) => [
    ...leaves(w, [['#4a5a4a', '#8fa08a']]),
    flock(
      w,
      {
        body: { color: '#23262f', top: '#4d5563' },
        wing: { color: '#1d2028', top: '#4a5160' },
        beak: '#6b6f78',
        tip: '#14161c',
        belly: '#3a404c',
      },
      'crow',
    ),
  ],
  sanctuary: (w) => [
    ...koi(w),
    ...leaves(w, [
      ['#e58aa6', '#ffe1ea'],
      ['#f0a8bc', '#ffffff'],
    ]),
    flock(
      w,
      {
        body: { color: '#e6e6e6', top: '#ffffff' },
        wing: { color: '#dfe4ea', top: '#ffffff' },
        beak: '#4a4a50',
        tip: '#23252c',
        belly: '#ffffff',
        span: 0.62,
      },
      'crane',
    ),
  ],
  throne: isles,
  forge: (w) => [...bubbles(w), ...salamanders(w)],
  harbor: (w) => [
    ...dolphins(w),
    flock(
      w,
      {
        body: { color: '#e6ebee', top: '#ffffff' },
        wing: { color: '#aebcc6', top: '#e8eef2' },
        beak: '#f0a030',
        tip: '#2b3038',
        belly: '#ffffff',
        span: 0.58,
      },
      'seagull',
    ),
  ],
  canopy: (w) => [
    ...bees(w),
    ...butterflies(w, [
      ['#e0568c', '#ffc9de'],
      ['#e8a52c', '#fff0a4'],
    ]),
    ...leaves(w, [
      ['#6fae3a', '#e0f58a'],
      ['#e8a52c', '#ffe58a'],
    ]),
  ],
  monolith: (w) => [
    ...leaves(w, [
      ['#d2541e', '#ffb04a'],
      ['#d98a1e', '#ffe06a'],
      ['#a82f2a', '#f0805a'],
    ]),
    ...butterflies(w, [['#17a898', '#b9fff0']]),
  ],
}

export const lifeOf = (world: World): Actor[] => LIFE[world.theme.id](world)
