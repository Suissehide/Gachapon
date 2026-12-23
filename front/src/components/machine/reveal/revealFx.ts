import gsap from 'gsap'

// Moteur d'effets du reveal : deux canvas plein écran, l'un derrière la carte
// en scène, l'autre devant. Chaque effet est une fonction pure de son temps,
// portée par gsap : même rendu à 60 et à 120 images par seconde.

type Layer = 'back' | 'front'
type Draw = (ctx: CanvasRenderingContext2D, p: number, t: number) => void
export type Box = { x: number; y: number; w: number; h: number }

type Path = (p: number) => { x: number; y: number; z: number }

const TAU = Math.PI * 2
const MAX_DPR = 2
const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T>(list: readonly T[]): T =>
  list[Math.floor(Math.random() * list.length)]
const easeOut = (p: number) => 1 - (1 - p) ** 3
const alphaHex = (a: number) =>
  Math.round(Math.max(0, Math.min(1, a)) * 255)
    .toString(16)
    .padStart(2, '0')

export class RevealFx {
  private active = new Set<{ layer: Layer; p: number; draw: Draw; d: number }>()
  private speed = 1
  private layers: Record<Layer, CanvasRenderingContext2D | null>
  private dirty = false

  constructor(back: HTMLCanvasElement, front: HTMLCanvasElement) {
    this.layers = {
      back: back.getContext('2d'),
      front: front.getContext('2d'),
    }
    this.resize()
    window.addEventListener('resize', this.resize)
    gsap.ticker.add(this.render)
  }

  dispose() {
    window.removeEventListener('resize', this.resize)
    gsap.ticker.remove(this.render)
    gsap.killTweensOf([...this.active])
    this.active.clear()
  }

  private resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
    for (const ctx of Object.values(this.layers)) {
      if (ctx) {
        ctx.canvas.width = window.innerWidth * dpr
        ctx.canvas.height = window.innerHeight * dpr
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
    }
  }

  private render = () => {
    if (this.active.size === 0 && !this.dirty) {
      return
    }
    this.dirty = this.active.size > 0
    for (const ctx of Object.values(this.layers)) {
      ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight)
    }
    for (const e of this.active) {
      const ctx = this.layers[e.layer]
      if (ctx) {
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        e.draw(ctx, e.p, e.p * e.d)
        ctx.restore()
      }
    }
  }

  /** Accélère les effets en cours et à venir */
  hurry(speed: number) {
    this.speed = speed
    for (const e of this.active) {
      for (const tween of gsap.getTweensOf(e)) {
        tween.timeScale(speed)
      }
    }
  }

  add(layer: Layer, duration: number, draw: Draw) {
    const e = { layer, p: 0, draw, d: duration }
    this.active.add(e)
    gsap
      .to(e, {
        p: 1,
        duration,
        ease: 'none',
        onComplete: () => this.active.delete(e),
      })
      .timeScale(this.speed)
  }

  // ── Primitives ───────────────────────────────────────────────────────────

  glow(b: Box, color: string, radius: number, duration: number, power = 1) {
    this.add('back', duration, (ctx, p) => {
      softDisc(
        ctx,
        b.x,
        b.y,
        radius * (0.6 + 0.4 * easeOut(p)),
        color,
        (1 - p) ** 2 * power,
      )
    })
  }

  // Le contour de la carte s'échappe et s'efface
  outline(
    b: Box,
    color: string,
    spread: number,
    width: number,
    duration: number,
  ) {
    this.add('back', duration, (ctx, p) => {
      const g = easeOut(p) * spread
      ctx.strokeStyle = color
      ctx.globalAlpha = (1 - p) ** 1.5
      ctx.lineWidth = Math.max(0.1, width * (1 - p))
      cardPath(ctx, b, g)
      ctx.stroke()
    })
  }

  // Onde au sol, vue en perspective
  groundRing(
    b: Box,
    color: string,
    radius: number,
    width: number,
    duration: number,
  ) {
    this.add('back', duration, (ctx, p) => {
      const r = easeOut(p) * radius
      ctx.strokeStyle = color
      ctx.globalAlpha = (1 - p) ** 1.4
      ctx.lineWidth = Math.max(0.1, width * (1 - p))
      ctx.beginPath()
      ctx.ellipse(b.x, b.y + b.h * 0.42, r, r * 0.3, 0, 0, TAU)
      ctx.stroke()
    })
  }

  sparks(
    b: Box,
    colors: readonly string[],
    o: {
      count: number
      speed: number
      duration: number
      gravity?: number
      size?: number
      star?: boolean
      layer?: Layer
    },
  ) {
    const drag = 3.2
    const items = Array.from({ length: o.count }, () => {
      const a = rand(0, TAU)
      const v = o.speed * rand(0.35, 1)
      return {
        x: b.x + Math.cos(a) * b.w * 0.45,
        y: b.y + Math.sin(a) * b.h * 0.45,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        size: (o.size ?? 3) * rand(0.5, 1.3),
        color: pick(colors),
        life: rand(0.55, 1),
      }
    })
    this.add(o.layer ?? 'back', o.duration, (ctx, p, t) => {
      const travel = (1 - Math.exp(-drag * t)) / drag
      const speed = Math.exp(-drag * t)
      const fall = (o.gravity ?? 0) * t * t * 0.5
      for (const s of items) {
        const k = p / s.life
        if (k >= 1) {
          continue
        }
        const x = s.x + s.vx * travel
        const y = s.y + s.vy * travel + fall
        ctx.globalAlpha = 1 - k * k
        if (o.star) {
          star(ctx, x, y, s.size * (1.6 - k), s.color)
          continue
        }
        ctx.strokeStyle = s.color
        ctx.lineCap = 'round'
        ctx.lineWidth = s.size * (1 - k * 0.6)
        ctx.beginPath()
        ctx.moveTo(x, y)
        ctx.lineTo(x - s.vx * speed * 0.05, y - s.vy * speed * 0.05)
        ctx.stroke()
      }
    })
  }

  // Traînée lumineuse qui tourne autour de la carte, tantôt devant, tantôt
  // derrière. `path` donne la position et la profondeur en fonction du temps.
  private orbiter(duration: number, color: string, size: number, path: Path) {
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, duration, (ctx, p) => {
        const fade = Math.min(1, p * 8, (1 - p) * 8)
        const inFront = layer === 'front'
        trail(ctx, p, fade, color, size, inFront, path)
        const head = path(p)
        if (head.z > 0 === inFront) {
          softDisc(ctx, head.x, head.y, size * 4, color, fade * 0.9)
        }
      })
    }
  }

  // ── Un effet par rareté ──────────────────────────────────────────────────

  // Commune : un souffle de poussière sous la carte
  dust(b: Box) {
    this.outline(b, '#cbd5e1', b.w * 0.12, 2, 0.45)
    const puffs = Array.from({ length: 12 }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      reach: rand(0.35, 0.95),
      rise: rand(0, 0.12),
      r: rand(0.05, 0.12),
    }))
    this.add('back', 0.6, (ctx, p) => {
      for (const d of puffs) {
        softDisc(
          ctx,
          b.x + d.side * b.w * (0.3 + d.reach * easeOut(p) * 0.6),
          b.y + b.h * (0.5 - d.rise * p),
          b.w * d.r * (1 + p * 1.6),
          '#cbd5e1',
          (1 - p) * 0.3,
        )
      }
    })
  }

  // Peu commune : deux filets verts montent en hélice autour de la carte
  helix(b: Box, duration: number) {
    for (const [i, color] of ['#22c55e', '#86efac'].entries()) {
      this.orbiter(duration, color, b.w * 0.045, (p) => {
        const a = p * TAU * 1.6 + i * Math.PI
        return {
          x: b.x + Math.cos(a) * b.w * 0.66,
          y: b.y + b.h * (0.62 - p * 1.3),
          z: Math.sin(a),
        }
      })
    }
  }

  // Rare : deux comètes bleues en orbite inclinée, qui se resserrent
  comets(b: Box, duration: number) {
    for (const [i, color] of ['#3b82f6', '#7dd3fc'].entries()) {
      const tilt = i ? 0.45 : -0.45
      this.orbiter(duration, color, b.w * 0.06, (p) => {
        const a = p * p * TAU * 2 + i * Math.PI
        const r = b.w * (1.15 - 0.45 * p)
        const x = Math.cos(a) * r
        const y = Math.sin(a) * r * 0.28
        return {
          x: b.x + x * Math.cos(tilt) - y * Math.sin(tilt),
          y: b.y + x * Math.sin(tilt) + y * Math.cos(tilt),
          z: Math.sin(a),
        }
      })
    }
  }

  // Éclat en croix, très bref : deux lames de lumière fines
  flare(b: Box, color: string, length: number, duration: number) {
    this.add('front', duration, (ctx, p) => {
      const light = (1 - p) ** 2
      const reach = length * (0.6 + 0.4 * easeOut(p))
      for (const [w, h] of [
        [reach, b.w * 0.035],
        [b.w * 0.035, reach * 0.8],
      ]) {
        ctx.save()
        ctx.translate(b.x, b.y)
        ctx.scale(w, h)
        softDisc(ctx, 0, 0, 1, color, light)
        softDisc(ctx, 0, 0, 0.6, '#ffffff', light)
        ctx.restore()
      }
      softDisc(ctx, b.x, b.y, b.w * 0.6, color, light * 0.5)
    })
  }

  // Épique : la carte crépite avant l'éclair
  crackle(b: Box, duration: number) {
    this.add('front', duration, (ctx, p) => {
      if (Math.random() > 0.3 + p * 0.6) {
        return
      }
      const count = 1 + Math.floor(p * 4)
      for (let i = 0; i < count; i++) {
        const from = edgePoint(b, Math.random())
        const to = edgePoint(b, Math.random())
        bolt(ctx, from.x, from.y, to.x, to.y, b.w * 0.09, 1.6, '#a78bfa')
      }
    })
  }

  // L'éclair tombe du haut de l'écran sur la carte
  strike(b: Box) {
    const top = b.x + rand(-0.6, 0.6) * b.w
    this.add('front', 0.42, (ctx, p) => {
      // Trois décharges, chacune avec son propre tracé
      const flash = Math.max(0, 1 - ((p * 3) % 1) * 1.7) * (1 - p)
      ctx.globalAlpha = flash
      bolt(ctx, top, -20, b.x, b.y - b.h * 0.45, b.w * 0.28, 7, '#8b5cf6')
      bolt(ctx, top, -20, b.x + b.w * 0.5, b.y, b.w * 0.34, 3, '#c4b5fd')
      bolt(ctx, top, -20, b.x - b.w * 0.5, b.y, b.w * 0.34, 3, '#c4b5fd')
      ctx.fillStyle = `#8b5cf6${alphaHex(flash * 0.22)}`
      ctx.fillRect(0, 0, window.innerWidth, window.innerHeight)
    })
    this.glow(b, '#8b5cf6', b.h * 1.7, 1.1)
    this.groundRing(b, '#c4b5fd', b.w * 2.6, 9, 0.8)
    this.groundRing(b, '#8b5cf6', b.w * 3.8, 5, 1.2)
    this.sparks(b, ['#8b5cf6', '#c4b5fd', '#ffffff'], {
      count: 60,
      speed: b.w * 6,
      duration: 1,
      gravity: 380,
    })
    // Quelques arcs résiduels courent encore sur le bord
    this.add('front', 0.9, (ctx, p) => {
      if (Math.random() < (1 - p) * 0.4) {
        const at = Math.random()
        const from = edgePoint(b, at)
        const to = edgePoint(b, at + 0.12)
        bolt(ctx, from.x, from.y, to.x, to.y, b.w * 0.06, 1.4, '#c4b5fd')
      }
    })
  }

  // Légendaire : l'or de tout l'écran est aspiré par la carte
  gather(b: Box, duration: number) {
    const reach = Math.max(window.innerWidth, window.innerHeight) * 0.6
    const items = Array.from({ length: 110 }, () => ({
      a: rand(0, TAU),
      r: reach * rand(0.4, 1),
      delay: rand(0, 0.55),
      size: rand(1.5, 4),
      color: pick(['#f59e0b', '#fcd34d', '#fff3c4']),
    }))
    this.add('back', duration, (ctx, p) => {
      softDisc(ctx, b.x, b.y, b.h * (0.6 + p * 0.5), '#f59e0b', p * p * 0.7)
      ctx.lineCap = 'round'
      for (const s of items) {
        const k = (p - s.delay) / (1 - s.delay)
        if (k <= 0) {
          continue
        }
        const pull = 1 - k ** 3
        const a = s.a + k * k * 1.6
        const r = s.r * pull
        const tail = r + s.r * 0.09 * k
        ctx.globalAlpha = Math.min(1, k * 3)
        ctx.strokeStyle = s.color
        ctx.lineWidth = s.size
        ctx.beginPath()
        ctx.moveTo(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r)
        ctx.lineTo(
          b.x + Math.cos(a - 0.05) * tail,
          b.y + Math.sin(a - 0.05) * tail,
        )
        ctx.stroke()
      }
    })
  }

  // Puis elle éclate en soleil, sous une pluie d'or
  sunburst(b: Box, duration: number) {
    const reach = Math.hypot(window.innerWidth, window.innerHeight) * 0.62
    const rays = Array.from({ length: 22 }, (_, i) => ({
      a: (i / 22) * TAU + rand(-0.05, 0.05),
      half: rand(0.03, 0.085),
      len: rand(0.55, 1),
      dir: i % 2 ? 1 : -1,
    }))
    this.add('back', duration, (ctx, p) => {
      const open = easeOut(Math.min(1, p * 4))
      const light = p < 0.12 ? 1 : 1 - (p - 0.12) / 0.88
      const g = ctx.createRadialGradient(b.x, b.y, b.w * 0.2, b.x, b.y, reach)
      g.addColorStop(0, `#fff3c4${alphaHex(light * 0.85)}`)
      g.addColorStop(0.3, `#f59e0b${alphaHex(light * 0.45)}`)
      g.addColorStop(1, '#f59e0b00')
      ctx.fillStyle = g
      for (const r of rays) {
        const a = r.a + r.dir * p * 0.35
        const len = reach * r.len * open
        ctx.beginPath()
        ctx.moveTo(b.x, b.y)
        ctx.lineTo(
          b.x + Math.cos(a - r.half) * len,
          b.y + Math.sin(a - r.half) * len,
        )
        ctx.lineTo(
          b.x + Math.cos(a + r.half) * len,
          b.y + Math.sin(a + r.half) * len,
        )
        ctx.fill()
      }
      softDisc(ctx, b.x, b.y, b.h * 1.2, '#fbbf24', light * 0.6)
    })
    this.groundRing(b, '#fcd34d', b.w * 4.5, 12, 1)
    this.sparks(b, ['#f59e0b', '#fcd34d', '#fff3c4'], {
      count: 90,
      speed: b.w * 8,
      duration: 1.5,
      gravity: 420,
      size: 4,
    })
    const rain = Array.from({ length: 90 }, () => ({
      x: rand(0, window.innerWidth),
      delay: rand(0, 0.5),
      speed: rand(0.8, 1.4),
      sway: rand(0, TAU),
      size: rand(2, 5),
      color: pick(['#f59e0b', '#fcd34d', '#fff3c4']),
    }))
    this.add('front', duration * 1.25, (ctx, p, t) => {
      for (const s of rain) {
        const k = (p - s.delay) * s.speed
        if (k <= 0) {
          continue
        }
        // Chaque paillette pivote : sa largeur bat, elle scintille
        const turn = Math.abs(Math.cos(t * 7 + s.sway))
        ctx.globalAlpha = (1 - p) * (0.35 + 0.65 * turn)
        ctx.fillStyle = s.color
        ctx.fillRect(
          s.x + Math.sin(t * 2 + s.sway) * 14,
          k * window.innerHeight * 1.3 - 20,
          s.size * (0.2 + turn),
          s.size * 1.6,
        )
      }
    })
  }

  // Brillante : des étoiles s'allument l'une après l'autre sur le contour
  garland(b: Box, duration: number) {
    const count = 26
    this.add('front', duration + 0.5, (ctx, _p, t) => {
      const out = Math.max(0, Math.min(1, (duration + 0.5 - t) / 0.45))
      for (let i = 0; i < count; i++) {
        const k = t - (i / count) * duration * 0.9
        if (k <= 0) {
          continue
        }
        const pop = 1 + 1.6 * Math.exp(-k * 9)
        const at = edgePoint(b, i / count - 0.12)
        const twinkle = 0.75 + 0.25 * Math.sin(t * 14 + i * 2)
        ctx.globalAlpha = out * twinkle
        star(ctx, at.x, at.y, b.w * 0.085 * pop, i % 3 ? '#fde68a' : '#ffffff')
      }
    })
  }

  // Un reflet net traverse la carte
  glint(b: Box) {
    this.add('front', 0.7, (ctx, p) => {
      cardPath(ctx, b, 0)
      ctx.clip()
      const x = b.x + b.w * (-1.1 + easeOut(p) * 2.2)
      const g = ctx.createLinearGradient(
        x - b.w * 0.3,
        0,
        x + b.w * 0.3,
        b.w * 0.16,
      )
      g.addColorStop(0, '#fff6d600')
      g.addColorStop(0.5, `#fff6d6${alphaHex(0.85 * (1 - p * 0.6))}`)
      g.addColorStop(1, '#fff6d600')
      ctx.fillStyle = g
      ctx.fillRect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 2)
    })
    this.glow(b, '#fbbf24', b.h * 1.3, 1.1, 0.8)
    this.sparks(b, ['#fde68a', '#ffffff', '#fbbf24'], {
      count: 34,
      speed: b.w * 4,
      duration: 1.5,
      size: 9,
      gravity: -40,
      star: true,
    })
  }

  // Holographique : la carte arrive séparée en rouge, vert et bleu
  ghosts(b: Box, duration: number) {
    const channels = [
      { color: '#ff2d55', a: -Math.PI / 2 },
      { color: '#2dff8f', a: Math.PI / 6 },
      { color: '#3d7bff', a: (Math.PI * 5) / 6 },
    ]
    this.add('front', duration, (ctx, p) => {
      const gap = (1 - p * p * p) * b.w * 0.75
      for (const c of channels) {
        const a = c.a + p * p * 5
        const at = {
          ...b,
          x: b.x + Math.cos(a) * gap,
          y: b.y + Math.sin(a) * gap,
        }
        ctx.globalAlpha = Math.min(1, p * 5)
        ctx.fillStyle = `${c.color}38`
        ctx.strokeStyle = c.color
        ctx.lineWidth = 3
        cardPath(ctx, at, 0)
        ctx.fill()
        ctx.stroke()
      }
    })
  }

  // … et ressort en spectre, comme d'un prisme
  prism(b: Box, duration: number) {
    const reach = Math.hypot(window.innerWidth, window.innerHeight) * 0.6
    const beams = 36
    this.add('back', duration, (ctx, p, t) => {
      const open = easeOut(Math.min(1, p * 3))
      const light = (1 - p) ** 1.3
      for (let i = 0; i < beams; i++) {
        // Deux éventails opposés, qui s'ouvrent en balayant
        const side = i % 2 ? 0 : Math.PI
        const f = i / beams - 0.5
        const a = side + f * (0.5 + open * 2.1) + t * 0.25
        const hue = ((i / beams) * 330 + t * 60) % 360
        const g = ctx.createRadialGradient(
          b.x,
          b.y,
          b.w * 0.2,
          b.x,
          b.y,
          reach * open,
        )
        g.addColorStop(0, `hsl(${hue} 95% 70% / ${light * 0.7})`)
        g.addColorStop(1, `hsl(${hue} 95% 60% / 0)`)
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(b.x, b.y)
        ctx.arc(b.x, b.y, reach * open, a - 0.035, a + 0.035)
        ctx.fill()
      }
      softDisc(ctx, b.x, b.y, b.h, '#ffffff', light * 0.35)
    })
    const bubbles = Array.from({ length: 46 }, () => ({
      a: rand(0, TAU),
      r: rand(0.6, 2.6),
      size: rand(3, 13),
      hue: rand(0, 360),
    }))
    this.add('front', duration, (ctx, p, t) => {
      for (const s of bubbles) {
        const r = b.w * s.r * easeOut(p)
        const hue = (s.hue + t * 160) % 360
        ctx.globalAlpha = (1 - p) ** 1.5 * 0.8
        ctx.strokeStyle = `hsl(${hue} 95% 72%)`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(
          b.x + Math.cos(s.a + p * 0.5) * r,
          b.y + Math.sin(s.a + p * 0.5) * r - p * 40,
          s.size,
          0,
          TAU,
        )
        ctx.stroke()
      }
    })
  }
}

// Queue d'une comète : les positions passées du même trajet, de plus en plus
// fines. Seuls les segments du bon côté de la carte sont tracés.
function trail(
  ctx: CanvasRenderingContext2D,
  p: number,
  fade: number,
  color: string,
  size: number,
  inFront: boolean,
  path: Path,
) {
  const steps = 26
  ctx.lineCap = 'round'
  for (let i = 0; i < steps && p > i * 0.007; i++) {
    const a = path(p - i * 0.007)
    if (a.z > 0 !== inFront) {
      continue
    }
    const b = path(Math.max(0, p - i * 0.007 - 0.0075))
    const k = 1 - i / steps
    ctx.globalAlpha = k * k * fade
    ctx.strokeStyle = i < 2 ? '#ffffff' : color
    ctx.lineWidth = size * k
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }
}

// ── Tracés ─────────────────────────────────────────────────────────────────

function cardPath(ctx: CanvasRenderingContext2D, b: Box, grow: number) {
  ctx.beginPath()
  ctx.roundRect(
    b.x - b.w / 2 - grow,
    b.y - b.h / 2 - grow,
    b.w + grow * 2,
    b.h + grow * 2,
    b.w * 0.07 + grow,
  )
}

function softDisc(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
  alpha: number,
) {
  if (r <= 0 || alpha <= 0) {
    return
  }
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `${color}${alphaHex(alpha)}`)
  g.addColorStop(0.4, `${color}${alphaHex(alpha * 0.35)}`)
  g.addColorStop(1, `${color}00`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// Étoile à quatre branches effilées
function star(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string,
) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(x, y - r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.quadraticCurveTo(x, y, x, y + r)
  ctx.quadraticCurveTo(x, y, x - r, y)
  ctx.quadraticCurveTo(x, y, x, y - r)
  ctx.fill()
}

// Point du contour de la carte, `at` en tours depuis le coin haut gauche
function edgePoint(b: Box, at: number) {
  const d = (((at % 1) + 1) % 1) * 2 * (b.w + b.h)
  const left = b.x - b.w / 2
  const top = b.y - b.h / 2
  if (d < b.w) {
    return { x: left + d, y: top }
  }
  if (d < b.w + b.h) {
    return { x: left + b.w, y: top + d - b.w }
  }
  if (d < 2 * b.w + b.h) {
    return { x: left + 2 * b.w + b.h - d, y: top + b.h }
  }
  return { x: left, y: top + 2 * (b.w + b.h) - d }
}

function bolt(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  jitter: number,
  width: number,
  color: string,
) {
  const steps = 11
  ctx.beginPath()
  ctx.moveTo(x0, y0)
  for (let i = 1; i < steps; i++) {
    const k = i / steps
    ctx.lineTo(
      x0 + (x1 - x0) * k + rand(-jitter, jitter),
      y0 + (y1 - y0) * k + rand(-jitter, jitter) * 0.5,
    )
  }
  ctx.lineTo(x1, y1)
  ctx.lineJoin = 'round'
  for (const [w, c] of [
    [width * 3.5, `${color}66`],
    [width * 1.6, color],
    [width * 0.6, '#ffffff'],
  ] as const) {
    ctx.lineWidth = w
    ctx.strokeStyle = c
    ctx.stroke()
  }
}
