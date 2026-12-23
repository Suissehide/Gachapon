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
      // Elle part de la lueur que laisse la capsule, sans trou noir
      const light = Math.min(1, p * 6) * (0.35 + 0.65 * p ** 1.4) * power
      blit(ctx, grain(color), b.x, b.y, r * 2, r * 2, 0, light)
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

  // Deux points de lumière courent sur le contour de la carte, qui tourne
  contour(
    b: Box,
    color: string,
    duration: number,
    laps: number,
    facing: () => number,
  ) {
    const steps = 70
    this.add('front', duration, (ctx, p) => {
      const fade = Math.min(1, p * 6) * Math.min(1, (1 - p) * 10)
      const head = p * p * laps
      const seen = { ...b, w: b.w * facing() }
      for (let i = 0; i < steps; i++) {
        const k = 1 - i / steps
        const size = b.w * (0.08 + 0.1 * k * k)
        for (const start of [0, 0.5]) {
          const at = edgePoint(seen, start + head - i * 0.0032 * (0.5 + p))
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

  // Des éclats pleins (gemmes, étoiles, feuilles…) jaillissent en tournant sur
  // eux-mêmes, puis retombent : ils ont du poids, là où les grains flottent.
  shatter(
    b: Box,
    shape: Shape,
    colors: Palette,
    o: {
      count: number
      speed: number
      duration: number
      gravity: number
      size: number
    },
  ) {
    const drag = 2.2
    const items = make(o.count, (i) => {
      const from = within(b, i / (o.count * density()) + rand(-0.02, 0.02))
      const a = Math.atan2(from.y - b.y, from.x - b.x) + rand(-0.35, 0.35)
      const v = o.speed * rand(0.3, 1)
      const color = pick(colors)
      return {
        ...from,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - o.speed * 0.18,
        size: o.size * rand(0.5, 1.25),
        angle: rand(0, TAU),
        spin: rand(-5, 5),
        flip: rand(2.5, 7),
        phase: rand(0, TAU),
        life: rand(0.65, 1),
        front: Math.random() < 0.4,
        image: solid(shape, color),
        halo: grain(color),
      }
    })
    for (const layer of ['back', 'front'] as const) {
      const own = items.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, p, t) => {
        const slow = Math.exp(-drag * t)
        const travel = (1 - slow) / drag
        const fall = (o.gravity * (t - travel)) / drag
        for (const s of own) {
          const k = p / s.life
          if (k >= 1) {
            continue
          }
          const x = s.x + s.vx * travel
          const y = s.y + s.vy * travel + fall
          // Le demi-tour sur elle-même : la pièce s'amincit, puis revient
          const face = Math.cos(s.phase + s.flip * t)
          const size = s.size * Math.min(1, t * 9 + 0.2, (1 - k) * 5)
          const w = size * Math.max(0.12, Math.abs(face))
          const angle = s.angle + s.spin * travel * 2
          ctx.globalCompositeOperation = 'lighter'
          blit(ctx, s.halo, x, y, size * 2.4, size * 2.4, 0, 0.28 * (1 - k))
          ctx.globalCompositeOperation = 'source-over'
          blit(ctx, s.image, x, y, w, size, angle, 1)
          // Bref reflet quand elle présente sa face
          ctx.globalCompositeOperation = 'lighter'
          blit(ctx, s.image, x, y, w, size, angle, clamp01(face - 0.8) * 3)
        }
      })
    }
  }

  // Volutes de fumée douce chassées par la détente, qui gonflent et se dissipent
  smoke(
    b: Box,
    color: string,
    o: { count: number; reach: number; duration: number; size: number },
  ) {
    const items = make(o.count, (i) => {
      const from = within(b, i / (o.count * density()) + rand(-0.03, 0.03))
      return {
        ...from,
        a: Math.atan2(from.y - b.y, from.x - b.x) + rand(-0.3, 0.3),
        go: o.reach * rand(0.35, 1),
        size: o.size * rand(0.6, 1.2),
        turn: rand(-0.6, 0.6),
        life: rand(0.6, 1),
      }
    })
    this.add('back', o.duration, (ctx, p) => {
      ctx.globalCompositeOperation = 'source-over'
      for (const s of items) {
        const k = p / s.life
        if (k >= 1) {
          continue
        }
        const go = s.go * easeOut(k)
        const size = s.size * (0.35 + 0.65 * easeOut(k))
        blit(
          ctx,
          solid('smoke', color),
          s.x + Math.cos(s.a) * go,
          s.y + Math.sin(s.a) * go - 18 * k,
          size,
          size,
          s.turn * k,
          Math.min(1, k * 8) * (1 - k) ** 1.6 * 0.55,
        )
      }
    })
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

  // ── Signature ────────────────────────────────────────────────────────────

  // Holographique : un trait de lumière blanche entre dans la carte, qui le
  // disperse comme un prisme. L'éventail de couleurs s'ouvre jusqu'à faire le
  // tour complet au moment `open`, puis tourne lentement et s'éteint.
  prism(b: Box, o: { open: number; duration: number; reach: number }) {
    const rays = 36
    this.add('back', o.duration, (ctx, _, t) => {
      const before = clamp01(t / o.open)
      const after = clamp01((t - o.open) / (o.duration - o.open))
      const enter = easeOut(clamp01(before * 2.6))
      const start = -o.reach
      const head = start * (1 - enter)
      const white = after === 0 ? 1 : (1 - after) ** 8
      blit(
        ctx,
        grain('#ffffff'),
        b.x + (start + head) / 2,
        b.y,
        (head - start) * 1.5,
        b.w * 0.12,
        0,
        white,
      )
      const spread = 0.1 + (Math.PI - 0.1) * clamp01((before - 0.3) / 0.7) ** 3
      const grow = easeOut(clamp01((before - 0.3) * 2)) * 0.55 + after ** 0.4
      const light = clamp01((before - 0.3) * 5) * (1 - after) ** 1.6 * 0.5
      const len = o.reach * Math.min(1, grow)
      for (let i = 0; i < rays; i++) {
        const k = (i + 0.5) / rays
        const a = (k * 2 - 1) * spread + after * 0.5
        blit(
          ctx,
          beam(SPECTRUM[Math.floor(k * SPECTRUM.length)]),
          b.x + (Math.cos(a) * len) / 2,
          b.y + (Math.sin(a) * len) / 2,
          len,
          len * (0.1 + 0.16 * (spread / Math.PI)),
          a,
          light * (0.75 + 0.25 * Math.sin(k * 31 + t * 3)),
        )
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

// ── Éclats pleins ──────────────────────────────────────────────────────────

export type Shape = 'gem' | 'coin' | 'leaf' | 'foil' | 'smoke'

function polygon(ctx: CanvasRenderingContext2D, points: [number, number][]) {
  ctx.beginPath()
  for (const [x, y] of points) {
    ctx.lineTo(x, y)
  }
  ctx.closePath()
}

function shade(ctx: CanvasRenderingContext2D, light: number) {
  ctx.fillStyle =
    light > 0 ? `rgb(255 255 255 / ${light})` : `rgb(20 10 50 / ${-light})`
  ctx.fill()
}

// Chaque forme est peinte dans un carré de 128, lumière venue d'en haut à
// gauche : aplats francs du dessin animé, volume et reflet d'un vrai objet.
const SHAPES: Record<
  Shape,
  (ctx: CanvasRenderingContext2D, color: string) => void
> = {
  // Gemme taillée : une couronne claire, une culasse sombre, un reflet
  gem: (ctx, color) => {
    polygon(ctx, [
      [64, 6],
      [98, 40],
      [84, 104],
      [62, 122],
      [38, 98],
      [30, 36],
    ])
    ctx.fillStyle = color
    ctx.fill()
    polygon(ctx, [
      [64, 6],
      [30, 36],
      [58, 50],
    ])
    shade(ctx, 0.65)
    polygon(ctx, [
      [30, 36],
      [58, 50],
      [62, 122],
      [38, 98],
    ])
    shade(ctx, 0.25)
    polygon(ctx, [
      [98, 40],
      [58, 50],
      [62, 122],
      [84, 104],
    ])
    shade(ctx, -0.3)
  },
  // Pièce frappée du soleil qui orne le dos des cartes
  coin: (ctx, color) => {
    const disc = (r: number, x = 64, y = 64) => {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, TAU)
    }
    disc(58)
    const g = ctx.createLinearGradient(20, 10, 108, 118)
    g.addColorStop(0, '#fffbe6')
    g.addColorStop(0.35, color)
    g.addColorStop(1, '#92400e')
    ctx.fillStyle = g
    ctx.fill()
    disc(47)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgb(120 53 15 / 0.45)'
    ctx.stroke()
    const sun = Array.from({ length: 16 }, (_, i): [number, number] => {
      const r = i % 2 ? 15 : 36
      const a = (i / 16) * TAU
      return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r]
    })
    // Creusé : l'ombre d'un côté, la lumière de l'autre
    polygon(
      ctx,
      sun.map(([x, y]) => [x - 2, y - 2]),
    )
    shade(ctx, -0.35)
    polygon(ctx, sun)
    ctx.fillStyle = '#fff3c4'
    ctx.fill()
  },
  leaf: (ctx, color) => {
    ctx.beginPath()
    ctx.moveTo(64, 6)
    ctx.quadraticCurveTo(112, 56, 64, 122)
    ctx.quadraticCurveTo(16, 56, 64, 6)
    ctx.fillStyle = color
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(64, 6)
    ctx.quadraticCurveTo(16, 56, 64, 122)
    ctx.closePath()
    shade(ctx, 0.3)
    ctx.beginPath()
    ctx.moveTo(64, 12)
    ctx.lineTo(64, 116)
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgb(255 255 255 / 0.55)'
    ctx.stroke()
  },
  // Feuille holographique : tout le spectre y glisse en biais
  foil: (ctx, color) => {
    ctx.beginPath()
    ctx.roundRect(34, 12, 60, 104, 12)
    ctx.fillStyle = color
    ctx.fill()
    const g = ctx.createLinearGradient(20, 10, 108, 118)
    SPECTRUM.forEach((c, i) => {
      g.addColorStop(i / (SPECTRUM.length - 1), c)
    })
    ctx.globalAlpha = 0.7
    ctx.fillStyle = g
    ctx.fill()
    ctx.globalAlpha = 1
    polygon(ctx, [
      [34, 74],
      [94, 26],
      [94, 48],
      [34, 96],
    ])
    shade(ctx, 0.6)
  },
  smoke: (ctx, color) => {
    const lobes: [number, number, number][] = [
      [64, 68, 56],
      [42, 76, 38],
      [86, 74, 38],
      [52, 48, 38],
      [80, 50, 34],
    ]
    for (const [i, [x, y, r]] of lobes.entries()) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      // Les bosses du dessus prennent la lumière
      const tint = i > 2 ? '#ffffff' : color
      g.addColorStop(0, tint)
      g.addColorStop(1, faded(tint))
      ctx.globalAlpha = i > 2 ? 0.4 : 0.6
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    }
  },
}

const solid = (shape: Shape, color: string) =>
  image(`${shape}${color}`, 128, 128, (ctx) => SHAPES[shape](ctx, color))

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

// Point au hasard entre le centre de la carte et son contour
function within(b: Box, at: number): Point {
  const edge = edgePoint(b, at)
  const k = rand(0.25, 0.95)
  return { x: b.x + (edge.x - b.x) * k, y: b.y + (edge.y - b.y) * k }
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
