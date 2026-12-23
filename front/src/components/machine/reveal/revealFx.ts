import gsap from 'gsap'

// Moteur d'effets du reveal : deux canvas plein écran, l'un derrière la carte
// en scène, l'autre devant. Tout est fait de lumière : des grains flous
// additionnés, étirés par leur vitesse, à des profondeurs différentes. Chaque
// effet est une fonction pure de son temps, portée par gsap : même rendu à 60
// et à 120 images par seconde.

type Layer = 'back' | 'front'
type Draw = (ctx: CanvasRenderingContext2D, p: number, t: number) => void
export type Box = { x: number; y: number; w: number; h: number }
type Palette = readonly string[]

const TAU = Math.PI * 2
// La lumière est floue par nature : inutile de la calculer plus finement
const MAX_DPR = 1.5
// Moins de grains sur petit écran
const density = () => (window.innerWidth < 768 ? 0.55 : 1)

const rand = (min: number, max: number) => min + Math.random() * (max - min)
const pick = <T>(list: readonly T[]): T =>
  list[Math.floor(Math.random() * list.length)]
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const easeOut = (p: number) => 1 - (1 - p) ** 3
const make = <T>(count: number, build: (i: number) => T): T[] =>
  Array.from({ length: Math.round(count * density()) }, (_, i) => build(i))

// Le spectre complet, pour l'holographique
export const SPECTRUM: Palette = Array.from(
  { length: 12 },
  (_, i) => `hsl(${i * 30} 95% 64%)`,
)

// La même teinte, invisible : fondre vers `transparent` passerait par du gris
const faded = (color: string) =>
  color.startsWith('#') ? `${color}00` : color.replace(')', ' / 0)')

let dpr = 1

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
    dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR)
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

  private add(layer: Layer, duration: number, draw: Draw) {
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

  // ── Lumières ─────────────────────────────────────────────────────────────

  glow(b: Box, color: string, radius: number, duration: number, power = 1) {
    this.add('back', duration, (ctx, p) => {
      const r = radius * (0.7 + 0.3 * easeOut(p))
      const rise = Math.min(1, p * 12)
      blit(
        ctx,
        grain(color),
        b.x,
        b.y,
        r * 2,
        r * 2,
        0,
        rise * (1 - p) ** 2 * power,
      )
    })
  }

  // La lumière monte derrière la carte, jusqu'au retournement
  swell(b: Box, color: string, duration: number, power: number) {
    this.add('back', duration, (ctx, p) => {
      const r = b.h * (0.75 + 0.45 * p)
      blit(ctx, grain(color), b.x, b.y, r * 2, r * 2, 0, p ** 1.4 * power)
    })
  }

  // Onde de choc : un front de lumière qui s'élargit et se dissout
  shock(b: Box, color: string, radius: number, duration: number, power = 1) {
    this.add('back', duration, (ctx, p) => {
      const r = b.w * 0.3 + easeOut(p) * radius
      blit(ctx, ring(color), b.x, b.y, r * 2, r * 2, 0, (1 - p) ** 1.6 * power)
    })
  }

  // La carte vue par la tranche : une lame de lumière
  slit(b: Box, color: string, duration: number) {
    this.add('front', duration, (ctx, p) => {
      const light = Math.sin(Math.PI * Math.min(1, p * 1.1)) ** 0.7
      const tall = b.h * (1.05 + 0.5 * easeOut(p))
      blit(ctx, grain(color), b.x, b.y, b.w * 0.55, tall * 1.25, 0, light * 0.8)
      blit(ctx, grain('#ffffff'), b.x, b.y, b.w * 0.09, tall, 0, light)
      blit(ctx, grain(color), b.x, b.y, b.w * 3.2 * p, b.w * 0.07, 0, light)
    })
  }

  // La face sort surexposée, puis retrouve ses couleurs. `facing` suit la
  // rotation : la lumière garde la largeur apparente de la carte.
  exposure(
    b: Box,
    color: string,
    duration: number,
    power: number,
    facing: () => number,
  ) {
    this.add('front', duration, (ctx, p) => {
      ctx.globalAlpha = (1 - p) ** 2 * power
      ctx.fillStyle = color
      cardPath(ctx, { ...b, w: b.w * facing() })
      ctx.fill()
    })
  }

  // Un reflet doux traverse la carte, suivi d'un second plus fin
  sweep(b: Box, colors: Palette, duration: number, power = 0.75) {
    this.add('front', duration, (ctx, p) => {
      cardPath(ctx, b)
      ctx.clip()
      for (const [lag, width, light] of [
        [0, 0.42, 1],
        [0.2, 0.1, 0.8],
      ]) {
        const k = easeOut(clamp01((p - lag) / (1 - lag)))
        const x = b.x + b.w * (-1.2 + k * 2.6)
        const g = ctx.createLinearGradient(
          x - b.w * width,
          b.y,
          x + b.w * width,
          b.y + b.w * width * 0.7,
        )
        g.addColorStop(0, faded(colors[0]))
        for (const [i, color] of colors.entries()) {
          g.addColorStop(0.2 + (0.6 * (i + 0.5)) / colors.length, color)
        }
        g.addColorStop(1, faded(colors[colors.length - 1]))
        ctx.globalAlpha = Math.sin(Math.PI * clamp01(k)) * light * power
        ctx.fillStyle = g
        ctx.fillRect(b.x - b.w, b.y - b.h, b.w * 2, b.h * 2)
      }
    })
  }

  // Deux points de lumière courent sur le contour de la carte
  contour(b: Box, color: string, duration: number, laps: number) {
    const steps = 70
    this.add('front', duration, (ctx, p) => {
      const fade = Math.min(1, p * 6) * Math.min(1, (1 - p) * 10)
      const head = p * p * laps
      for (let i = 0; i < steps; i++) {
        const k = 1 - i / steps
        const size = b.w * (0.08 + 0.1 * k * k)
        for (const start of [0, 0.5]) {
          const at = edgePoint(b, start + head - i * 0.0032 * (0.5 + p))
          const color2 = i < 3 ? '#ffffff' : color
          blit(ctx, grain(color2), at.x, at.y, size, size, 0, k * k * fade)
        }
      }
    })
  }

  // Rais de lumière volumétriques : fins, inégaux, en lente rotation
  beams(
    b: Box,
    colors: Palette,
    o: { count: number; reach: number; duration: number; power: number },
  ) {
    const items = make(o.count, (i) => ({
      a: (i / (o.count * density())) * TAU + rand(-0.12, 0.12),
      len: rand(0.45, 1),
      width: rand(0.05, 0.2),
      turn: rand(-0.18, 0.18),
      phase: rand(0, TAU),
      image: beam(colors[Math.floor((i / o.count) * colors.length)]),
    }))
    this.add('back', o.duration, (ctx, p, t) => {
      const open = easeOut(Math.min(1, p * 3.5))
      const light = Math.min(1, p * 20) * (1 - p) ** 1.5 * o.power
      for (const s of items) {
        const a = s.a + s.turn * t
        const len = o.reach * s.len * open
        const flicker = 0.7 + 0.3 * Math.sin(t * 2.4 + s.phase)
        blit(
          ctx,
          s.image,
          b.x + (Math.cos(a) * len) / 2,
          b.y + (Math.sin(a) * len) / 2,
          len,
          len * s.width,
          a,
          light * flicker,
        )
      }
    })
  }

  // ── Grains ───────────────────────────────────────────────────────────────

  // Avant : la lumière alentour est aspirée par la carte, en spirale
  gather(
    b: Box,
    colors: Palette,
    o: { count: number; duration: number; reach: number; spin?: number },
  ) {
    const spin = o.spin ?? 1.2
    const items = make(o.count, () => {
      const goal = edgePoint(b, Math.random())
      return {
        a: Math.atan2(goal.y - b.y, goal.x - b.x),
        r0: Math.hypot(goal.x - b.x, goal.y - b.y) * 0.9,
        r: o.reach * rand(0.35, 1),
        delay: rand(0, 0.35),
        z: rand(0.5, 1.5),
        image: grain(pick(colors)),
      }
    })
    const at = (s: (typeof items)[number], k: number) => {
      const away = 1 - k ** 2.2
      const a = s.a - spin * away
      const r = s.r0 + s.r * away
      return { x: b.x + Math.cos(a) * r, y: b.y + Math.sin(a) * r }
    }
    this.add('back', o.duration, (ctx, p) => {
      for (const s of items) {
        const k = (p - s.delay) / (1 - s.delay)
        if (k <= 0 || k >= 1) {
          continue
        }
        const here = at(s, k)
        const past = at(s, Math.max(0, k - 0.035))
        streak(ctx, s.image, here, past, 7 * s.z, Math.min(1, k * 3) * 0.9)
      }
    })
  }

  // Un tourbillon de poussière lumineuse enveloppe la carte, devant et
  // derrière, accélère et se resserre. `rise` le fait monter le long d'elle.
  vortex(
    b: Box,
    colors: Palette,
    o: {
      count: number
      duration: number
      turns: number
      rise?: number
      size?: number
    },
  ) {
    const rise = o.rise ?? 0
    const items = make(o.count, () => ({
      a: rand(0, TAU),
      y: rand(-0.62, 0.62),
      r: rand(0.75, 1.7),
      delay: rand(0, 0.25),
      lead: rand(0.8, 1.2),
      z: 0.35 + 1.5 * Math.random() ** 2.5,
      phase: rand(0, TAU),
      image: grain(pick(colors)),
    }))
    const at = (s: (typeof items)[number], p: number) => {
      const a = s.a + (p * 0.35 + p * p * 0.65) * TAU * o.turns * s.lead
      const r = b.w * (0.6 + (s.r - 0.6) * (1 - p * p))
      const depth = Math.sin(a)
      return {
        x: b.x + Math.cos(a) * r,
        y: b.y + b.h * (s.y + rise * (0.5 - p)) + depth * r * 0.24,
        depth,
      }
    }
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, o.duration, (ctx, p, t) => {
        const fade = Math.min(1, (1 - p) * 9)
        for (const s of items) {
          const here = at(s, p)
          if (here.depth > 0 !== (layer === 'front')) {
            continue
          }
          const past = at(s, Math.max(0, p - 0.014 / o.duration))
          const near = 0.75 + 0.35 * here.depth
          const shine = twinkle(t, s.phase)
          const light = clamp01((p - s.delay) * 6) * fade
          const size = (o.size ?? 8) * s.z * near
          streak(ctx, s.image, here, past, size, light * (0.45 + 0.55 * shine))
          if (shine > 0.93) {
            sparkle(ctx, here.x, here.y, size * 6 * (shine - 0.7), light)
          }
        }
      })
    }
  }

  // Après : la matière jaillit du contour, freine dans l'air et retombe.
  // Quelques grains flous passent tout près de l'œil.
  burst(
    b: Box,
    colors: Palette,
    o: {
      count: number
      speed: number
      duration: number
      gravity?: number
      size?: number
      drag?: number
      glitter?: boolean
    },
  ) {
    const drag = o.drag ?? 3
    const gravity = o.gravity ?? 0
    const items = make(o.count, () => {
      const from = edgePoint(b, Math.random())
      const a = Math.atan2(from.y - b.y, from.x - b.x) + rand(-0.5, 0.5)
      // Peu de grains rapides, beaucoup de lents : un nuage, pas un anneau
      const v = o.speed * (0.12 + 0.88 * Math.random() ** 1.8)
      const close = Math.random() < 0.05
      return {
        ...from,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        z: close ? rand(3, 6) : rand(0.35, 1.5),
        light: close ? 0.22 : 1,
        sway: rand(4, 22),
        phase: rand(0, TAU),
        life: rand(0.45, 1),
        front: close || Math.random() < 0.3,
        image: grain(pick(colors)),
      }
    })
    for (const layer of ['back', 'front'] as const) {
      const own = items.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, p, t) => {
        const slow = Math.exp(-drag * t)
        const travel = (1 - slow) / drag
        const fall = (gravity * (t - travel)) / drag
        for (const s of own) {
          const k = p / s.life
          if (k >= 1) {
            continue
          }
          const drift = Math.sin(t * 1.7 + s.phase) * s.sway * (1 - slow)
          const here = {
            x: s.x + s.vx * travel + drift,
            y: s.y + s.vy * travel + fall,
          }
          const past = {
            x: here.x - s.vx * slow * 0.035,
            y: here.y - (s.vy * slow + gravity * travel) * 0.035,
          }
          const shine = o.glitter ? twinkle(t, s.phase) : 0.8
          const size = (o.size ?? 6) * s.z * (1 - k * 0.4)
          const light = (1 - k * k) * s.light
          streak(ctx, s.image, here, past, size, light * (0.3 + 0.7 * shine))
          if (o.glitter && shine > 0.9 && s.light === 1) {
            sparkle(ctx, here.x, here.y, size * 9 * (shine - 0.7), light)
          }
        }
      })
    }
  }

  // Rémanence : des braises montent lentement autour de la carte
  embers(b: Box, colors: Palette, count: number, duration: number) {
    const items = make(count, () => ({
      x: b.x + rand(-0.95, 0.95) * b.w,
      y: b.y + rand(-0.3, 0.65) * b.h,
      up: rand(0.25, 0.8) * b.h,
      delay: rand(0, 0.45),
      z: rand(0.4, 1.4),
      phase: rand(0, TAU),
      image: grain(pick(colors)),
    }))
    this.add('front', duration, (ctx, p, t) => {
      for (const s of items) {
        const k = (p - s.delay) / (1 - s.delay)
        if (k <= 0) {
          continue
        }
        const light = Math.sin(Math.PI * k) * (0.4 + 0.6 * twinkle(t, s.phase))
        const x = s.x + Math.sin(t * 1.3 + s.phase) * 16
        blit(ctx, s.image, x, s.y - s.up * k, 7 * s.z, 7 * s.z, 0, light)
      }
    })
  }

  // Pluie de poussière d'or sur tout l'écran, en trois plans de profondeur
  rain(colors: Palette, count: number, duration: number) {
    const items = make(count, (i) => {
      const z = [0.5, 1, 2.2][i % 3]
      return {
        x: rand(0, window.innerWidth),
        y: rand(-0.5, 0.35) * window.innerHeight,
        v: window.innerHeight * 0.17 * z * rand(0.8, 1.3),
        z,
        phase: rand(0, TAU),
        image: grain(pick(colors)),
      }
    })
    this.add('front', duration, (ctx, p, t) => {
      const light = Math.min(1, p * 5) * (1 - p)
      for (const s of items) {
        const x = s.x + Math.sin(t * 1.1 + s.phase) * 18 * s.z
        const y = s.y + s.v * t
        const shine = twinkle(t, s.phase)
        const alpha = light * (0.2 + 0.8 * shine) * (s.z > 2 ? 0.45 : 1)
        blit(ctx, s.image, x, y, 6 * s.z, 6 * s.z, 0, alpha)
        if (shine > 0.95 && s.z === 1) {
          sparkle(ctx, x, y, 16, light)
        }
      }
    })
  }

  // ── Signatures ───────────────────────────────────────────────────────────

  // Épique : la carte crépite, de fins arcs courent sur son bord
  crackle(b: Box, duration: number, rising: boolean) {
    const arcs = make(rising ? 16 : 9, (i) => {
      const at = Math.random()
      const from = edgePoint(b, at)
      const to = edgePoint(b, at + rand(0.06, 0.2))
      return {
        // De plus en plus serrés avant l'éclair, de plus en plus rares après
        start: rising ? (i / 16) ** 0.6 * 0.9 : (i / 9) ** 1.7 * 0.8,
        path: lightning(from.x, from.y, to.x, to.y, b.w * 0.07),
      }
    })
    this.add('front', duration, (ctx, p) => {
      for (const arc of arcs) {
        const k = (p - arc.start) / 0.13
        if (k > 0 && k < 1) {
          drawBolt(ctx, arc.path, 1.3, '#a78bfa', (1 - k) ** 2)
        }
      }
    })
  }

  // L'éclair tombe du haut de l'écran, ramifié, puis s'éteint en braise
  strike(b: Box) {
    const top = b.x + rand(-0.8, 0.8) * b.w
    const target = b.y - b.h * 0.48
    const trunk = lightning(top, -20, b.x, target, b.w * 0.3)
    const branches = Array.from({ length: 6 }, () => {
      const [x, y] = trunk[Math.floor(rand(0.2, 0.85) * trunk.length)]
      const reach = rand(0.5, 1.3) * b.w * (Math.random() < 0.5 ? -1 : 1)
      return lightning(x, y, x + reach, y + rand(0.3, 1.1) * b.w, b.w * 0.16)
    })
    this.add('front', 0.75, (ctx, p) => {
      const light = (1 - p) ** 2.4
      drawBolt(ctx, trunk, 4 * (1 - p * 0.6), '#8b5cf6', light)
      for (const path of branches) {
        drawBolt(ctx, path, 1.4, '#a78bfa', light * 0.8)
      }
      blit(ctx, grain('#c4b5fd'), b.x, target, b.w * 2, b.w * 0.9, 0, light)
    })
  }

  // Holographique : la carte séparée en rouge, vert et bleu, qui se rejoignent
  ghosts(b: Box, duration: number) {
    const channels = [
      { color: '#ff2d55', a: -Math.PI / 2 },
      { color: '#2dff8f', a: Math.PI / 6 },
      { color: '#3d7bff', a: (Math.PI * 5) / 6 },
    ]
    this.add('front', duration, (ctx, p) => {
      const gap = (1 - p ** 3) * b.w * 0.42
      const light = Math.min(1, p * 5) * Math.min(1, (1 - p) * 14)
      for (const c of channels) {
        // Images fantômes : chaque couche laisse une traînée de sa rotation
        for (let i = 0; i < 4; i++) {
          const a = c.a + (p - i * 0.025) ** 2 * 5
          cardPath(ctx, {
            ...b,
            x: b.x + Math.cos(a) * gap,
            y: b.y + Math.sin(a) * gap,
          })
          ctx.fillStyle = c.color
          ctx.strokeStyle = c.color
          ctx.globalAlpha = light * 0.05 * (1 - i / 4)
          ctx.fill()
          ctx.lineWidth = 7
          ctx.stroke()
          ctx.globalAlpha = light * 0.6 * (1 - i / 4) ** 2
          ctx.lineWidth = 1
          ctx.stroke()
        }
      }
    })
  }
}

// ── Images de lumière ──────────────────────────────────────────────────────

const images = new Map<string, HTMLCanvasElement>()

function image(
  key: string,
  w: number,
  h: number,
  paint: (ctx: CanvasRenderingContext2D) => void,
) {
  let canvas = images.get(key)
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) {
      paint(ctx)
    }
    images.set(key, canvas)
  }
  return canvas
}

// Remplit de `color`, puis ne garde que ce que dessine le masque
function masked(
  ctx: CanvasRenderingContext2D,
  color: string,
  mask: () => void,
) {
  const { width, height } = ctx.canvas
  ctx.globalCompositeOperation = 'source-over'
  mask()
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = color
  ctx.fillRect(0, 0, width, height)
}

function radial(
  ctx: CanvasRenderingContext2D,
  stops: readonly (readonly [number, number])[],
) {
  const r = ctx.canvas.width / 2
  const g = ctx.createRadialGradient(r, r, 0, r, r, r)
  for (const [at, alpha] of stops) {
    g.addColorStop(at, `rgb(255 255 255 / ${alpha})`)
  }
  ctx.fillStyle = g
  ctx.fillRect(0, 0, r * 2, r * 2)
}

// Grain : un cœur presque blanc dans un halo coloré
const grain = (color: string) =>
  image(`grain${color}`, 128, 128, (ctx) => {
    masked(ctx, color, () =>
      radial(ctx, [
        [0, 1],
        [0.12, 0.8],
        [0.3, 0.3],
        [0.6, 0.07],
        [1, 0],
      ]),
    )
    ctx.globalCompositeOperation = 'lighter'
    radial(ctx, [
      [0, 0.85],
      [0.1, 0.4],
      [0.22, 0],
      [1, 0],
    ])
  })

const ring = (color: string) =>
  image(`ring${color}`, 512, 512, (ctx) =>
    masked(ctx, color, () =>
      radial(ctx, [
        [0, 0],
        [0.55, 0.02],
        [0.84, 0.3],
        [0.93, 0.95],
        [0.96, 0.5],
        [1, 0],
      ]),
    ),
  )

// Rai : intense à la source, il s'efface en longueur comme en largeur
const beam = (color: string) =>
  image(`beam${color}`, 256, 64, (ctx) => {
    masked(ctx, color, () => {
      const g = ctx.createLinearGradient(0, 0, 256, 0)
      g.addColorStop(0, 'rgb(255 255 255 / 0)')
      g.addColorStop(0.12, 'rgb(255 255 255 / 0.9)')
      g.addColorStop(0.45, 'rgb(255 255 255 / 0.32)')
      g.addColorStop(1, 'rgb(255 255 255 / 0)')
      ctx.fillStyle = g
      // Le faisceau s'évase : il part d'un point
      ctx.beginPath()
      ctx.moveTo(0, 32)
      ctx.lineTo(256, 0)
      ctx.lineTo(256, 64)
      ctx.fill()
    })
    ctx.globalCompositeOperation = 'destination-in'
    const across = ctx.createLinearGradient(0, 0, 0, 64)
    across.addColorStop(0, 'rgb(0 0 0 / 0)')
    across.addColorStop(0.5, 'rgb(0 0 0 / 1)')
    across.addColorStop(1, 'rgb(0 0 0 / 0)')
    ctx.fillStyle = across
    ctx.fillRect(0, 0, 256, 64)
  })

// ── Tracés ─────────────────────────────────────────────────────────────────

function blit(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number,
) {
  if (alpha <= 0.004 || w <= 0 || h <= 0) {
    return
  }
  const c = Math.cos(angle) * dpr
  const s = Math.sin(angle) * dpr
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.setTransform(c, s, -s, c, x * dpr, y * dpr)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
}

type Point = { x: number; y: number }

// Grain étiré entre sa position et celle d'un instant plus tôt. `size` est le
// diamètre du cœur visible, le halo déborde autour.
function streak(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  here: Point,
  past: Point,
  size: number,
  alpha: number,
) {
  const dx = here.x - past.x
  const dy = here.y - past.y
  const d = size * 2.2
  blit(
    ctx,
    img,
    here.x - dx / 2,
    here.y - dy / 2,
    d + Math.hypot(dx, dy) * 1.6,
    d,
    Math.atan2(dy, dx),
    alpha,
  )
}

// Éclat de diamant : deux lames très fines, comme dans un objectif
function sparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
) {
  const img = grain('#fff7e0')
  blit(ctx, img, x, y, r * 4, r * 0.28, 0, alpha)
  blit(ctx, img, x, y, r * 0.28, r * 2.8, 0, alpha)
}

// Scintillement d'une paillette qui tourne : terne, puis un bref éclat
const twinkle = (t: number, phase: number) =>
  Math.abs(Math.sin(t * 3.1 + phase * 3)) ** 5

function cardPath(ctx: CanvasRenderingContext2D, b: Box) {
  ctx.beginPath()
  ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, b.w * 0.07)
}

// Point du contour de la carte, `at` en tours depuis le coin haut gauche
function edgePoint(b: Box, at: number): Point {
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

type Bolt = [number, number][]

// Tracé fractal : chaque segment se casse en son milieu, de moins en moins
function lightning(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  jitter: number,
): Bolt {
  let path: Bolt = [
    [x0, y0],
    [x1, y1],
  ]
  for (let amp = jitter, i = 0; i < 6; i++, amp *= 0.55) {
    path = path.flatMap(([x, y], j): Bolt => {
      const next = path[j + 1]
      return next
        ? [
            [x, y],
            [
              (x + next[0]) / 2 + rand(-amp, amp),
              (y + next[1]) / 2 + rand(-amp, amp) * 0.6,
            ],
          ]
        : [[x, y]]
    })
  }
  return path
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  path: Bolt,
  width: number,
  color: string,
  alpha: number,
) {
  ctx.beginPath()
  for (const [x, y] of path) {
    ctx.lineTo(x, y)
  }
  ctx.lineJoin = 'round'
  for (const [w, c, a] of [
    [width * 9, color, 0.1],
    [width * 4, color, 0.25],
    [width * 1.5, color, 0.8],
    [width * 0.6, '#ffffff', 1],
  ] as const) {
    ctx.globalAlpha = alpha * a
    ctx.lineWidth = w
    ctx.strokeStyle = c
    ctx.stroke()
  }
}
