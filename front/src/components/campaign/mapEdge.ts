// Le bord de la carte du monde : la mer y est peinte jusqu'où le pinceau est
// allé, le reste est du papier. Toujours le même tracé pour une même taille.

const fract = (n: number) => n - Math.floor(n)
/** Un nombre stable dans [0, 1[ ; celui des décors 3D chargerait `three` ici. */
const hash = (x: number, y: number) =>
  fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)

/** Bruit lissé entre deux entiers, dans [-0.5, 0.5]. */
const wave = (x: number, salt: number) => {
  const i = Math.floor(x)
  const t = x - i
  const s = t * t * (3 - 2 * t)
  return hash(i, salt) * (1 - s) + hash(i + 1, salt) * s - 0.5
}

/** Pas du tracé, en pixels. */
const STEP = 5

export type MapEdge = {
  /** Contour de la mer peinte. */
  shore: string
  /** Un second passage de pinceau, plus dilué, qui déborde du premier. */
  wash: string
  /** Vaguelettes à l'encre, dans la marge de papier. */
  waves: string
}

export function mapEdge(width: number, height: number): MapEdge {
  const inset = Math.min(58, Math.max(24, Math.min(width, height) * 0.066))
  // À gauche et à droite les poils du pinceau s'étirent ; en haut et en bas, le
  // bord ondule.
  const outline = (at: number, salt: number) => {
    const long = (a: number, s: number) =>
      at +
      wave(a / 130, s) * inset * 0.75 +
      wave(a / 34, s + 1) * inset * 0.3 +
      wave(a / 9, s + 2) * inset * 0.12
    const bristle = (a: number, s: number) =>
      at +
      wave(a / 110, s) * inset * 0.8 +
      wave(a / 20, s + 1) * inset * 0.55 +
      wave(a / 6, s + 2) * inset * 0.4
    const along = (length: number) => {
      const span = length - at * 2
      const count = Math.max(2, Math.floor(span / STEP))
      return Array.from({ length: count }, (_, i) => at + (i / count) * span)
    }
    const points = [
      ...along(width).map((x) => [x, long(x, salt)]),
      ...along(height).map((y) => [width - bristle(y, salt + 3), y]),
      ...along(width)
        .reverse()
        .map((x) => [x, height - long(x, salt + 6)]),
      ...along(height)
        .reverse()
        .map((y) => [bristle(y, salt + 9), y]),
    ]
    return `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`
  }
  return {
    shore: outline(inset, 1),
    wash: outline(inset * 0.62, 20),
    waves: inkWaves(width, height, inset),
  }
}

/** De petites vagues dessinées à la plume, là où la mer reste à peindre. */
function inkWaves(width: number, height: number, inset: number): string {
  const size = inset * 0.15
  const every = 88
  const ring = (length: number, place: (a: number, off: number) => number[]) =>
    Array.from({ length: Math.floor(length / every) }, (_, i) =>
      place(
        (i + 0.5 + (hash(i, length) - 0.5) * 0.7) * every,
        inset * (0.24 + hash(i, length + 1) * 0.3),
      ),
    )
  return [
    ...ring(width, (a, off) => [a, off]),
    ...ring(width, (a, off) => [a + every / 2, height - off]),
    ...ring(height, (a, off) => [off, a]),
    ...ring(height, (a, off) => [width - off, a + every / 2]),
  ]
    .map(
      ([x, y]) =>
        `M${(x - size * 2).toFixed(1)} ${y.toFixed(1)}q${size} ${-size * 1.1} ${size * 2} 0q${size} ${size * 1.1} ${size * 2} 0q${size} ${-size * 1.1} ${size * 2} 0`,
    )
    .join('')
}
