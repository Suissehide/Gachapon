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

  // Des éclats pleins jaillissent en tournant sur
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
        vy: Math.sin(a) * v - o.speed * 0.18 * rand(0.5, 1.2),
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

  // ── Explosions ───────────────────────────────────────────────────────────

  // Anneaux de lumière en orbite autour de la carte, devant puis derrière. Ils
  // se resserrent en s'emballant jusqu'à `open`, puis sont soufflés vers
  // l'extérieur. `planes` : inclinaison et roulis de chacun, en radians.
  orbit(
    b: Box,
    colors: Palette,
    o: {
      planes: readonly (readonly [number, number])[]
      count: number
      /** Rayon au repos, en largeurs de carte */
      radius: number
      open: number
      duration: number
      /** Rayon atteint après l'explosion, en multiple du repos */
      out: number
      size?: number
    },
  ) {
    const items = make(o.count, (i) => {
      const plane = i % o.planes.length
      return {
        plane,
        a: rand(0, TAU),
        // Un anneau net, bordé d'une poussière plus lâche
        r: 1 + rand(-1, 1) ** 3 * 0.16,
        lift: rand(-1, 1) ** 3 * 0.07,
        z: rand(0.45, 1.5),
        phase: rand(0, TAU),
        image: grain(pick(colors)),
      }
    })
    const motion = (t: number) => {
      const k = o.open > 0 ? clamp01(t / o.open) : 1
      const u = clamp01((t - o.open) / (o.duration - o.open))
      const tight = o.open > 0 ? 1.7 - 0.95 * easeOut(k) : 0.75
      return {
        u,
        radius: o.radius * b.w * (tight + (o.out - 0.75) * easeOut(u)),
        turn: k * 1.6 + k ** 3 * 4.2 + easeOut(u) * 3.4,
        light: Math.min(1, k * 4) * (1 - u) ** 1.2,
      }
    }
    const at = (s: (typeof items)[number], m: ReturnType<typeof motion>) => {
      const [lean, roll] = o.planes[s.plane]
      const a = s.a + m.turn * (s.plane % 2 ? -1 : 1)
      const r = m.radius * s.r * (1 + s.plane * 0.12)
      const depth = Math.sin(a)
      const near = 1 + depth * 0.16
      const x = Math.cos(a) * r * near
      const y = (depth * Math.sin(lean) * r + s.lift * r) * near
      return {
        x: b.x + x * Math.cos(roll) - y * Math.sin(roll),
        y: b.y + x * Math.sin(roll) + y * Math.cos(roll),
        depth,
      }
    }
    for (const layer of ['back', 'front'] as const) {
      const front = layer === 'front'
      this.add(layer, o.duration, (ctx, _, t) => {
        const m = motion(t)
        const before = motion(Math.max(0, t - 0.022))
        for (const [i, [lean, roll]] of o.planes.entries()) {
          const r = m.radius * (1 + i * 0.12) * 1.07
          const color = colors[i % colors.length]
          halfRing(
            ctx,
            color,
            b,
            r,
            lean,
            roll,
            front,
            m.light * (1 - m.u) ** 5,
          )
        }
        for (const s of items) {
          const here = at(s, m)
          if (here.depth > 0 !== front) {
            continue
          }
          const shine = 0.55 + 0.45 * twinkle(t, s.phase)
          const size = (o.size ?? 6) * s.z * (1 + here.depth * 0.3)
          streak(ctx, s.image, here, at(s, before), size, m.light * shine)
        }
      })
    }
  }

  // Front d'onde incliné : un cercle de lumière qui passe devant la carte,
  // puis derrière, en s'élargissant
  wave(
    b: Box,
    color: string,
    o: { lean: number; roll: number; radius: number; duration: number },
  ) {
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, o.duration, (ctx, p) => {
        const r = b.w * 0.4 + easeOut(p) * o.radius
        const light = (1 - p) ** 1.5
        halfRing(ctx, color, b, r, o.lean, o.roll, layer === 'front', light)
      })
    }
  }

  // Explosion : des traînées partent du contour de la carte, freinent d'un
  // coup, puis restent suspendues autour d'elle en scintillant.
  nova(
    b: Box,
    colors: Palette,
    o: {
      count: number
      speed: number
      duration: number
      size?: number
      gravity?: number
      /** Rotation prise en s'éloignant, en radians : une galaxie */
      swirl?: number
      /** Regroupe les traînées en autant de branches : une étoile */
      arms?: number
      /** Longueur des traînées, en secondes de vol */
      trail?: number
    },
  ) {
    const drag = 4.2
    const { arms, swirl = 0, gravity = 0, trail = 0.05 } = o
    const items = make(o.count, (i) => {
      const spread = rand(-1, 1) ** 3
      const a = arms
        ? ((i % arms) / arms) * TAU + (spread * 1.5) / arms
        : rand(0, TAU)
      const reach = 0.2 + 0.8 * Math.random() ** 1.3
      return {
        cos: Math.cos(a),
        sin: Math.sin(a),
        // Départ sur une ellipse au ras de la carte
        from: 0.9 + rand(-0.12, 0.12),
        v: o.speed * reach * (arms ? 1 - Math.abs(spread) * 0.5 : 1),
        z: rand(0.45, 1.6),
        phase: rand(0, TAU),
        sway: rand(3, 16),
        life: rand(0.5, 1),
        front: Math.random() < 0.35,
        image: grain(pick(colors)),
      }
    })
    const at = (s: (typeof items)[number], t: number) => {
      const gone = 1 - Math.exp(-drag * t)
      const travel = (s.v * gone) / drag
      const x = s.cos * (b.w * 0.5 * s.from + travel)
      const y = s.sin * (b.h * 0.5 * s.from + travel)
      const turn = swirl * gone
      const drift = Math.sin(t * 1.6 + s.phase) * s.sway * gone
      return {
        x: b.x + x * Math.cos(turn) - y * Math.sin(turn) + drift,
        y: b.y + x * Math.sin(turn) + y * Math.cos(turn) + gravity * t * t,
      }
    }
    for (const layer of ['back', 'front'] as const) {
      const own = items.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, p, t) => {
        for (const s of own) {
          const k = p / s.life
          if (k >= 1) {
            continue
          }
          const here = at(s, t)
          const past = at(s, Math.max(0, t - trail))
          const shine = twinkle(t, s.phase)
          const calm = Math.min(1, t * 1.8)
          const size = (o.size ?? 6) * s.z * (1 - k * 0.45)
          const light = (1 - k * k) * (1 - calm * 0.6 * (1 - shine))
          streak(ctx, s.image, here, past, size, light)
          if (calm === 1 && shine > 0.88) {
            sparkle(ctx, here.x, here.y, size * 7 * (shine - 0.65), light)
          }
        }
      })
    }
  }

  // ── Signatures ───────────────────────────────────────────────────────────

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

// Anneau fin, sans voile à l'intérieur
const band = (color: string) =>
  image(`band${color}`, 512, 512, (ctx) =>
    masked(ctx, color, () =>
      radial(ctx, [
        [0, 0],
        [0.84, 0],
        [0.91, 0.16],
        [0.935, 0.9],
        [0.95, 0.9],
        [0.97, 0.16],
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

export type Shape = 'foil' | 'facet'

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

// Moitié avant ou arrière d'un anneau incliné autour de la carte
function halfRing(
  ctx: CanvasRenderingContext2D,
  color: string,
  b: Box,
  r: number,
  lean: number,
  roll: number,
  front: boolean,
  alpha: number,
) {
  if (alpha <= 0.004) {
    return
  }
  ctx.save()
  ctx.translate(b.x, b.y)
  ctx.rotate(roll)
  ctx.scale(1, Math.max(0.05, Math.abs(Math.sin(lean))))
  ctx.beginPath()
  ctx.rect(-r, front === lean > 0 ? 0 : -r, r * 2, r)
  ctx.clip()
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(band(color), -r, -r, r * 2, r * 2)
  ctx.restore()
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
