import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three'

const fract = (n: number) => n - Math.floor(n)

/** Un nombre stable dans [0, 1[ pour un point entier : rien ne bouge d'un rendu à l'autre. */
export const hash = (x: number, y: number, salt = 0) =>
  fract(Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453)

/** Suite pseudo-aléatoire reproductible, tirée d'un texte (l'id du plateau). */
export function seeded(text: string): () => number {
  let state = 2166136261
  for (const char of text) {
    state = Math.imul(state ^ char.charCodeAt(0), 16777619)
  }
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Bruit de valeur lissé, dans [0, 1]. `period` le fait se répéter. */
function valueNoise(x: number, y: number, period = 0): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const u = (x - xi) ** 2 * (3 - 2 * (x - xi))
  const v = (y - yi) ** 2 * (3 - 2 * (y - yi))
  const wrap = (n: number) => (period ? ((n % period) + period) % period : n)
  const at = (dx: number, dy: number) => hash(wrap(xi + dx), wrap(yi + dy))
  const top = at(0, 0) + (at(1, 0) - at(0, 0)) * u
  const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * u
  return top + (bottom - top) * v
}

/** Plusieurs octaves de bruit, dans [0, 1]. */
export function fbm(x: number, y: number, octaves = 3, period = 0): number {
  let sum = 0
  let weight = 0
  for (let i = 0; i < octaves; i++) {
    const f = 2 ** i
    sum += valueNoise(x * f + i * 17, y * f + i * 17, period * f) / f
    weight += 1 / f
  }
  return sum / weight
}

const TEX_SIZE = 128
let shared: DataTexture | null = null

/** Distances aux deux germes les plus proches, sur une grille qui se répète. */
function cellular(x: number, y: number, period: number): [number, number] {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  let near = 9
  let second = 9
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      const cx = (xi + dx + period) % period
      const cy = (yi + dy + period) % period
      const d = Math.hypot(
        xi + dx + hash(cx, cy, 1) - x,
        yi + dy + hash(cx, cy, 2) - y,
      )
      if (d < near) {
        second = near
        near = d
      } else if (d < second) {
        second = d
      }
    }
  }
  return [near, second]
}

/**
 * La texture de bruit que tout le décor partage, répétable :
 * R nuages, G grain fin, B bord des cellules (craquelures), A centre des cellules.
 */
export function noiseTexture(): DataTexture {
  if (shared) {
    return shared
  }
  const data = new Uint8Array(TEX_SIZE * TEX_SIZE * 4)
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const u = x / TEX_SIZE
      const v = y / TEX_SIZE
      const [near, second] = cellular(u * 6, v * 6, 6)
      const i = (y * TEX_SIZE + x) * 4
      data[i] = fbm(u * 4, v * 4, 4, 4) * 255
      data[i + 1] = fbm(u * 16, v * 16, 3, 16) * 255
      data[i + 2] = Math.min(1, (second - near) * 1.6) * 255
      data[i + 3] = Math.min(1, near) * 255
    }
  }
  const texture = new DataTexture(data, TEX_SIZE, TEX_SIZE)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  shared = texture
  return texture
}
