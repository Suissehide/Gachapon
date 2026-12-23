// Une petite boîte à modeler : chaque décor est une liste de formes peintes
// au sommet (couleur, dégradé, lueur), fondues en une seule géométrie. Tout le
// décor partage ainsi un seul matériau et se dessine en quelques appels.
import {
  BoxGeometry,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  IcosahedronGeometry,
  Matrix4,
  Quaternion,
  TubeGeometry,
  Vector3,
} from 'three'
import {
  mergeGeometries,
  mergeVertices,
} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { hash } from './noise.ts'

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
  const c = new Color()
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(base, top, smooth(0, 1, (pos.getY(i) - low) / span))
    if (cap) {
      c.lerp(cap, smooth(0.35, 0.7, normal.getY(i)))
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
  return geo
}

export function fuse(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(parts)
  for (const part of parts) {
    part.dispose()
  }
  return merged
}

/** Une boule cabossée : feuillage, neige, rocher roulé. */
export function blob(
  radius: number,
  seed: number,
  bump: number,
  p: Paint,
  detail = 2,
): BufferGeometry {
  const raw = new IcosahedronGeometry(radius, detail)
  raw.deleteAttribute('uv')
  raw.deleteAttribute('normal')
  const geo = mergeVertices(raw)
  const pos = geo.attributes.position
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n = v.clone().normalize()
    const wave =
      Math.sin(n.x * 3.1 + seed) * Math.sin(n.y * 3.7 + seed * 2.3) +
      Math.sin(n.z * 4.3 + seed * 1.7) * 0.7 +
      Math.sin((n.x + n.z) * 7.1 + seed * 3.1) * 0.35
    v.multiplyScalar(1 + wave * bump)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return paint(geo, p)
}

/** Un rocher : une boule rabotée par quelques plans, aux arêtes franches. */
export function rock(radius: number, seed: number, p: Paint): BufferGeometry {
  // Un caillou n'a pas besoin des facettes d'un rocher.
  const raw = new IcosahedronGeometry(
    1,
    radius < 0.15 ? 1 : radius < 0.4 ? 2 : 4,
  )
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
        v.addScaledVector(n, -over * 0.94)
      }
    }
    v.multiplyScalar(radius)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return paint(geo, p)
}

/** Une branche ou un tronc courbe, qui s'affine vers le bout. */
export function limb(
  points: Vec3[],
  from: number,
  to: number,
  p: Paint,
): BufferGeometry {
  const curve = new CatmullRomCurve3(points.map((v) => new Vector3(...v)))
  const rings = points.length * 3
  const sides = 7
  const geo = new TubeGeometry(curve, rings, 1, sides, false)
  const pos = geo.attributes.position
  const center = new Vector3()
  const v = new Vector3()
  for (let i = 0; i <= rings; i++) {
    curve.getPointAt(i / rings, center)
    const r = from + (to - from) * (i / rings)
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j
      v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(r).add(center)
      pos.setXYZ(k, v.x, v.y, v.z)
    }
  }
  return paint(geo, p)
}

export const box = (w: number, h: number, d: number, p: Paint) =>
  paint(new BoxGeometry(w, h, d), { flat: true, ...p })

export const cone = (r: number, h: number, sides: number, p: Paint) =>
  paint(new ConeGeometry(r, h, sides, 1), p)

export const drum = (
  top: number,
  bottom: number,
  h: number,
  sides: number,
  p: Paint,
) => paint(new CylinderGeometry(top, bottom, h, sides, 1), p)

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
