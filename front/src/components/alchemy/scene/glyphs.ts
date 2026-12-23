import { CanvasTexture, RepeatWrapping } from 'three'

import { hash } from './brewState.ts'

// Symboles des alchimistes, tracés au trait dans une case de -1 à 1.
type Pen = CanvasRenderingContext2D
const line = (c: Pen, ...pts: number[]) => {
  c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) {
    c.lineTo(pts[i], pts[i + 1])
  }
}
const ring = (c: Pen, x: number, y: number, r: number) => {
  c.moveTo(x + r, y)
  c.arc(x, y, r, 0, Math.PI * 2)
}
const up = (c: Pen) => line(c, 0, -0.8, 0.8, 0.6, -0.8, 0.6, 0, -0.8)
const down = (c: Pen) => line(c, 0, 0.8, 0.8, -0.6, -0.8, -0.6, 0, 0.8)

const SYMBOLS: ((c: Pen) => void)[] = [
  // Feu, eau, air, terre
  up,
  down,
  (c) => {
    up(c)
    line(c, -0.75, 0.1, 0.75, 0.1)
  },
  (c) => {
    down(c)
    line(c, -0.75, -0.1, 0.75, -0.1)
  },
  // Or (soleil)
  (c) => {
    ring(c, 0, 0, 0.75)
    ring(c, 0, 0, 0.12)
  },
  // Argent (lune)
  (c) => {
    c.moveTo(0.35, -0.75)
    c.arc(0, 0, 0.8, -1.1, 1.1, true)
    c.arc(0.45, 0, 0.72, 1.75, -1.75, false)
  },
  // Mercure
  (c) => {
    ring(c, 0, -0.1, 0.38)
    c.moveTo(0.42, -0.85)
    c.arc(0, -0.85, 0.42, 0, Math.PI)
    line(c, 0, 0.28, 0, 0.9)
    line(c, -0.32, 0.6, 0.32, 0.6)
  },
  // Soufre
  (c) => {
    line(c, 0, -0.85, 0.62, 0.15, -0.62, 0.15, 0, -0.85)
    line(c, 0, 0.15, 0, 0.9)
    line(c, -0.35, 0.52, 0.35, 0.52)
  },
  // Sel
  (c) => {
    ring(c, 0, 0, 0.72)
    line(c, -0.72, 0, 0.72, 0)
  },
  // Cuivre
  (c) => {
    ring(c, 0, -0.35, 0.45)
    line(c, 0, 0.1, 0, 0.9)
    line(c, -0.35, 0.5, 0.35, 0.5)
  },
  // Fer
  (c) => {
    ring(c, -0.2, 0.25, 0.5)
    line(c, 0.15, -0.1, 0.75, -0.75)
    line(c, 0.3, -0.78, 0.78, -0.78, 0.78, -0.3)
  },
  // Pierre philosophale
  (c) => {
    ring(c, 0, 0, 0.88)
    line(c, 0, -0.88, 0.76, 0.44, -0.76, 0.44, 0, -0.88)
    ring(c, 0, 0.02, 0.4)
  },
]

function stroke(c: Pen, i: number, size: number, width: number) {
  c.save()
  c.scale(size, size)
  c.lineWidth = width / size
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.strokeStyle = '#fff'
  c.beginPath()
  SYMBOLS[i % SYMBOLS.length](c)
  c.stroke()
  c.restore()
}

function paper(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d') as Pen
  return { canvas, ctx }
}

export const BAND_GLYPHS = 22
/** Bandeau gravé autour de la panse. */
export function bandTexture() {
  const { canvas, ctx } = paper(2048, 112)
  const step = canvas.width / BAND_GLYPHS
  for (let i = 0; i < BAND_GLYPHS; i++) {
    ctx.save()
    ctx.translate((i + 0.5) * step, 56)
    stroke(ctx, i * 5, 36, 8)
    ctx.restore()
  }
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.anisotropy = 8
  return tex
}

/** Cercle de transmutation : anneaux, étoile et symboles. `star` le nombre de
 *  branches ; 0 donne une simple couronne de symboles. */
export function circleTexture(star: number, count: number) {
  const S = 1024
  const { canvas, ctx } = paper(S, S)
  ctx.translate(S / 2, S / 2)
  ctx.strokeStyle = '#fff'
  const circle = (r: number, w: number) => {
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  circle(496, 7)
  circle(478, 2.5)
  circle(388, 5)
  for (let i = 0; i < count; i++) {
    ctx.save()
    ctx.rotate((i / count) * Math.PI * 2)
    ctx.translate(0, -432)
    stroke(ctx, i * 7 + star, 28, 6)
    ctx.restore()
  }
  if (star > 0) {
    // Polygone étoilé, et un médaillon à chaque pointe
    const at = (i: number, r: number) => {
      const a = (i / star) * Math.PI * 2 - Math.PI / 2
      return [Math.cos(a) * r, Math.sin(a) * r] as const
    }
    const skip = star % 2 === 0 ? star / 2 - 1 : Math.floor(star / 2)
    ctx.lineWidth = 4
    ctx.beginPath()
    for (let i = 0; i < star; i++) {
      ctx.moveTo(...at(i, 388))
      ctx.lineTo(...at(i + skip, 388))
    }
    ctx.stroke()
    circle(150, 4)
    circle(136, 2)
    for (let i = 0; i < star; i++) {
      const [x, y] = at(i, 262)
      ctx.save()
      ctx.translate(x, y)
      ctx.globalCompositeOperation = 'destination-out'
      ctx.beginPath()
      ctx.arc(0, 0, 44, 0, Math.PI * 2)
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      circle(42, 3)
      stroke(ctx, i + 4, 20, 4)
      ctx.restore()
    }
    stroke(ctx, 11, 92, 5)
  }
  const tex = new CanvasTexture(canvas)
  tex.anisotropy = 8
  return tex
}

/** Planche de symboles (4 × 3) pour les éclats de runes. */
export function atlasTexture() {
  const { canvas, ctx } = paper(512, 384)
  for (let i = 0; i < 12; i++) {
    ctx.save()
    ctx.translate((i % 4) * 128 + 64, Math.floor(i / 4) * 128 + 64)
    ctx.shadowColor = '#fff'
    ctx.shadowBlur = 14
    stroke(ctx, i, 40, 9)
    ctx.restore()
  }
  return new CanvasTexture(canvas)
}

// ── Matières ───────────────────────────────────────────────────────────────

const tile = (canvas: HTMLCanvasElement, x: number, y: number) => {
  const tex = new CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = RepeatWrapping
  tex.repeat.set(x, y)
  tex.anisotropy = 4
  return tex
}

/** Fonte martelée : creux ronds qui se recouvrent (relief, en gris). */
export function hammeredTexture() {
  const { canvas, ctx } = paper(512, 256)
  ctx.fillStyle = '#909090'
  ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 420; i++) {
    const x = hash(i) * 512
    const y = hash(i + 0.37) * 256
    const r = 12 + hash(i + 0.71) * 20
    const dark = 70 + hash(i + 0.13) * 50
    for (const ox of [-512, 0, 512]) {
      const g = ctx.createRadialGradient(x + ox, y, 0, x + ox, y, r)
      g.addColorStop(0, `rgba(${dark},${dark},${dark},0.55)`)
      g.addColorStop(0.75, `rgba(${dark + 40},${dark + 40},${dark + 40},0.25)`)
      g.addColorStop(0.92, 'rgba(210,210,210,0.3)')
      g.addColorStop(1, 'rgba(160,160,160,0)')
      ctx.fillStyle = g
      ctx.fillRect(x + ox - r, y - r, r * 2, r * 2)
    }
  }
  return tile(canvas, 4, 6)
}

/** Pierres taillées : couleur et relief. `rows` assises décalées. */
export function stoneTextures(rows: number, cols: number, seed: number) {
  const W = 1024
  const H = 512
  const color = paper(W, H)
  const bump = paper(W, H)
  color.ctx.fillStyle = '#1d1826'
  color.ctx.fillRect(0, 0, W, H)
  bump.ctx.fillStyle = '#000'
  bump.ctx.fillRect(0, 0, W, H)
  const h = H / rows
  for (let r = 0; r < rows; r++) {
    const w = W / cols
    const shift = (r % 2) * w * 0.5
    for (let c = -1; c <= cols; c++) {
      const n = seed + r * 31 + ((c + cols) % cols) * 7
      const x = c * w + shift + 4
      const y = r * h + 4
      const light = 34 + hash(n) * 13
      const round = 8 + hash(n + 0.5) * 12
      for (const [ctx, fill] of [
        [color.ctx, `hsl(${262 + hash(n + 0.2) * 30} 13% ${light}%)`],
        [bump.ctx, `hsl(0 0% ${55 + hash(n + 0.9) * 40}%)`],
      ] as const) {
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.roundRect(x, y, w - 8, h - 8, round)
        ctx.fill()
      }
    }
  }
  // Grain et éclats
  for (let i = 0; i < 5200; i++) {
    const x = hash(i + seed) * W
    const y = hash(i + seed + 0.41) * H
    const s = 1 + hash(i + 0.77) * 4
    const v = hash(i + 0.19) > 0.5 ? 255 : 0
    color.ctx.fillStyle = `rgba(${v},${v},${v},0.05)`
    color.ctx.fillRect(x, y, s, s)
    bump.ctx.fillStyle = `rgba(${v},${v},${v},0.1)`
    bump.ctx.fillRect(x, y, s, s)
  }
  return [color.canvas, bump.canvas] as const
}
