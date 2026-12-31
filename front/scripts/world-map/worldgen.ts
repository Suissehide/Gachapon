// Le continent de la campagne : relief, couleurs, végétation, chemin. Sert
// seulement à fabriquer l'image de `src/assets/images/world/` (voir render.mjs).
// Repère : `u` en travers de l'écran, `d` vers le fond, comme en combat.
import { BufferGeometry, Color, Float32BufferAttribute } from 'three'

import { themeOf } from '../../src/components/battle/grid/boardThemes.ts'
import { rock } from '../../src/components/battle/grid/scenery/modeling.ts'
import { fbm, seeded } from '../../src/components/battle/grid/scenery/noise.ts'
import {
  blockersOf,
  propsOf,
} from '../../src/components/battle/grid/scenery/props.ts'

/** Décor de chaque chapitre : le même ordre que `CHAPTER_THEMES` côté back. */
export const THEMES = [
  'meadow',
  'forest',
  'lava',
  'water',
  'crystal',
  'lava',
  'snow',
  'abyss',
  'swamp',
  'sand',
  'stone',
  'snow',
  'storm',
  'stone',
  'crystal',
  'shadow',
  'shadow',
  'sanctuary',
  'shadow',
  'throne',
  'forge',
  'harbor',
  'canopy',
  'monolith',
  'storm',
] as const
type Theme = (typeof THEMES)[number]

/** Centre de chaque chapitre. */
export const CENTERS: [number, number][] = [
  [-27, -23],
  [-15, -25],
  [-3, -21],
  [10, -25],
  [24, -22],
  [29, -9],
  [17, -8],
  [5, -7],
  [-7, -9],
  [-20, -9],
  [-29, 4],
  [-17, 6],
  [-5, 5],
  [7, 7],
  [19, 5],
  [30, 9],
  [25, 21],
  [12, 20],
  [-1, 19],
  [-15, 20],
  [-29, 19],
  [-23, 32],
  [-9, 33],
  [6, 33],
  [20, 34],
]

/** Altitude de chaque décor. */
const PLATEAU: Record<Theme, number> = {
  meadow: 0.1,
  forest: 0.2,
  lava: 0.9,
  water: -0.15,
  crystal: 0.5,
  snow: 1.7,
  abyss: -0.2,
  swamp: -0.1,
  sand: 0.1,
  stone: 0.3,
  storm: 0.8,
  shadow: 0.2,
  sanctuary: 0.6,
  throne: 1.4,
  forge: 0.7,
  harbor: -0.1,
  canopy: 0.4,
  monolith: 0.5,
}
/** Grands éléments tentés par chapitre. */
const WOODS: Record<Theme, number> = {
  meadow: 26,
  forest: 75,
  lava: 26,
  water: 14,
  crystal: 30,
  snow: 44,
  abyss: 22,
  swamp: 40,
  sand: 16,
  stone: 24,
  storm: 34,
  shadow: 30,
  sanctuary: 34,
  throne: 22,
  forge: 24,
  harbor: 16,
  canopy: 60,
  monolith: 24,
}
/** Décors au bassin creusé près du monument. */
const POOLS: Theme[] = [
  'meadow',
  'forest',
  'lava',
  'crystal',
  'snow',
  'swamp',
  'shadow',
  'sanctuary',
  'throne',
]
/**
 * Second monument des chapitres qui partagent un décor : rang de l'obstacle,
 * taille, rotation.
 */
const OTHER: Record<number, [number, number, number]> = {
  3: [0, 2.5, 0.6],
  7: [1, 1.7, -0.75],
  11: [1, 2.4, -0.75],
  15: [0, 2.6, 0.6],
  17: [1, 2.2, -0.75],
  19: [0, 2.3, -0.75],
  25: [0, 2.6, 0.6],
}

/** Ce que perd de rayon un chapitre entouré d'eau. */
const ISLES: Partial<Record<Theme, number>> = { water: 3.4, abyss: 4 }
/** Largeur des plages, de l'eau au pied de la pente. */
const BEACH: Partial<Record<Theme, number>> = {
  meadow: 1.5,
  forest: 1.3,
  water: 1.7,
  swamp: 1.2,
  sand: 2,
}
/** Le sable de chaque rivage, blond sauf là où le décor en change. */
const SHORE: Partial<Record<Theme, string>> = {
  lava: '#5b5560',
  crystal: '#b7a0dc',
  snow: '#dfeaf3',
  stone: '#dccfae',
  storm: '#8f98a4',
  shadow: '#9aa29c',
  throne: '#dcd3e4',
}

export const SEA = -1.05
const FLOOR = -2.1
const STEPS = 900
const HALF_U = 48
const HALF_D = 56

export const toXZ = (u: number, d: number) =>
  [(u + d) * Math.SQRT1_2, (u - d) * Math.SQRT1_2] as const
const toUD = (x: number, z: number) =>
  [(x + z) * Math.SQRT1_2, (x - z) * Math.SQRT1_2] as const
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

// ── Le chemin ───────────────────────────────────────────────────────────────

const curve = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 *
  (2 * b +
    (c - a) * t +
    (2 * a - 5 * b + 4 * c - d) * t * t +
    (3 * b - a - 3 * c + d) * t * t * t)

/** Les 250 niveaux, dix par chapitre, devant leur monument. */
export const NODES: [number, number][] = (() => {
  const stops = CENTERS.map(([u, d]) => [u + 0.6, d - 3.1])
  const last = stops.length - 1
  const stop = (k: number) => stops[Math.max(0, Math.min(last, k))]
  return stops.flatMap((_, k) =>
    Array.from({ length: 10 }, (_, i): [number, number] => {
      const g = k - 0.5 + (i + 0.5) / 10
      if (g < 0) {
        return [stops[0][0] + g * 7, stops[0][1] + g * 2]
      }
      if (g > last) {
        return [stops[last][0] + (g - last) * 2, stops[last][1]]
      }
      const b = Math.floor(g)
      const at = (axis: 0 | 1) =>
        curve(
          stop(b - 1)[axis],
          stop(b)[axis],
          stop(b + 1)[axis],
          stop(b + 2)[axis],
          g - b,
        )
      return [at(0), at(1)]
    }),
  )
})()

const trail = NODES.slice(1).flatMap(([u, d], i) =>
  Array.from({ length: 6 }, (_, t): [number, number] => [
    mix(NODES[i][0], u, t / 6),
    mix(NODES[i][1], d, t / 6),
  ]),
)
const trailCells = new Map<string, [number, number][]>()
for (const p of trail) {
  const key = `${Math.floor(p[0] / 2)},${Math.floor(p[1] / 2)}`
  trailCells.set(key, [...(trailCells.get(key) ?? []), p])
}
/** Distance au chemin, exacte à moins de 2, sinon 9. */
function toTrail(u: number, d: number): number {
  let best = 9
  for (let i = -1; i < 2; i++) {
    for (let j = -1; j < 2; j++) {
      const key = `${Math.floor(u / 2) + i},${Math.floor(d / 2) + j}`
      for (const [a, b] of trailCells.get(key) ?? []) {
        best = Math.min(best, Math.hypot(a - u, b - d))
      }
    }
  }
  return best
}

// ── Le relief ───────────────────────────────────────────────────────────────

type Region = { best: number; near: number; edge: number; far: number[] }

/** Le chapitre d'un point, aux frontières ondulées. */
function regionOf(u: number, d: number): Region {
  const wu = u + (fbm(u * 0.16 + 5, d * 0.16 + 50, 3) - 0.5) * 7
  const wd = d + (fbm(u * 0.16 + 80, d * 0.16 + 12, 3) - 0.5) * 7
  const far = CENTERS.map(([a, b]) => Math.hypot(a - wu, b - wd))
  const near = Math.min(...far)
  const best = far.indexOf(near)
  const edge = Math.min(...far.filter((_, i) => i !== best)) - near
  return { best, near, edge, far }
}

/** Le bassin d'un chapitre : 1 en son fond. */
function poolAt(i: number, u: number, d: number, edge: number): number {
  if (!POOLS.includes(THEMES[i])) {
    return 0
  }
  const x = u - (CENTERS[i][0] + (i % 2 ? 4.1 : -4.1))
  const y = d - (CENTERS[i][1] + 1.4)
  const ragged = (fbm(u * 0.5, d * 0.5 + 9 * i, 3) - 0.5) * 0.9
  return (
    smooth(1, 0.55, Math.hypot(x / 2.9, y / 2.3) + ragged) *
    smooth(0.6, 1.8, edge)
  )
}
const poolLevel = (i: number) => PLATEAU[THEMES[i]] - 0.38

/** Le profil du rivage : `s` va de la terre (négatif) au large. */
function shore(u: number, d: number, s: number, id: Theme): number {
  const wide =
    0.45 +
    (BEACH[id] ?? 0.9) * smooth(0.3, 0.62, fbm(u * 0.22 + 31, d * 0.22, 2))
  return s < wide
    ? mix(SEA + 0.26, SEA - 0.04, Math.max(0, s) / wide)
    : mix(SEA - 0.04, FLOOR, smooth(wide, wide + 1.3, s))
}

export function ground(u: number, d: number, r = regionOf(u, d)): number {
  const id = THEMES[r.best]
  let isle = 0
  let level = 0
  let sum = 0
  r.far.forEach((q, i) => {
    const w = Math.exp((r.near - q) * 1.8)
    isle += w * (ISLES[THEMES[i]] ?? 0)
    level += w * PLATEAU[THEMES[i]]
    sum += w
  })
  isle /= sum
  level /= sum
  // De grandes anses, aux contours à peine irréguliers.
  const s =
    r.near -
    (9 - isle) +
    (fbm(u * 0.22 + 3, d * 0.22 + 7, 2) - 0.5) * 6 +
    (fbm(u * 0.8 + 9, d * 0.8, 2) - 0.5) * 0.7
  // La terre descend vers la plage en pente douce.
  const land = smooth(0.3, -2.4, s)
  const steep = ['snow', 'lava', 'storm', 'throne'].includes(id) ? 1.5 : 0.6
  const way = toTrail(u, d)
  const hills = level + (fbm(u * 0.28, d * 0.28 + 20, 4) - 0.45) * steep
  const flat = mix(hills, level * 0.9, smooth(1.5, 0.5, way))
  // Le chemin reste à sec d'un chapitre à l'autre, sauf autour des îles.
  const ford = ISLES[id] ? 0 : smooth(1.3, 0.7, way) * smooth(13, 11, r.near)
  const y = mix(shore(u, d, s, id), Math.max(flat, -0.3), Math.max(land, ford))
  const pool = poolAt(r.best, u, d, r.edge) * smooth(0.5, 1.3, way) * land
  return mix(y, poolLevel(r.best) - 0.9, pool)
}

/** Distance au rivage où l'eau claire s'efface dans la mer du fond de page. */
export const OFFING = 5.4

/** Distance au rivage de chaque point sous l'eau, 0 à terre. */
function offshore(position: Float32Array, rocks: Rock[]): Float32Array {
  const side = STEPS + 1
  const at = (k: number): [number, number] => [
    (((k % side) / STEPS) * 2 - 1) * HALF_U,
    (1 - (Math.floor(k / side) / STEPS) * 2) * HALF_D,
  ]
  const deep = (k: number) => SEA - position[k * 3 + 1]
  const far = new Float32Array(side * side).fill(99)
  const from = new Float32Array(side * side * 2)
  const reach = (k: number, u: number, d: number) => {
    const [a, b] = at(k)
    const gap = Math.hypot(a - u, b - d)
    if (gap < far[k]) {
      far[k] = gap
      from[k * 2] = u
      from[k * 2 + 1] = d
    }
  }
  // Le trait de côte, là où un côté de maille passe sous l'eau…
  for (let k = 0; k < far.length; k++) {
    for (const n of [k + 1, k + side]) {
      if (n >= far.length || (n === k + 1 && n % side === 0)) {
        continue
      }
      const [p, q] = [deep(k), deep(n)]
      if (p > 0 === q > 0) {
        continue
      }
      const [a, b] = [at(k), at(n)]
      const t = p / (p - q)
      const [u, d] = [mix(a[0], b[0], t), mix(a[1], b[1], t)]
      reach(k, u, d)
      reach(n, u, d)
    }
  }
  // … puis de proche en proche, deux passes dans chaque sens.
  const spread = (k: number, n: number) => {
    if (n >= 0 && n < far.length && far[n] < 90) {
      reach(k, from[n * 2], from[n * 2 + 1])
    }
  }
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 0; k < far.length; k++) {
      for (const n of [k - 1, k - side, k - side - 1, k - side + 1]) {
        spread(k, n)
      }
    }
    for (let k = far.length - 1; k >= 0; k--) {
      for (const n of [k + 1, k + side, k + side + 1, k + side - 1]) {
        spread(k, n)
      }
    }
  }
  for (let k = 0; k < far.length; k++) {
    if (deep(k) <= 0) {
      far[k] = 0
    } else if (far[k] < OFFING) {
      const [u, d] = at(k)
      for (const r of rocks) {
        far[k] = Math.min(
          far[k],
          Math.max(0, Math.hypot(u - r.u, d - r.d) - r.size * 0.8),
        )
      }
    }
  }
  return far
}

/** Une copie plantée : position, rotation, taille, rang de son chapitre. */
export type Planted = [number, number, number, number, number, number]

type Rock = { u: number; d: number; size: number; chapter: number }

/** Des écueils au pied des falaises, par petits groupes. */
function reefs(position: Float32Array): Rock[] {
  const random = seeded('écueils')
  const open = offshore(position, [])
  const side = STEPS + 1
  const rocks: Rock[] = []
  for (let k = 0; k < 9000 && rocks.length < 190; k++) {
    const i = Math.floor(random() * side)
    const j = Math.floor(random() * side)
    const gap = open[i * side + j]
    const u = ((j / STEPS) * 2 - 1) * HALF_U
    const d = (1 - (i / STEPS) * 2) * HALF_D
    const size = 0.16 + random() ** 2 * 0.5
    if (
      gap < size * 0.5 ||
      gap > 1.7 ||
      fbm(u * 0.3 + 60, d * 0.3, 2) < 0.5 ||
      toTrail(u, d) < 1.2
    ) {
      continue
    }
    const r = regionOf(u, d)
    rocks.push({ u, d, size, chapter: r.best })
  }
  return rocks
}

export function terrain() {
  const side = STEPS + 1
  const count = side * side
  const position = new Float32Array(count * 3)
  const regions: Region[] = []
  const index: number[] = []
  for (let i = 0; i < side; i++) {
    for (let j = 0; j < side; j++) {
      const u = ((j / STEPS) * 2 - 1) * HALF_U
      const d = (1 - (i / STEPS) * 2) * HALF_D
      const k = i * side + j
      const r = regionOf(u, d)
      const [x, z] = toXZ(u, d)
      position.set([x, ground(u, d, r), z], k * 3)
      regions[k] = r
      if (i < STEPS && j < STEPS) {
        index.push(k, k + side, k + 1, k + 1, k + side, k + side + 1)
      }
    }
  }
  const soil = new BufferGeometry()
  soil.setAttribute('position', new Float32BufferAttribute(position, 3))
  soil.setIndex(index)
  soil.computeVertexNormals()

  const paint = THEMES.map((id) => {
    const t = themeOf(id)
    return {
      land: t.land.map(tint),
      cliff: t.cliff.map(tint),
      shore: tint(SHORE[id] ?? '#ecd7a2'),
    }
  })
  const color = new Color()
  const other = new Color()
  const dirt = tint('#d9bf8c')
  const sand = new Color()
  const wet = tint('#6fb0b4')
  const colors = new Float32Array(count * 3)
  for (let k = 0; k < count; k++) {
    const [x, y, z] = position.subarray(k * 3, k * 3 + 3)
    const [u, d] = toUD(x, z)
    const { far, near, best } = regions[k]
    const patch = smooth(0.3, 0.7, fbm(u * 0.6, d * 0.6, 3))
    color.setRGB(0, 0, 0)
    sand.setRGB(0, 0, 0)
    let sum = 0
    far.forEach((q, i) => {
      const w = Math.exp((near - q) * 3.2)
      if (w > 0.01) {
        sum += w
        other.lerpColors(paint[i].land[0], paint[i].land[1], patch)
        color.add(other.multiplyScalar(w))
        sand.add(other.copy(paint[i].shore).multiplyScalar(w))
      }
    })
    color.multiplyScalar(1 / sum)
    sand.multiplyScalar(1 / sum)
    // Des strates franches, plus sombres vers le pied.
    const strata = smooth(-0.25, 0.25, Math.sin(y * 13 + fbm(u, d, 2) * 6))
    other.lerpColors(paint[best].cliff[0], paint[best].cliff[1], strata)
    other.multiplyScalar(mix(0.72, 1.06, smooth(SEA + 0.2, SEA + 1.1, y)))
    const upright = soil.attributes.normal.getY(k)
    color.lerp(other, smooth(0.84, 0.66, upright))
    color.lerp(sand, smooth(0.36, 0.26, y - SEA) * smooth(0.6, 0.8, upright))
    color.lerp(wet, smooth(0.1, 0, y - SEA) * 0.45)
    if (y > SEA + 0.05) {
      const way = toTrail(u, d) + (fbm(u * 3, d * 3, 2) - 0.5) * 0.25
      color.lerp(dirt, smooth(0.62, 0.4, way) * 0.95)
    }
    color.toArray(colors, k * 3)
  }
  soil.setAttribute('color', new Float32BufferAttribute(colors, 3))
  soil.setAttribute(
    'glow',
    new Float32BufferAttribute(new Float32Array(count), 1),
  )

  const owner = Float32Array.from(regions, (r) => r.best)
  soil.setAttribute('owner', new Float32BufferAttribute(owner, 1))

  /** Une nappe à cette hauteur, là où `keep` la garde. */
  const liquid = (level: number, keep?: (k: number) => boolean) => {
    const surface = position.slice()
    const depth = new Float32Array(count)
    const course = new Float32Array(count * 3)
    for (let k = 0; k < count; k++) {
      surface[k * 3 + 1] = level
      depth[k] = level - position[k * 3 + 1]
      course.set([position[k * 3], position[k * 3 + 2], 0], k * 3)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(surface, 3))
    g.setAttribute('depth', new Float32BufferAttribute(depth, 1))
    g.setAttribute('course', new Float32BufferAttribute(course, 3))
    g.setIndex(
      keep
        ? index.filter((_, q) => {
            const at = q - (q % 3)
            return [0, 1, 2].some((c) => keep(index[at + c]))
          })
        : index,
    )
    return g
  }
  const pools = THEMES.map((id, i) => ({
    id,
    chapter: i,
    geometry: liquid(poolLevel(i), (k) => {
      const [x, y, z] = position.subarray(k * 3, k * 3 + 3)
      const r = regions[k]
      return (
        r.best === i &&
        y < poolLevel(i) &&
        poolAt(i, ...toUD(x, z), r.edge) > 0.02
      )
    }),
  })).filter((p) => p.geometry.index?.count)
  const rocks = reefs(position)
  const gap = offshore(position, rocks)
  // Au large, il n'y a que la mer du fond de page : pas de nappe.
  const sea = liquid(SEA, (k) => gap[k] < OFFING)
  sea.setAttribute('depth', new Float32BufferAttribute(gap, 1))
  return { soil, sea, pools, reefs: stacks(rocks) }
}

const tint = (c: string) => new Color(c)

/** Les écueils, trois formes par décor, taillés dans la roche du chapitre. */
function stacks(rocks: Rock[]) {
  const groves = new Map<string, Planted[]>()
  rocks.forEach(({ u, d, size, chapter }, i) => {
    const key = `${THEMES[chapter]}:${i % 3}`
    const [x, z] = toXZ(u, d)
    const list = groves.get(key) ?? []
    list.push([x, SEA + size * 0.12, z, i * 2.4, size, chapter])
    groves.set(key, list)
  })
  return [...groves].map(([key, at]) => {
    const [id, shape] = key.split(':')
    const [dark, pale] = themeOf(id as Theme).cliff
    const tall = [1, 1.5, 0.7][Number(shape)]
    const geometry = rock(1, Number(shape) + 5, {
      color: dark,
      top: pale,
      size: [1, tall, 1],
    })
    return { geometry, at }
  })
}

// ── Monuments et végétation ─────────────────────────────────────────────────

export function planting() {
  const random = seeded('monde')
  const groves = new Map<
    ReturnType<typeof propsOf>['landmark'],
    Planted[]
  >()
  const taken = CENTERS.map(([u, d]) => [u, d, 2.7])
  const landmarks = CENTERS.map(([u, d], i) => {
    const [x, z] = toXZ(u, d)
    const other = OTHER[i + 1]
    return {
      model: other
        ? blockersOf(THEMES[i])[other[0]]
        : propsOf(THEMES[i]).landmark,
      at: [x, Math.max(ground(u, d), -0.3), z] as const,
      size: other?.[1] ?? 1.18,
      turn: other?.[2] ?? -0.55,
    }
  })
  const sow = (
    i: number,
    models: ReturnType<typeof propsOf>['tall'],
    count: number,
    gap: number,
    size: number,
  ) => {
    for (let k = 0; k < count * 3; k++) {
      const a = random() * Math.PI * 2
      const far = Math.sqrt(random()) * 9.5
      const u = CENTERS[i][0] + Math.cos(a) * far
      const d = CENTERS[i][1] + Math.sin(a) * far
      const r = regionOf(u, d)
      const y = ground(u, d, r)
      const wet = y < poolLevel(i) + 0.08 && poolAt(i, u, d, r.edge) > 0.1
      const clear = gap + (models[0].height > 1.2 ? 1.15 : 0.45)
      if (
        r.best !== i ||
        y < SEA + 0.2 ||
        wet ||
        toTrail(u, d) < clear ||
        taken.some(([a, b, t]) => Math.hypot(a - u, b - d) < t + gap)
      ) {
        continue
      }
      const model = models[Math.floor(random() * models.length)]
      taken.push([u, d, gap])
      const [x, z] = toXZ(u, d)
      const turn = model.faces ? -0.75 + random() * 0.5 : random() * Math.PI * 2
      const list = groves.get(model) ?? []
      list.push([x, y - 0.03, z, turn, size * (0.8 + random() * 0.4), i])
      groves.set(model, list)
    }
  }
  THEMES.forEach((id, i) => {
    const props = propsOf(id)
    sow(i, props.tall, WOODS[id], 0.55, 0.85)
    sow(i, props.low, 34, 0.3, 0.9)
    sow(i, props.cover, 60, 0.08, 1)
  })
  return { landmarks, groves: [...groves] }
}

// ── Frontières ──────────────────────────────────────────────────────────────

/** Des points le long des frontières entre chapitres, à terre. */
export function borders(): [number, number, number][] {
  const step = 0.1
  const kept: [number, number, number][] = []
  for (let u = -42; u < 42; u += step) {
    for (let d = -36; d < 46; d += step) {
      const r = regionOf(u, d)
      if (
        (r.best === regionOf(u + step, d).best &&
          r.best === regionOf(u, d + step).best) ||
        kept.some(([a, b]) => Math.hypot(a - u, b - d) < 0.85)
      ) {
        continue
      }
      const y = ground(u, d, r)
      if (y > SEA + 0.1) {
        kept.push([u, d, y])
      }
    }
  }
  return kept
}
