// Le bord de la carte du monde : la mer y est peinte à l'aquarelle jusqu'où le
// pinceau est allé, le reste est du papier, dans un cadre de carte ancienne.
// Toujours le même tracé pour une même taille.

const fract = (n: number) => n - Math.floor(n)
/** Un nombre stable dans [0, 1[ ; celui des décors 3D chargerait `three` ici. */
const hash = (x: number, y: number) =>
  fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453)
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** Les valeurs du bruit, tirées une fois : il est lu des millions de fois. */
const SIDE = 128
const LATTICE = Float32Array.from(
  { length: SIDE * SIDE },
  (_, k) => hash(k % SIDE, Math.floor(k / SIDE)) - 0.5,
)

/** Bruit lissé, dans [-0.5, 0.5]. */
function cloud(x: number, y: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const fx = x - i
  const fy = y - j
  const s = fx * fx * (3 - 2 * fx)
  const t = fy * fy * (3 - 2 * fy)
  const west = i & (SIDE - 1)
  const east = (i + 1) & (SIDE - 1)
  const north = (j & (SIDE - 1)) * SIDE
  const south = ((j + 1) & (SIDE - 1)) * SIDE
  const top = LATTICE[north + west] * (1 - s) + LATTICE[north + east] * s
  const low = LATTICE[south + west] * (1 - s) + LATTICE[south + east] * s
  return top * (1 - t) + low * t
}

/** Largeur de papier nu, et rayon du coin gardé pour la rose des vents. */
export function edgeSize(width: number, height: number) {
  const small = Math.min(width, height)
  return {
    inset: Math.min(62, Math.max(30, small * 0.07)),
    rose: small > 640 ? Math.min(78, small * 0.085) : 0,
  }
}

/** Le cadre gradué : son écart au bord, et son épaisseur. */
export const FRAME = { at: 9, thick: 6 }

type Tones = { sea: number[]; wash: number[] }

/** Distance au bord, aux coins arrondis, depuis l'écart aux deux côtés proches. */
function gapToRim(ex: number, ey: number, round: number): number {
  const cx = Math.max(0, round - ex)
  const cy = Math.max(0, round - ey)
  return (
    round - Math.sqrt(cx * cx + cy * cy) + Math.max(0, Math.min(ex, ey) - round)
  )
}

/**
 * Couvre `canvas` de papier, sauf là où la mer est peinte : trois lavis, du plus
 * dilué au plus franc, chacun cerné de son pigment, et le grain du papier qui
 * ressort sous la fin du coup de pinceau.
 */
export function paintEdge(
  canvas: HTMLCanvasElement,
  paper: CanvasImageSource,
  [width, height]: [number, number],
  tones: Tones,
) {
  const [w, h] = [Math.round(width), Math.round(height)]
  canvas.width = w
  canvas.height = h
  const pen = canvas.getContext('2d', { willReadFrequently: true })
  if (!pen) {
    return
  }
  const { inset, rose } = edgeSize(width, height)
  const pattern = pen.createPattern(paper, 'repeat')
  pen.fillStyle = pattern ?? 'transparent'
  pen.fillRect(0, 0, w, h)
  const reach = Math.ceil(inset * 2.6)
  const corner = rose * 2.9 + inset

  const paint = (x0: number, y0: number, wide: number, tall: number) => {
    if (wide <= 0 || tall <= 0) {
      return
    }
    const picture = pen.getImageData(x0, y0, wide, tall)
    const { data } = picture
    const round = inset * 1.5
    for (let j = 0; j < tall; j++) {
      for (let i = 0; i < wide; i++) {
        const x = x0 + i
        const y = y0 + j
        const k = (j * wide + i) * 4
        const edge = gapToRim(Math.min(x, w - x), Math.min(y, h - y), round)
        const spared = rose
          ? smooth(corner, corner * 0.35, Math.sqrt(x * x + (h - y) ** 2)) *
            corner *
            0.62
          : 0
        // Trop loin du trait pour que le bruit y change quelque chose.
        const plain = edge - inset - spared
        if (plain < -inset * 1.35) {
          continue
        }
        if (plain > inset * 1.45) {
          data[k + 3] = 0
          continue
        }
        const v =
          plain +
          cloud(x / 95, y / 95) * inset * 0.95 +
          cloud(x / 31 + 40, y / 31) * inset * 0.42 +
          cloud(x / 9, y / 9 + 70) * inset * 0.13 +
          cloud(x / 3, y / 3) * 1.6
        const grain =
          cloud(x / 1.7 + 9, y / 1.7) + cloud(x / 5, y / 5 + 31) * 0.8
        layer(data, k, v, inset, grain, tones)
      }
    }
    pen.putImageData(picture, x0, y0)
  }
  const deep = Math.min(reach, Math.floor(h / 2))
  const side = Math.min(reach, Math.floor(w / 2))
  const foot = Math.min(h - deep, Math.max(deep, Math.ceil(corner * 1.25)))
  pen.clearRect(side, deep, w - side * 2, h - deep * 2)
  paint(0, 0, w, deep)
  paint(0, h - deep, w, deep)
  paint(0, deep, side, h - deep * 2)
  paint(w - side, deep, side, h - deep * 2)
  if (rose && foot > deep && corner * 1.25 > side) {
    // Le coin de la rose déborde des bandes.
    pen.fillRect(side, h - foot, Math.ceil(corner * 1.25) - side, foot - deep)
    paint(side, h - foot, Math.ceil(corner * 1.25) - side, foot - deep)
  }
}

/** Un pixel : le papier, teinté de chaque lavis qui le couvre, puis la mer. */
function layer(
  data: Uint8ClampedArray,
  k: number,
  v: number,
  inset: number,
  grain: number,
  { sea, wash }: Tones,
) {
  const tint = (color: number[], amount: number) => {
    if (amount > 0) {
      data[k] += (color[0] - data[k]) * amount
      data[k + 1] += (color[1] - data[k + 1]) * amount
      data[k + 2] += (color[2] - data[k + 2]) * amount
    }
  }
  const pale = inset * 0.5
  const mid = inset * 0.2
  // Le pigment s'amasse au bord de chaque lavis.
  tint(wash, smooth(-pale, -pale + 1.5, v) * (0.34 + grain * 0.12))
  tint(sea, smooth(-pale, -pale + 1.2, v) * smooth(-pale + 6, -pale, v) * 0.22)
  tint(wash, smooth(-mid, -mid + 1.5, v) * (0.42 + grain * 0.14))
  tint(sea, smooth(-mid, -mid + 1.2, v) * smooth(-mid + 7, -mid, v) * 0.3)
  // La mer : le papier s'efface, des grains y résistent un moment.
  const dry = smooth(inset * 0.55, 0, v) * 0.62
  const bare = grain > 0.62 - dry ? 0.55 : 0
  const cover = smooth(0, 1.8, v) * (1 - bare * smooth(inset * 0.6, 0, v))
  tint(sea, cover * 0.9)
  data[k + 3] = 255 * (1 - cover)
}

export type EdgeInk = {
  /** Contours du cadre, et une graduation sur deux, pleine. */
  frame: string
  scale: string
  /** Vaguelettes à la plume, là où la mer reste à peindre. */
  waves: string
}

export function edgeInk(width: number, height: number): EdgeInk {
  const { at, thick } = FRAME
  const rect = (d: number) => `M${d} ${d}H${width - d}V${height - d}H${d}Z`
  const steps = (length: number) => {
    const count = Math.max(1, Math.round((length - at * 2) / 116)) * 2
    const step = (length - at * 2) / count
    return Array.from({ length: count / 2 }, (_, i) => [
      at + i * 2 * step,
      step,
    ])
  }
  const scale = [
    ...steps(width).flatMap(([x, l]) =>
      [at, height - at - thick].map((y) => `M${x} ${y}h${l}v${thick}h${-l}Z`),
    ),
    ...steps(height).flatMap(([y, l]) =>
      [at, width - at - thick].map((x) => `M${x} ${y}v${l}h${thick}v${-l}Z`),
    ),
  ].join('')
  return {
    frame: rect(at) + rect(at + thick) + rect(at + thick + 3.5),
    scale,
    waves: inkWaves(width, height),
  }
}

/** Des vagues par deux ou trois, de tailles et de longueurs inégales. */
function inkWaves(width: number, height: number): string {
  const { inset, rose } = edgeSize(width, height)
  const from = FRAME.at + FRAME.thick + 10
  const room = Math.max(4, inset * 0.45)
  const spots: number[][] = []
  const ring = (
    length: number,
    place: (a: number, off: number) => number[],
  ) => {
    const every = 150
    for (let i = 0; i < Math.floor(length / every); i++) {
      if (hash(i, length) > 0.24) {
        const a = (i + 0.5 + (hash(i, length + 2) - 0.5) * 0.8) * every
        spots.push(place(a, from + hash(i, length + 1) * room))
      }
    }
  }
  ring(width, (a, off) => [a, off])
  ring(width, (a, off) => [a + 40, height - off])
  ring(height, (a, off) => [off + 12, a])
  ring(height, (a, off) => [width - off - 12, a + 40])
  return spots
    .filter(([x, y]) => Math.hypot(x, height - y) > rose * 3.4)
    .map(([x, y], i) => {
      const lines = 1 + Math.floor(hash(i, 5) * 2.6)
      return Array.from({ length: lines }, (_, n) => {
        const crests = 1 + Math.floor(hash(i, n + 11) * 3)
        const l = 5 + hash(i, n + 21) * 3
        const start = x - crests * l + (hash(i, n + 31) - 0.5) * 14
        // Une crête pointue, un creux rond : le geste d'une plume.
        const crest = `c${l * 0.5} 0 ${l * 0.8} ${-l * 0.25} ${l} ${-l * 0.62}c${l * 0.15} ${l * 0.4} ${l * 0.5} ${l * 0.62} ${l} ${l * 0.62}`
        return `M${start.toFixed(1)} ${(y + n * 6).toFixed(1)}${crest.repeat(crests)}`
      }).join('')
    })
    .join('')
}
