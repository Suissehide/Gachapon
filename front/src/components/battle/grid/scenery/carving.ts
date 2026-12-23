// Les formes taillées de près : pierre fendue, écorce, cristal à arêtes vives.
// Elles coûtent plus cher que la boîte à modeler, et ne servent qu'à ce qu'on
// voit en grand : les obstacles du plateau.
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Vector3,
} from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { type Paint, paint } from './modeling.ts'
import { fbm, hash } from './noise.ts'

type Vec3 = readonly [number, number, number]

const TAU = Math.PI * 2
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const setTones = (geo: BufferGeometry, tones: number[] | Float32Array) =>
  geo.setAttribute('shade', new Float32BufferAttribute(tones, 1))

/** Une géométrie sans doublons, prête à être déformée d'un seul tenant. */
function welded(raw: BufferGeometry): BufferGeometry {
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  return mergeVertices(raw)
}

/** Un relief en chaque point de l'espace, sans direction privilégiée. */
const relief = (v: Vector3, scale: number, seed: number) =>
  (fbm(v.x * scale + seed, v.y * scale + v.z * scale * 0.7, 3) +
    fbm(v.z * scale - seed, v.y * scale * 0.8 - v.x * scale * 0.6, 3)) /
  2

type Crag = Paint & {
  /** Nombre de fissures qui courent sur le bloc. */
  cracks?: number
  /** Ce qui luit au fond des fissures. */
  seam?: { color: string; glow: number }
  detail?: number
}

/** Un bloc rocheux : pans francs, fissures creusées, grain irrégulier. */
export function crag(radius: number, seed: number, p: Crag): BufferGeometry {
  const { cracks = 3, seam, ...tint } = p
  const detail = p.detail ?? (radius < 0.2 ? 4 : radius < 0.45 ? 10 : 17)
  const geo = welded(new IcosahedronGeometry(1, detail))
  const pos = geo.attributes.position
  const direction = (i: number, k: number, low = -0.9) => {
    const y = low + hash(i, seed, k) * (1 - low)
    const a = hash(i, seed, k + 1) * TAU
    const r = Math.sqrt(Math.max(0, 1 - y * y))
    return new Vector3(Math.cos(a) * r, y, Math.sin(a) * r)
  }
  const planes = Array.from({ length: 17 }, (_, i) => ({
    n: direction(i, 1),
    d: 0.66 + hash(i, seed, 3) * 0.24,
  }))
  const rifts = Array.from({ length: cracks }, (_, i) => ({
    n: direction(i, 11),
    d: (hash(i, seed, 13) - 0.5) * 0.7,
    side: direction(i, 15),
  }))
  const tones = new Float32Array(pos.count)
  const heat = new Float32Array(pos.count)
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const noise = relief(v, 2.1, seed)
    const grain = relief(v, 7, seed + 9)
    let split = 0
    for (const { n, d, side } of rifts) {
      const gap = Math.abs(v.dot(n) - d + (noise - 0.5) * 0.9)
      // Une fissure s'éteint avant d'avoir fait le tour du bloc.
      const reach = smooth(-0.5, 0.1, v.dot(side))
      split = Math.max(split, (1 - smooth(0.015, 0.085, gap)) * reach)
    }
    for (const { n, d } of planes) {
      const over = v.dot(n) - d
      if (over > 0) {
        v.addScaledVector(n, -over * 0.93)
      }
    }
    v.multiplyScalar(
      radius * (1 + (grain - 0.5) * 0.1 + (noise - 0.5) * 0.12 - split * 0.1),
    )
    pos.setXYZ(i, v.x, v.y, v.z)
    tones[i] = (0.72 + grain * 0.56) * (1 - split * (seam ? 0.1 : 0.55))
    heat[i] = split
  }
  setTones(geo, tones)
  geo.setAttribute('heat', new Float32BufferAttribute(heat, 1))
  geo.computeVertexNormals()
  const made = paint(geo, tint)
  if (seam) {
    const hot = new Color(seam.color)
    const c = new Color()
    const { color, glow, heat: found } = made.attributes
    for (let i = 0; i < color.count; i++) {
      const k = smooth(0.25, 0.8, found.getX(i))
      c.fromBufferAttribute(color as Float32BufferAttribute, i).lerp(hot, k)
      color.setXYZ(i, c.r, c.g, c.b)
      glow.setX(i, seam.glow * k)
    }
  }
  made.deleteAttribute('heat')
  return made
}

type Bole = {
  /** Rayon à la hauteur `t` (0 à 1), dans la direction `a` (0 : vers +z). */
  radius: (t: number, a: number) => number
  shade?: (t: number, a: number) => number
  /** Bord haut déchiqueté : ce qu'il dépasse, selon la direction. */
  rim?: (a: number) => number
  rings?: number
  sides?: number
}

/** Un fût dressé le long d'une courbe, sculpté dans toutes les directions. */
export function bole(
  points: Vec3[],
  { radius, shade, rim, rings = 30, sides = 40 }: Bole,
  p: Paint,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((v) => new Vector3(...v)))
  const position: number[] = []
  const tones: number[] = []
  const index: number[] = []
  const c = new Vector3()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    curve.getPoint(t, c)
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU
      const r = radius(t, a)
      const up = rim ? rim(a) * smooth(0.82, 1, t) : 0
      position.push(c.x + Math.sin(a) * r, c.y + up, c.z + Math.cos(a) * r)
      tones.push(shade ? shade(t, a) : 1)
      if (i < rings) {
        const [k, next] = [i * sides + j, i * sides + ((j + 1) % sides)]
        index.push(k, next, k + sides, next, next + sides, k + sides)
      }
    }
  }
  // Le dessus : l'épaisseur du bord, puis un éventail à plat. Des sommets à
  // part, pour que l'arête reste franche.
  const edge = position.length / 3
  for (const [inner, drop] of [
    [1, 0],
    [0.86, 0.5],
    [0.84, 1],
  ]) {
    for (let j = 0; j < sides; j++) {
      const a = (j / sides) * TAU
      const r = radius(1, a) * inner
      const up = (rim ? rim(a) : 0) * (1 - drop)
      position.push(c.x + Math.sin(a) * r, c.y + up, c.z + Math.cos(a) * r)
      tones.push(rim ? 1.15 - drop * 0.25 : 0.9)
    }
  }
  position.push(c.x, c.y, c.z)
  tones.push(0.95)
  const heart = position.length / 3 - 1
  for (let j = 0; j < sides; j++) {
    const next = (j + 1) % sides
    for (const row of [edge, edge + sides]) {
      index.push(row + j, row + next, row + sides + j)
      index.push(row + next, row + sides + next, row + sides + j)
    }
    index.push(edge + 2 * sides + j, edge + 2 * sides + next, heart)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setIndex(index)
  setTones(geo, tones)
  geo.computeVertexNormals()
  return paint(geo, p)
}

/** L'écorce : de longues crêtes qui ondulent en montant. 0 au creux, 1 en crête. */
export const barkAt =
  (ridges: number, seed: number, twist = 0) =>
  (t: number, a: number): number => {
    const wave = a * ridges + t * twist + Math.sin(t * 9 + a * 2 + seed) * 0.9
    const crest = Math.abs(Math.sin(wave / 2)) ** 0.7
    // Des entailles en travers brisent les crêtes en plaques.
    const plate = Math.abs(
      Math.sin(t * 17 + Math.floor(wave / TAU) * 2.4 + seed),
    )
    return crest * (0.72 + 0.28 * smooth(0, 0.3, plate))
  }

/** Une pierre de taille usée : angles ronds, coins épaufrés, faces piquées. */
export function hewn(
  w: number,
  h: number,
  d: number,
  seed: number,
  p: Paint,
): BufferGeometry {
  const parts = (v: number) => Math.min(12, Math.max(3, Math.round(v / 0.075)))
  const geo = welded(new BoxGeometry(w, h, d, parts(w), parts(h), parts(d)))
  const half = new Vector3(w / 2, h / 2, d / 2)
  const r = Math.min(0.05, Math.min(w, h, d) * 0.22)
  const pos = geo.attributes.position
  const tones = new Float32Array(pos.count)
  const chips = [0, 1, 2].map((i) => {
    const corner = new Vector3(
      hash(i, seed, 1) > 0.5 ? 1 : -1,
      hash(i, seed, 2) > 0.3 ? 1 : -1,
      hash(i, seed, 3) > 0.35 ? 1 : -1,
    )
    const n = corner
      .clone()
      .add(new Vector3(hash(i, seed, 4), hash(i, seed, 5), hash(i, seed, 6)))
      .normalize()
    const bite = Math.min(w, h, d) * (0.1 + hash(i, seed, 7) * 0.26)
    return { n, d: corner.multiply(half).dot(n) - bite }
  })
  const v = new Vector3()
  const core = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    core.set(
      Math.max(-half.x + r, Math.min(half.x - r, v.x)),
      Math.max(-half.y + r, Math.min(half.y - r, v.y)),
      Math.max(-half.z + r, Math.min(half.z - r, v.z)),
    )
    v.sub(core)
    const edge = v.lengthSq() > 0 ? v.normalize() : v
    const pit = relief(core, 6, seed)
    v.copy(core).addScaledVector(edge, r * (0.6 + pit * 0.75))
    let raw = 0
    for (const { n, d: at } of chips) {
      const over = v.dot(n) - at
      if (over > 0) {
        v.addScaledVector(n, -over)
        raw = 0.14
      }
    }
    pos.setXYZ(i, v.x, v.y, v.z)
    tones[i] = 0.7 + pit * 0.52 + raw
  }
  setTones(geo, tones)
  geo.computeVertexNormals()
  return paint(geo, p)
}

/** Une planche veinée, dans sa plus grande longueur. */
export function plank(
  w: number,
  h: number,
  d: number,
  seed: number,
  p: Paint,
): BufferGeometry {
  const long = Math.max(w, h, d)
  const parts = (v: number) => (v === long ? 5 : v > 0.07 ? 6 : 1)
  const geo = new BoxGeometry(w, h, d, parts(w), parts(h), parts(d))
  const pos = geo.attributes.position
  const tones = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    // La veine suit la longueur : seules les deux autres cotes la changent.
    const across =
      (w === long ? 0 : x * 71) +
      (h === long ? 0 : y * 71) +
      (d === long ? 0 : z * 71)
    const along = w === long ? x : h === long ? y : z
    tones[i] =
      0.76 +
      hash(Math.round(across), seed) * 0.4 +
      Math.sin(along * 9 + seed * 2) * 0.05
  }
  setTones(geo, tones)
  return paint(geo, p)
}

/** Un cristal irrégulier : pans inégaux, pointe décentrée, arêtes claires. */
export function gem(
  r: number,
  h: number,
  seed: number,
  p: Paint,
): BufferGeometry {
  const SIDES = 6
  const corners = Array.from({ length: SIDES }, (_, i) => ({
    a: ((i + (hash(i, seed, 1) - 0.5) * 0.34) / SIDES) * TAU,
    r: r * (0.86 + hash(i, seed, 2) * 0.24),
    // L'épaule où le pan bascule vers la pointe.
    y: h * (0.6 + hash(i, seed, 3) * 0.2),
  }))
  const tip = new Vector3(
    (hash(1, seed, 4) - 0.5) * r * 0.7,
    h,
    (hash(2, seed, 4) - 0.5) * r * 0.7,
  )
  const position: number[] = []
  const tones: number[] = []
  const face = (tone: number, ...vs: Vector3[]) => {
    for (const k of vs.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
      position.push(...vs[k].toArray())
      tones.push(tone)
    }
  }
  /** Un point de l'arête `i`, d'un côté ou de l'autre de son biseau. */
  const at = (i: number, side: number, y: number, k: number) => {
    const c = corners[(i + SIDES) % SIDES]
    const a = c.a + side * 0.075
    return new Vector3(Math.sin(a) * c.r * k, y, Math.cos(a) * c.r * k)
  }
  const near = (i: number, side: number) =>
    at(i, side, corners[(i + SIDES) % SIDES].y, 1).lerp(tip, 0.94)
  for (let i = 0; i < SIDES; i++) {
    const [y, next] = [corners[i].y, corners[(i + 1) % SIDES].y]
    const tone = 0.8 + hash(i, seed, 5) * 0.32
    face(
      tone,
      at(i, 1, 0, 0.78),
      at(i + 1, -1, 0, 0.78),
      at(i + 1, -1, next, 1),
      at(i, 1, y, 1),
    )
    face(
      tone * 1.14,
      at(i, 1, y, 1),
      at(i + 1, -1, next, 1),
      near(i + 1, -1),
      near(i, 1),
    )
    // Les biseaux accrochent la lumière.
    face(
      1.5,
      at(i, -1, 0, 0.78),
      at(i, 1, 0, 0.78),
      at(i, 1, y, 1),
      at(i, -1, y, 1),
    )
    face(1.55, at(i, -1, y, 1), at(i, 1, y, 1), near(i, 1), near(i, -1))
    face(1.5, near(i, -1), near(i, 1), tip)
    face(1.3, near(i, 1), near(i + 1, -1), tip)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.computeVertexNormals()
  setTones(geo, tones)
  return paint(geo, { flat: true, ...p })
}

type Husk = {
  /** Contour de la coupe, dans la direction `a` (0 : vers +x, tour vers +y). */
  outline: (a: number) => readonly [number, number]
  /** Du dos vers le cœur : part du contour, et profondeur. */
  rows: readonly (readonly [number, number])[]
  /** Ce que le relief ajoute au rayon, selon le point. */
  bump?: (v: Vector3) => number
  shade?: (v: Vector3) => number
  sides?: number
}

/** Une coque posée de face, sculptée en anneaux : croûte, tranche ou creux. */
export function husk(
  { outline, rows, bump, shade, sides = 64 }: Husk,
  p: Paint,
): BufferGeometry {
  const position: number[] = []
  const tones: number[] = []
  const index: number[] = []
  const v = new Vector3()
  rows.forEach(([k, z], i) => {
    for (let j = 0; j < sides; j++) {
      const [x, y] = outline((j / sides) * TAU)
      v.set(x * k, y * k, z)
      const swell = bump ? 1 + bump(v) : 1
      position.push(v.x * swell, v.y * swell, v.z * swell)
      tones.push(shade ? shade(v) : 1)
      if (i < rows.length - 1) {
        const [a, next] = [i * sides + j, i * sides + ((j + 1) % sides)]
        index.push(a, next, a + sides, next, next + sides, a + sides)
      }
    }
  })
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setIndex(index)
  setTones(geo, tones)
  geo.computeVertexNormals()
  return paint(geo, p)
}

/** Une pierre taillée en brillant : couronne, ceinture et culasse à facettes. */
export function brilliant(
  r: number,
  up: number,
  down: number,
  seed: number,
  p: Paint,
): BufferGeometry {
  const SIDES = 8
  const row = (k: number, y: number, turn: number) =>
    Array.from({ length: SIDES }, (_, i) => {
      const a = ((i + turn) / SIDES) * TAU
      return new Vector3(Math.sin(a) * r * k, y, Math.cos(a) * r * k)
    })
  const crown = row(0.62, up * 0.55, 0)
  const girdle = row(1, 0, 0.5)
  const pavilion = row(0.6, -down * 0.48, 1)
  const [top, bottom] = [new Vector3(0, up, 0), new Vector3(0, -down, 0)]
  const position: number[] = []
  const tones: number[] = []
  const facet = (k: number, ...vs: Vector3[]) => {
    const tone = 0.7 + hash(k, position.length, seed) * 0.75
    for (const v of vs) {
      position.push(...v.toArray())
      tones.push(tone)
    }
  }
  for (let i = 0; i < SIDES; i++) {
    const n = (i + 1) % SIDES
    facet(1, crown[i], crown[n], top)
    facet(2, girdle[i], crown[n], crown[i])
    facet(3, girdle[i], girdle[n], crown[n])
    facet(4, pavilion[i], girdle[n], girdle[i])
    facet(5, pavilion[i], pavilion[n], girdle[n])
    facet(6, bottom, pavilion[n], pavilion[i])
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.computeVertexNormals()
  setTones(geo, tones)
  return paint(geo, { flat: true, ...p })
}

/** Le relief de la roche, pour les formes composées ailleurs. */
export const roughness = (v: Vector3, scale: number, seed: number) =>
  relief(v, scale, seed) - 0.5
