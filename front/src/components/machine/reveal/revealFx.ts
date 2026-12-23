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
// Dépasse un peu, puis se cale
const easeBack = (p: number) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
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
      /** Part de la vitesse qui part vers le haut : 1, une fontaine */
      lift?: number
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
        vy: Math.sin(a) * v - o.speed * (o.lift ?? 0.18) * rand(0.5, 1.2),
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
    o: {
      count: number
      reach: number
      duration: number
      size: number
      /** Nuage lumineux : ses couleurs s'additionnent */
      glow?: boolean
    },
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
      ctx.globalCompositeOperation = o.glow ? 'lighter' : 'source-over'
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

  /** Prépare les nuages à venir : peints et envoyés au GPU dans un temps mort */
  prime(colors: Palette) {
    this.add('back', 0.1, (ctx) => {
      for (const color of colors) {
        blit(ctx, solid('smoke', color), 0, 0, 1, 1, 0, 0.01)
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

  // ── Signatures : une par rareté ──────────────────────────────────────────

  // Peu commune : une bourrasque traverse, s'enroule autour de la carte et
  // l'emporte dans son mouvement
  gust(b: Box, colors: Palette, duration: number) {
    // Deux courants qui se suivent, plutôt que des traits en tous sens
    const items = make(66, (i) => ({
      y: rand(-0.55, 0.55) * b.h,
      r: rand(0.42, 0.7) * b.h,
      a: (i % 2) * Math.PI + rand(0, 0.9),
      lag: rand(0, 0.3),
      z: rand(0.5, 1.4),
      leaf: i % 3 === 0,
      flip: rand(5, 11),
      image: i % 3 === 0 ? solid('leaf', pick(colors)) : grain(pick(colors)),
    }))
    const at = (s: (typeof items)[number], k: number) => {
      const u = k * 1.8 - 0.8
      const wrap = Math.exp(-((u * 2.4) ** 2))
      const a = s.a + k * TAU * 1.5
      return {
        x: b.x + u * b.w * 3.4,
        y: b.y + s.y * (1 - wrap) + Math.cos(a) * s.r * wrap - u * b.h * 0.12,
        depth: Math.sin(a) * wrap,
      }
    }
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, duration, (ctx, p, t) => {
        for (const s of items) {
          const k = (p - s.lag) / (1 - s.lag)
          if (k <= 0 || k >= 1) {
            continue
          }
          const here = at(s, k)
          if (here.depth > 0 !== (layer === 'front')) {
            continue
          }
          const light = Math.sin(Math.PI * k) ** 0.6
          if (s.leaf) {
            ctx.globalCompositeOperation = 'source-over'
            const size = b.w * 0.17 * s.z
            const face = Math.max(0.15, Math.abs(Math.cos(t * s.flip + s.a)))
            blit(ctx, s.image, here.x, here.y, size * face, size, t * 5, light)
            ctx.globalCompositeOperation = 'lighter'
            continue
          }
          let from = here
          for (let i = 1; i <= 7; i++) {
            const past = at(s, k - i * 0.02)
            const fade = light * (1 - i / 8) * 0.5
            streak(ctx, s.image, from, past, 11 * s.z, fade)
            from = past
          }
        }
      })
    }
  }

  // Rare : le givre prend la carte, des cristaux poussent sur tout son
  // contour, puis la gangue vole en éclats
  frost(b: Box, colors: Palette, open: number, duration: number) {
    const items = make(84, (i) => {
      const inward = i % 5 < 2
      const from = edgePoint(b, i / (84 * density()) + rand(-0.01, 0.01))
      const out = Math.atan2(from.y - b.y, from.x - b.x)
      const angle = out + (inward ? Math.PI : 0) + rand(-0.5, 0.5)
      const v = b.w * rand(2, 8)
      return {
        ...from,
        angle,
        len: b.w * rand(0.16, 0.5) * (inward ? 0.9 : 1),
        start: rand(0, 0.6),
        vx: Math.cos(out) * v,
        vy: Math.sin(out) * v - b.w * 1.6,
        spin: rand(-7, 7),
        life: rand(0.55, 1),
        image: solid('shard', pick(colors)),
      }
    })
    this.add('front', duration, (ctx, _, t) => {
      const k = clamp01(t / open)
      ctx.globalCompositeOperation = 'source-over'
      if (k < 1) {
        cardPath(ctx, b)
        ctx.globalAlpha = k ** 1.5 * 0.82
        ctx.fillStyle = '#dff1ff'
        ctx.fill()
      }
      const flying = Math.max(0, t - open)
      const travel = (1 - Math.exp(-2.4 * flying)) / 2.4
      const fall = b.w * 4.2 * flying * flying
      const gone = flying / (duration - open)
      for (const s of items) {
        const grown = easeBack(clamp01((k - s.start) / 0.4))
        const left = clamp01((1 - gone / s.life) * 3)
        const len = s.len * grown * left
        const x = s.x + Math.cos(s.angle) * len * 0.5 + s.vx * travel
        const y = s.y + Math.sin(s.angle) * len * 0.5 + s.vy * travel + fall
        const angle = s.angle + Math.PI / 2 + s.spin * travel * 2
        const flash = Math.max(0, Math.cos(flying * s.spin)) * 0.35
        blit(ctx, s.image, x, y, len * 0.36, len, angle, 0.92)
        ctx.globalCompositeOperation = 'lighter'
        blit(ctx, s.image, x, y, len * 0.36, len, angle, flash)
        ctx.globalCompositeOperation = 'source-over'
      }
    })
  }

  // Épique : un trou noir s'ouvre derrière la carte. Son disque de lumière
  // s'emballe en se resserrant, jusqu'à tout avaler.
  hole(b: Box, colors: Palette, duration: number) {
    const tilt = -0.3
    const items = make(420, () => ({
      a: rand(0, TAU),
      r: b.w * (0.55 + 1.9 * Math.random() ** 1.3),
      lift: rand(-0.05, 0.05),
      z: rand(0.5, 1.5),
      image: grain(pick(colors)),
    }))
    const at = (s: (typeof items)[number], p: number) => {
      const r = s.r * (1 - p ** 3)
      const a = s.a + (2.2 * p + 5 * p ** 3) * ((b.w * 1.6) / s.r) ** 0.8
      const x = Math.cos(a) * r
      const y = Math.sin(a) * r * 0.3 + s.lift * r
      return {
        x: b.x + x * Math.cos(tilt) - y * Math.sin(tilt),
        y: b.y + x * Math.sin(tilt) + y * Math.cos(tilt),
        depth: Math.sin(a),
      }
    }
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, duration, (ctx, p) => {
        const light = Math.min(1, p * 6)
        if (layer === 'back') {
          const r = b.w * 0.8 * easeOut(Math.min(1, p * 2.4)) * (1 - p ** 5)
          blit(ctx, grain('#7c3aed'), b.x, b.y, r * 7, r * 5, tilt, light * 0.7)
          ctx.globalCompositeOperation = 'source-over'
          blit(ctx, voidDisc(), b.x, b.y, r * 2.2, r * 2.2, 0, 1)
          ctx.globalCompositeOperation = 'lighter'
          blit(ctx, ring('#e9d5ff'), b.x, b.y, r * 2.15, r * 2.15, 0, light)
        }
        for (const s of items) {
          const here = at(s, p)
          if (here.depth > 0 !== (layer === 'front')) {
            continue
          }
          const past = at(s, Math.max(0, p - 0.02))
          streak(ctx, s.image, here, past, 5.5 * s.z, light * 0.8)
        }
      })
    }
  }

  // Trait de lumière horizontal, comme dans un objectif face à une étoile
  flare(b: Box, color: string, duration: number) {
    const wide = Math.max(window.innerWidth, b.w * 5) * 1.5
    this.add('front', duration, (ctx, p) => {
      const light = (1 - p) ** 2.2
      const w = wide * (0.5 + 0.5 * easeOut(p))
      blit(ctx, grain(color), b.x, b.y, w, b.w * 0.5 * light, 0, light)
      blit(ctx, grain('#ffffff'), b.x, b.y, w * 0.8, b.w * 0.09, 0, light)
      const r = b.h * 2.6 * (1 - p * 0.5)
      blit(ctx, grain(color), b.x, b.y, r, r, 0, light)
    })
  }

  // Brillante : deux rubans d'or montent en s'enroulant autour de la carte et
  // sèment des paillettes, qui restent suspendues bien après leur passage
  ribbons(b: Box, colors: Palette, climb: number, duration: number) {
    const steps = 80
    const at = (side: number, k: number) => {
      const a = side * Math.PI + k * TAU * 1.6
      const r = b.w * (0.95 - 0.25 * k)
      return {
        x: b.x + Math.cos(a) * r,
        y: b.y + b.h * (0.72 - 1.4 * k) + Math.sin(a) * r * 0.22,
        depth: Math.sin(a),
      }
    }
    const dust = make(420, (i) => {
      const born = Math.random()
      const from = at(i % 2, born)
      return {
        x: from.x + rand(-0.13, 0.13) * b.w,
        y: from.y + rand(-0.13, 0.13) * b.w,
        depth: from.depth,
        born: born * climb,
        dx: rand(-14, 14),
        fall: rand(6, 46),
        z: 0.35 + Math.random() ** 2 * 1.2,
        life: rand(0.55, 1),
        phase: rand(0, TAU),
        image: grain(pick(colors)),
      }
    })
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, duration, (ctx, _, t) => {
        const front = layer === 'front'
        const head = (t / climb) * 1.35
        for (const side of [0, 1]) {
          for (let i = 0; i < steps; i++) {
            const k = head - i * 0.0045
            if (k < 0 || k > 1) {
              continue
            }
            const here = at(side, k)
            if (here.depth > 0 !== front) {
              continue
            }
            const next = at(side, k + 0.006)
            const thin = (1 - i / steps) * Math.min(1, (1 - k) * 8)
            const size = b.w * 0.075 * thin
            streak(ctx, grain('#fcd34d'), next, here, size * 1.6, thin * 0.5)
            streak(ctx, grain('#ffffff'), next, here, size * 0.5, thin)
          }
        }
        for (const s of dust) {
          const age = t - s.born
          if (age <= 0 || s.depth > 0 !== front) {
            continue
          }
          const k = age / (duration * s.life)
          if (k >= 1) {
            continue
          }
          const shine = twinkle(t, s.phase)
          const x = s.x + s.dx * age
          const y = s.y + s.fall * age
          const light = Math.min(1, age * 8) * (1 - k * k)
          const size = 13 * s.z
          blit(ctx, s.image, x, y, size, size, 0, light * (0.25 + 0.75 * shine))
          if (shine > 0.8) {
            sparkle(ctx, x, y, size * 1.8 * (shine - 0.5), light)
          }
        }
      })
    }
  }

  // De grands éclats de joaillerie s'allument tour à tour sur la carte
  glints(b: Box, color: string, count: number, duration: number) {
    const items = make(count, (i) => {
      const from = edgePoint(b, i * 0.382 + rand(-0.04, 0.04))
      return { ...from, start: (i / count) * 0.7, size: rand(0.5, 1) * b.w }
    })
    this.add('front', duration, (ctx, p) => {
      for (const s of items) {
        const k = (p - s.start) / 0.3
        if (k <= 0 || k >= 1) {
          continue
        }
        const light = Math.sin(Math.PI * k) ** 1.5
        const size = s.size * light
        const turn = k * 0.5
        blit(ctx, grain(color), s.x, s.y, size, size, 0, light * 0.7)
        for (const a of [turn, turn + Math.PI / 2]) {
          blit(
            ctx,
            grain('#ffffff'),
            s.x,
            s.y,
            size * 1.9,
            size * 0.09,
            a,
            light,
          )
        }
      }
    })
  }

  // Légendaire : la carte tombe du ciel en météore, traînée de feu au-dessus
  // d'elle. Même chute que la carte : `from` pixels en accélérant.
  meteor(b: Box, from: number, duration: number) {
    const palette = ['#fde68a', '#fbbf24', '#f97316', '#ea580c', '#b91c1c']
    const items = make(340, () => {
      const back = Math.random()
      const x = rand(-1, 1)
      // Plus chaud au cœur et près de la carte, rouge en bordure
      const heat = back * 2.4 + Math.abs(x) * 2.2 + rand(-0.4, 0.4)
      return {
        back,
        x,
        z: rand(0.6, 1.4) * (1 - back * 0.4),
        phase: rand(0, TAU),
        front: Math.random() < 0.16,
        image: grain(palette[Math.round(Math.min(4, Math.max(0, heat)))]),
      }
    })
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, duration, (ctx, p, t) => {
        const y = b.y - from * (1 - p * p)
        const speed = 0.5 + p
        if (layer === 'back') {
          // L'air s'embrase devant elle
          const r = b.w * 3.4
          blit(ctx, grain('#f97316'), b.x, y + b.h * 0.3, r, r * 1.3, 0, 0.9)
        }
        for (const s of items) {
          if (s.front !== (layer === 'front')) {
            continue
          }
          const lick = Math.sin(t * 26 + s.phase) * 0.1
          const wide = b.w * 0.78 * (1 - s.back * 0.7)
          const x = b.x + (s.x + lick) * wide
          const nose = b.h * (0.68 - s.x * s.x * 0.3)
          const top = y + nose - s.back * b.h * 2.8 * speed
          const size = b.w * 0.5 * s.z
          const light = (1 - s.back * 0.8) * (s.front ? 0.28 : 0.5)
          blit(ctx, s.image, x, top, size, size * (1.5 + speed), 0, light)
        }
      })
    }
  }

  // L'impact : une colonne de lumière monte du sol, l'onde court à plat
  impact(b: Box, duration: number) {
    const floor = b.y + b.h * 0.52
    const tall = window.innerHeight * 2.6
    this.add('back', duration, (ctx, p) => {
      const light = Math.min(1, p * 25) * (1 - p) ** 1.8
      const w = b.w * (2 + 2.6 * easeOut(p))
      blit(ctx, grain('#f97316'), b.x, floor, w * 1.7, tall, 0, light * 0.8)
      blit(ctx, grain('#fde68a'), b.x, floor, w, tall, 0, light)
      for (const [lag, color] of [
        [0, '#fff3c4'],
        [0.07, '#fb923c'],
        [0.16, '#f59e0b'],
      ] as const) {
        const k = clamp01((p - lag) / (0.75 - lag))
        const r = b.w * (0.6 + 7 * easeOut(k))
        const fade = k > 0 ? (1 - k) ** 1.4 : 0
        blit(ctx, ring(color), b.x, floor, r, r * 0.26, 0, fade)
      }
    })
  }

  // Holographique, suite : un kaléidoscope de facettes s'épanouit derrière
  // la carte et tourne lentement
  kaleido(b: Box, reach: number, duration: number) {
    const folds = 10
    const items = Array.from({ length: 9 }, (_, i) => ({
      r: 0.18 + (i / 9) * 0.82,
      a: rand(0.02, 0.98) * (Math.PI / folds),
      size: rand(0.16, 0.3) * (0.6 + i / 9),
      spin: rand(-1.4, 1.4),
      phase: rand(0, TAU),
      image: solid('facet', SPECTRUM[(i * 5) % SPECTRUM.length]),
    }))
    this.add('back', duration, (ctx, p, t) => {
      const open = easeOut(Math.min(1, p * 2.2))
      const light = Math.min(1, p * 12) * (1 - p) ** 1.1
      for (const s of items) {
        const r = reach * s.r * open
        const size = reach * s.size * (0.4 + 0.6 * open)
        const glow = light * (0.24 + 0.16 * Math.sin(t * 2 + s.phase))
        const turn = s.a + Math.sin(t * 0.7 + s.phase) * 0.12
        for (let i = 0; i < folds * 2; i++) {
          // Un secteur sur deux est le reflet du précédent
          const mirror = i % 2 ? -1 : 1
          const a = ((i + (i % 2)) / folds) * Math.PI + mirror * turn + t * 0.16
          blit(
            ctx,
            s.image,
            b.x + Math.cos(a) * r,
            b.y + Math.sin(a) * r,
            size,
            size,
            a + mirror * s.spin * (1 + t * 0.4),
            glow,
          )
        }
      }
    })
  }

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

// Le cœur du trou noir : opaque, à bord fondu
const voidDisc = () =>
  image('void', 256, 256, (ctx) =>
    masked(ctx, '#000000', () =>
      radial(ctx, [
        [0, 1],
        [0.8, 1],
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

export type Shape = 'shard' | 'coin' | 'leaf' | 'foil' | 'facet' | 'smoke'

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
  // Aiguille de glace : un flanc clair, un flanc bleu, l'arête blanche
  shard: (ctx, color) => {
    polygon(ctx, [
      [64, 0],
      [104, 40],
      [92, 128],
      [36, 128],
      [22, 48],
    ])
    ctx.fillStyle = color
    ctx.globalAlpha = 0.85
    ctx.fill()
    ctx.globalAlpha = 1
    polygon(ctx, [
      [64, 0],
      [22, 48],
      [36, 128],
      [56, 128],
      [52, 46],
    ])
    shade(ctx, 0.6)
    polygon(ctx, [
      [64, 0],
      [104, 40],
      [92, 128],
      [78, 128],
      [80, 44],
    ])
    shade(ctx, -0.25)
    ctx.beginPath()
    ctx.moveTo(64, 0)
    ctx.lineTo(52, 46)
    ctx.lineTo(56, 128)
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgb(255 255 255 / 0.9)'
    ctx.stroke()
  },
  // Facette de verre : la couleur s'y perd d'un bord à l'autre
  facet: (ctx, color) => {
    const g = ctx.createLinearGradient(10, 110, 118, 20)
    g.addColorStop(0, color)
    g.addColorStop(1, faded(color))
    polygon(ctx, [
      [64, 6],
      [122, 112],
      [6, 104],
    ])
    ctx.fillStyle = g
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = 'rgb(255 255 255 / 0.55)'
    ctx.stroke()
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
