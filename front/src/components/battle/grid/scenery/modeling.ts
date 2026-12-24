// Une petite boîte à modeler : chaque décor est une liste de formes peintes
// au sommet (couleur, dégradé, lueur), fondues en une seule géométrie. Tout le
// décor partage ainsi un seul matériau et se dessine en quelques appels.
import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { fbm, hash } from './noise.ts'
import { type Skin, skinOf } from './skins.ts'

type Vec3 = readonly [number, number, number]

export type Paint = {
  /** Teinte du bas de la forme. */
  color: string
  /** Teinte du haut ; la même que `color` si omise. */
  top?: string
  /** Ce qui se dépose sur les faces tournées vers le ciel (neige, mousse). */
  cap?: string
  /** Part de lumière propre, de 0 à 1 et plus. */
  glow?: number
  at?: Vec3
  turn?: Vec3
  size?: number | Vec3
  /** Facettes nettes (pierre taillée, cristal) au lieu d'un relief adouci. */
  flat?: boolean
  /** Des strates : une teinte par couche, qui ondulent un peu. */
  bands?: { colors: string[]; pitch: number }
  /** Le dessin de la matière, tracé au pixel (voir `skins.ts`). */
  skin?: Skin
}

/**
 * Chaque décor est modelé deux fois : en fin pour les abords du plateau, en
 * simple pour le lointain, où le détail ne se voit pas mais coûte autant.
 */
let fine = true
export const isFine = () => fine
export function modelAt<T>(detailed: boolean, build: () => T): T {
  fine = detailed
  try {
    return build()
  } finally {
    fine = true
  }
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Pose, oriente et peint une forme. */
export function paint(source: BufferGeometry, p: Paint): BufferGeometry {
  const size = p.size ?? 1
  const scale =
    typeof size === 'number'
      ? new Vector3(size, size, size)
      : new Vector3(...size)
  let geo = source
  if (p.skin) {
    geo = geo.index ? geo.toNonIndexed() : geo
    geo.setAttribute('skin', skinOf(geo, p.skin, p.at))
  }
  geo.applyMatrix4(
    new Matrix4().compose(
      new Vector3(...(p.at ?? [0, 0, 0])),
      new Quaternion().setFromEuler(new Euler(...(p.turn ?? [0, 0, 0]))),
      scale,
    ),
  )
  if (geo.index) {
    geo = geo.toNonIndexed()
  }
  if (p.flat) {
    geo.computeVertexNormals()
  }
  geo.computeBoundingBox()
  const box = geo.boundingBox
  const low = box?.min.y ?? 0
  const span = Math.max(1e-3, (box?.max.y ?? 1) - low)
  const pos = geo.attributes.position
  const normal = geo.attributes.normal
  const base = new Color(p.color)
  const top = new Color(p.top ?? p.color)
  const cap = p.cap ? new Color(p.cap) : null
  const layers = p.bands?.colors.map((v) => new Color(v)) ?? []
  const c = new Color()
  const colors = new Float32Array(pos.count * 3)
  // Nuance propre à chaque sommet, posée par la forme elle-même.
  const shade = geo.attributes.shade
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(base, top, smooth(0, 1, (pos.getY(i) - low) / span))
    if (p.bands) {
      const wave = Math.sin(pos.getX(i) * 4 + pos.getZ(i) * 3) * 0.12
      const layer = Math.floor(pos.getY(i) / p.bands.pitch + wave)
      c.lerp(layers[Math.abs(layer) % layers.length], 0.75)
    }
    if (cap) {
      c.lerp(cap, smooth(0.35, 0.7, normal.getY(i)))
    }
    if (shade) {
      c.multiplyScalar(shade.getX(i))
    }
    c.toArray(colors, i * 3)
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geo.setAttribute(
    'glow',
    new Float32BufferAttribute(
      new Float32Array(pos.count).fill(p.glow ?? 0),
      1,
    ),
  )
  geo.deleteAttribute('uv')
  geo.deleteAttribute('shade')
  return geo
}

export function fuse(parts: BufferGeometry[]): BufferGeometry {
  // Une seule pièce dessinée suffit : les autres déclarent qu'elles ne le sont pas.
  if (parts.some((g) => g.attributes.skin)) {
    for (const part of parts) {
      if (!part.attributes.skin) {
        const none = new Float32Array(part.attributes.position.count * 3)
        part.setAttribute('skin', new Float32BufferAttribute(none, 3))
      }
    }
  }
  const merged = mergeGeometries(parts)
  for (const part of parts) {
    part.dispose()
  }
  return merged
}

/** Le relief d'une boule cabossée, dans une direction donnée. */
const lumps = (n: Vector3, seed: number, bump: number) =>
  1 +
  bump *
    (Math.sin(n.x * 3.1 + seed) * Math.sin(n.y * 3.7 + seed * 2.3) +
      Math.sin(n.z * 4.3 + seed * 1.7) * 0.7 +
      Math.sin((n.x + n.z) * 7.1 + seed * 3.1) * 0.35)

function lumpy(radius: number, seed: number, bump: number, detail: number) {
  const raw = new IcosahedronGeometry(
    radius,
    fine ? detail : Math.ceil(detail / 2),
  )
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const geo = mergeVertices(raw)
  const pos = geo.attributes.position
  const v = new Vector3()
  const n = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    v.multiplyScalar(lumps(n.copy(v).normalize(), seed, bump))
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

/** Une boule cabossée : neige, mousse, chapeau de champignon. */
export const blob = (
  radius: number,
  seed: number,
  bump: number,
  p: Paint,
  detail = 4,
): BufferGeometry => paint(lumpy(radius, seed, bump, detail), p)

/** Longueur d'une feuille, et feuilles au mètre carré de houppier. */
const LEAF = 0.15
const LEAF_DENSITY = 42

/**
 * Un houppier : la boule cabossée, couverte de petites feuilles couchées sur
 * elle. Elles gardent l'éclairage de la boule, le volume reste doux.
 */
export function foliage(
  radius: number,
  seed: number,
  bump: number,
  p: Paint,
): BufferGeometry {
  // Une petite boule se cache sous ses feuilles.
  const body = lumpy(radius, seed, bump, fine || radius > 0.7 ? 3 : 2)
  // De loin, trois fois moins de feuilles, plus grandes.
  const [share, grow] = fine ? [1, 1] : [0.34, 1.7]
  const count = Math.round(
    (4 * Math.PI * radius * radius * LEAF_DENSITY + 14) * share,
  )
  const position: number[] = []
  const normal: number[] = []
  const shade: number[] = []
  const n = new Vector3()
  const t = new Vector3()
  const side = new Vector3()
  const at = new Vector3()
  const push = (v: Vector3, tone: number) => {
    position.push(v.x, v.y, v.z)
    normal.push(n.x, n.y, n.z)
    shade.push(tone)
  }
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count
    const a = i * 2.39996 + seed
    const r = Math.sqrt(1 - y * y)
    n.set(Math.cos(a) * r, y, Math.sin(a) * r)
    const jitter = hash(i, seed, 7)
    // Les feuilles pendent un peu, chacune à sa façon.
    t.set(hash(i, seed, 8) - 0.5, -0.35, jitter - 0.5)
    t.addScaledVector(n, -t.dot(n)).normalize()
    side.crossVectors(n, t)
    const long = LEAF * grow * (0.75 + jitter * 0.6)
    const base = n.clone().multiplyScalar(radius * lumps(n, seed, bump) * 0.985)
    const tip = base.clone().addScaledVector(t, long).addScaledVector(n, 0.07)
    const mid = (s: number) =>
      at
        .copy(base)
        .addScaledVector(t, long * 0.5)
        .addScaledVector(side, long * 0.32 * s)
        .addScaledVector(n, 0.045)
        .clone()
    const tone = 0.82 + jitter * 0.36
    for (const v of [base, tip, mid(1), base, mid(-1), tip]) {
      push(v, tone)
    }
  }
  const leaves = new BufferGeometry()
  leaves.setAttribute('position', new Float32BufferAttribute(position, 3))
  leaves.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  leaves.setAttribute('shade', new Float32BufferAttribute(shade, 1))
  const inner = body.toNonIndexed()
  inner.setAttribute(
    'shade',
    new Float32BufferAttribute(
      new Float32Array(inner.attributes.position.count).fill(0.86),
      1,
    ),
  )
  return paint(mergeGeometries([inner, leaves]), p)
}

/** Un rocher : une boule rabotée par quelques plans, aux arêtes franches. */
export function rock(radius: number, seed: number, p: Paint): BufferGeometry {
  // Un caillou n'a pas besoin des facettes d'un rocher.
  const detail = radius < 0.15 ? 2 : radius < 0.4 ? 4 : 7
  const plain = radius < 0.15 ? 0 : Math.ceil(detail / 2)
  const raw = new IcosahedronGeometry(1, fine ? detail : plain)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const geo = mergeVertices(raw)
  const pos = geo.attributes.position
  const planes = Array.from({ length: 13 }, (_, i) => {
    const y = hash(i, seed, 1) * 2 - 0.9
    const a = hash(i, seed, 2) * Math.PI * 2
    return {
      n: new Vector3(Math.cos(a), y, Math.sin(a)).normalize(),
      d: 0.62 + hash(i, seed, 3) * 0.26,
    }
  })
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    for (const { n, d } of planes) {
      const over = v.dot(n) - d
      if (over > 0) {
        v.addScaledVector(n, -over * 0.86)
      }
    }
    // Un grain léger casse les faces trop lisses.
    v.multiplyScalar(
      radius * (1 + (fbm(v.x * 4 + seed, v.y * 4 + v.z * 3, 2) - 0.5) * 0.09),
    )
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return paint(geo, p)
}

type Tube = {
  /** Rayon à la fraction `t` du parcours, pour l'angle `a`. */
  radius: (t: number, a: number) => number
  rings: number
  sides: number
  shade?: (t: number, a: number) => number
}

/** Un tube le long d'une courbe, au rayon libre. */
function tube(points: Vec3[], { radius, rings, sides, shade }: Tube) {
  const curve = new CatmullRomCurve3(points.map((v) => new Vector3(...v)))
  const geo = new TubeGeometry(curve, rings, 1, sides, false)
  const pos = geo.attributes.position
  const tones = new Float32Array(pos.count).fill(1)
  const center = new Vector3()
  const v = new Vector3()
  for (let i = 0; i <= rings; i++) {
    const t = i / rings
    curve.getPointAt(t, center)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      const a = ((j % sides) / sides) * Math.PI * 2
      v.fromBufferAttribute(pos, k).sub(center)
      v.multiplyScalar(radius(t, a)).add(center)
      pos.setXYZ(k, v.x, v.y, v.z)
      tones[k] = shade ? shade(t, a) : 1
    }
  }
  geo.setAttribute('shade', new Float32BufferAttribute(tones, 1))
  geo.computeVertexNormals()
  return geo
}

/** Une branche ou un tronc courbe, qui s'affine vers le bout. */
export function limb(
  points: Vec3[],
  from: number,
  to: number,
  p: Paint,
  /** Anneaux d'écorce, comme sur un palmier. */
  knots = 0,
): BufferGeometry {
  const rings = fine
    ? Math.max(points.length * 4, knots * 4)
    : Math.max(points.length, knots)
  return paint(
    tube(points, {
      rings,
      sides: fine ? 10 : from < 0.06 ? 4 : 5,
      radius: (t, a) =>
        (from + (to - from) * t) *
        (1 +
          (knots && fine ? ((t * knots) % 1) * 0.2 : Math.sin(a * 3) * 0.06)),
      shade: (t) => (knots ? 0.82 + ((t * knots) % 1) * 0.3 : 1),
    }),
    p,
  )
}

/** Une tige charnue et côtelée, au bout rond : un bras de cactus. */
export function stem(points: Vec3[], r: number, p: Paint): BufferGeometry {
  const RIBS = 11
  let length = 0
  for (let i = 1; i < points.length; i++) {
    length += Math.hypot(...points[i].map((v, axis) => v - points[i - 1][axis]))
  }
  // La part du parcours où la tige se referme en dôme.
  const dome = Math.min(0.5, (r * 1.15) / length)
  const rib = (a: number) => Math.abs(Math.cos((a * RIBS) / 2))
  return paint(
    tube(points, {
      rings: fine ? 28 : 12,
      sides: fine ? RIBS * 3 : 9,
      radius: (t, a) => {
        const end = Math.max(0, (t - (1 - dome)) / dome)
        return (
          r * Math.sqrt(Math.max(0, 1 - end * end)) * (0.88 + rib(a) * 0.16)
        )
      },
      shade: (_, a) => (fine ? 0.74 + rib(a) * 0.34 : 1),
    }),
    p,
  )
}

/**
 * Une lame effilée à deux faces, posée de `from` à `to` : foliole, pétale.
 * Sa normale regarde le ciel, l'éclairage reste doux.
 */
export function blade(
  from: Vec3,
  to: Vec3,
  width: number,
  p: Paint & { tone?: number },
): BufferGeometry {
  const a = new Vector3(...from)
  const b = new Vector3(...to)
  const along = b.clone().sub(a)
  const side = new Vector3(-along.z, 0, along.x)
  if (side.lengthSq() < 1e-6) {
    side.set(1, 0, 0)
  }
  side.normalize().multiplyScalar(width / 2)
  const mid = a.clone().addScaledVector(along, 0.4)
  mid.y += along.length() * 0.06
  const l = mid.clone().add(side)
  const r = mid.clone().sub(side)
  const up = new Vector3().crossVectors(side, along).normalize()
  if (up.y < 0) {
    up.negate()
  }
  up.y += 0.5
  up.normalize()
  const faces = [a, l, b, a, b, r, a, b, l, a, r, b]
  const geo = new BufferGeometry()
  geo.setAttribute(
    'position',
    new Float32BufferAttribute(
      faces.flatMap((v) => v.toArray()),
      3,
    ),
  )
  geo.setAttribute(
    'normal',
    new Float32BufferAttribute(
      faces.flatMap(() => up.toArray()),
      3,
    ),
  )
  geo.setAttribute(
    'shade',
    new Float32BufferAttribute(new Array(12).fill(p.tone ?? 1), 1),
  )
  return paint(geo, p)
}

/**
 * Un pavé aux arêtes chanfreinées. Chaque chanfrein reprend les normales des
 * faces qu'il relie : les faces restent planes, seules les arêtes accrochent
 * la lumière.
 */
function chamfered(w: number, h: number, d: number): BufferGeometry {
  const half = [w / 2, h / 2, d / 2]
  const r = Math.min(0.035, Math.min(w, h, d) / 4)
  const position: number[] = []
  const normal: number[] = []
  const SIGNS = [-1, 1] as const
  type Corner = { at: Vector3; n: Vector3 }
  /** Le sommet d'un coin qui appartient à la face de l'axe donné. */
  const corner = (signs: readonly number[], axis: number): Corner => ({
    at: new Vector3(
      ...([0, 1, 2].map((k) => signs[k] * (half[k] - (k === axis ? 0 : r))) as [
        number,
        number,
        number,
      ]),
    ),
    n: new Vector3().setComponent(axis, signs[axis]),
  })
  const triangle = (a: Corner, b: Corner, c: Corner) => {
    const out = new Vector3()
      .crossVectors(b.at.clone().sub(a.at), c.at.clone().sub(a.at))
      .dot(a.n.clone().add(b.n).add(c.n))
    for (const v of out >= 0 ? [a, b, c] : [a, c, b]) {
      position.push(...v.at.toArray())
      normal.push(...v.n.toArray())
    }
  }
  const quad = (a: Corner, b: Corner, c: Corner, e: Corner) => {
    triangle(a, b, c)
    triangle(b, e, c)
  }
  /** Les signes d'un coin, donnés axe par axe. */
  const signs = (i: number, si: number, j: number, sj: number, sk: number) => {
    const all = [sk, sk, sk]
    all[i] = si
    all[j] = sj
    return all
  }
  for (const axis of [0, 1, 2]) {
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
    for (const s of SIGNS) {
      const at = (su: number, sv: number) =>
        corner(signs(axis, s, u, su, sv), axis)
      quad(at(-1, -1), at(1, -1), at(-1, 1), at(1, 1))
      // Les quatre arêtes parallèles à `v`, entre cette face et celle de `u`.
      for (const su of SIGNS) {
        const edge = (sv: number, of: number) =>
          corner(signs(axis, s, u, su, sv), of)
        quad(edge(-1, axis), edge(-1, u), edge(1, axis), edge(1, u))
        if (axis === 0) {
          for (const sv of SIGNS) {
            triangle(edge(sv, axis), edge(sv, u), edge(sv, v))
          }
        }
      }
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(position, 3))
  geo.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  return geo
}

/** Une pièce taillée, aux arêtes adoucies. */
export const box = (w: number, h: number, d: number, p: Paint) =>
  fine
    ? paint(chamfered(w, h, d), p)
    : paint(new BoxGeometry(w, h, d), { flat: true, ...p })

export const cone = (r: number, h: number, sides: number, p: Paint) =>
  paint(
    new ConeGeometry(r, h, fine && !p.flat ? Math.max(28, sides) : sides, 1),
    p,
  )

/** Un fût aux bords chanfreinés. */
export function drum(
  top: number,
  bottom: number,
  h: number,
  sides: number,
  p: Paint,
): BufferGeometry {
  const count = fine && !p.flat ? Math.max(sides, 24) : sides
  if (!fine || Math.min(top, bottom) < 0.06) {
    return paint(new CylinderGeometry(top, bottom, h, count, 1), p)
  }
  const bevel = Math.min(0.035, h / 5, Math.min(top, bottom) / 4)
  const profile = [
    [0, -h / 2],
    [bottom - bevel, -h / 2],
    [bottom, -h / 2 + bevel],
    [top, h / 2 - bevel],
    [top - bevel, h / 2],
    [0, h / 2],
  ].map(([x, y]) => new Vector2(x, y))
  // Bandes séparées : chaque arête reste nette sous une lumière douce.
  const bands = profile
    .slice(1)
    .map((to, i) => new LatheGeometry([profile[i], to], count))
  return paint(mergeGeometries(bands), p)
}

/** Un fût de colonne, creusé de cannelures. */
export function pillar(
  top: number,
  bottom: number,
  h: number,
  p: Paint,
): BufferGeometry {
  const FLUTES = 14
  const sides = fine ? FLUTES * 4 : 10
  const geo = new CylinderGeometry(top, bottom, h, sides, fine ? 4 : 1)
  if (fine) {
    const pos = geo.attributes.position
    const tones = new Float32Array(pos.count)
    for (let i = 0; i < pos.count; i++) {
      const [x, z] = [pos.getX(i), pos.getZ(i)]
      const dip = Math.abs(Math.sin((Math.atan2(z, x) * FLUTES) / 2))
      const k = 0.93 + dip * 0.09
      pos.setX(i, x * k)
      pos.setZ(i, z * k)
      tones[i] = 0.8 + dip * 0.24
    }
    geo.setAttribute('shade', new Float32BufferAttribute(tones, 1))
    geo.computeVertexNormals()
  }
  return paint(geo, p)
}

/** Un prisme de cristal : un fût à facettes et sa pointe, posé sur sa base. */
export function shard(
  r: number,
  h: number,
  p: Paint,
  sides = 6,
): BufferGeometry {
  const shaft = new CylinderGeometry(r, r * 0.72, h * 0.72, sides, 1)
  shaft.translate(0, h * 0.36, 0)
  const tip = new ConeGeometry(r, h * 0.28, sides, 1)
  tip.translate(0, h * 0.86, 0)
  const merged = mergeGeometries([shaft, tip])
  return paint(merged, { flat: true, ...p })
}
