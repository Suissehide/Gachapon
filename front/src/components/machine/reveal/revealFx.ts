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
// Les canvas débordent de l'écran : une secousse n'en montre pas le bord
export const BLEED = 40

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
        ctx.canvas.width = (window.innerWidth + BLEED * 2) * dpr
        ctx.canvas.height = (window.innerHeight + BLEED * 2) * dpr
        ctx.setTransform(dpr, 0, 0, dpr, BLEED * dpr, BLEED * dpr)
      }
    }
  }

  private render = () => {
    if (this.active.size === 0 && !this.dirty) {
      return
    }
    this.dirty = this.active.size > 0
    for (const ctx of Object.values(this.layers)) {
      ctx?.clearRect(
        -BLEED,
        -BLEED,
        window.innerWidth + BLEED * 2,
        window.innerHeight + BLEED * 2,
      )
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

  // ── La carte se charge ───────────────────────────────────────────────────

  // L'énergie monte dans la carte : son contour s'embrase et la lumière fuit
  // par les bords, de plus en plus loin, jusqu'à la détonation
  charge(b: Box, colors: Palette, duration: number, power: number) {
    const leaks = make(26 * power + 8, (i) => ({
      at: Math.random(),
      wide: rand(0.05, 0.16),
      long: rand(0.4, 1),
      pace: rand(9, 24),
      phase: rand(0, TAU),
      image: beam(colors[i % colors.length]),
    }))
    this.add('back', duration, (ctx, p, t) => {
      const heat = p ** 1.6
      const glow = b.h * (1.3 + 0.9 * heat * power)
      blit(ctx, puff(colors[0]), b.x, b.y, glow, glow, 0, 0.25 + heat * 0.75)
      for (const s of leaks) {
        const root = edgePoint(b, s.at)
        const a = Math.atan2(root.y - b.y, root.x - b.x)
        const beat = 0.5 + 0.5 * Math.sin(t * s.pace + s.phase)
        const len = b.h * s.long * (0.3 + 1.1 * heat * power)
        const x = root.x + Math.cos(a) * len * 0.4
        const y = root.y + Math.sin(a) * len * 0.4
        blit(ctx, s.image, x, y, len, b.h * s.wide, a, heat * beat)
      }
    })
    this.add('front', duration, (ctx, p) => {
      cardPath(ctx, b)
      ctx.strokeStyle = colors[1]
      for (const [width, light] of [
        [0.08, 0.14],
        [0.035, 0.3],
        [0.012, 0.9],
      ]) {
        ctx.lineWidth = b.w * width
        ctx.globalAlpha = light * p ** 1.4
        ctx.stroke()
      }
    })
  }

  // Un soleil s'allume au centre de la carte : sa spirale se trace, ses rayons
  // prennent l'un après l'autre, de plus en plus vite, et une lumière liquide
  // gagne le cadre. Puis tout est ravalé par le centre. Le soleil est fait de
  // lumière seule : il se pose sur n'importe quel dos de carte.
  sunrise(b: Box, colors: Palette, duration: number) {
    const swirls = Array.from({ length: 6 }, (_, i) => ({
      a: (i / 6) * TAU,
      pace: rand(1.6, 3),
      image: puff(colors[i % colors.length]),
    }))
    const state = (p: number) => {
      const gone = clamp01((p - 0.86) / 0.14) ** 2
      return {
        size: 1 - gone,
        turn: 0.7 * p ** 2.4 + gone * 1.6,
        // Rayons devenus lumière, au-delà des bords
        long: clamp01((p - 0.5) / 0.36) ** 1.5 * (1 - gone),
      }
    }
    // Chaque rayon s'allume plus tôt après le précédent
    const lit = (i: number, p: number) =>
      clamp01((p - 0.2 - 0.36 * (i / 7) ** 0.6) / 0.12)

    this.add('back', duration, (ctx, p) => {
      const { turn, long } = state(p)
      for (let i = 0; i < SUN_RAYS; i++) {
        const a = (i / SUN_RAYS) * TAU - Math.PI / 2 + turn
        const len = b.h * 1.9 * long
        const x = b.x + Math.cos(a) * len * 0.5
        const y = b.y + Math.sin(a) * len * 0.5
        blit(ctx, beam(colors[i % 2]), x, y, len, b.w * 0.42, a, long)
      }
    })
    this.add('front', duration, (ctx, p, t) => {
      const { size, turn } = state(p)
      cardPath(ctx, b)
      ctx.clip()
      const flood = clamp01((p - 0.14) / 0.6) * size
      const pool = b.h * 1.5 * flood
      for (const s of swirls) {
        const a = s.a + t * s.pace
        const x = b.x + Math.cos(a) * pool * 0.2
        const y = b.y + Math.sin(a) * pool * 0.26
        blit(ctx, s.image, x, y, pool, pool, 0, 0.7 * flood)
      }
      const r = b.w * 0.29 * size * (1 + 0.5 * p ** 3)
      // L'emblème imprimé dessous disparaît dans la lumière
      const bed = r * 2.9 * flood
      blit(ctx, puff('#fcd34d'), b.x, b.y, bed, bed, 0, flood)
      for (let i = 0; i < SUN_RAYS; i++) {
        const k = easeOut(lit(i, p))
        if (k > 0) {
          const a = (i / SUN_RAYS) * TAU - Math.PI / 2 + turn
          const len = r * 1.3 * k
          const x = b.x + Math.cos(a) * (r * 0.2 + len * 0.42)
          const y = b.y + Math.sin(a) * (r * 0.2 + len * 0.42)
          // Il jaillit plus blanc qu'il ne reste
          const light = 0.8 + 0.2 * (1 - lit(i, p))
          blit(ctx, sunRay(), x, y, len, r * 0.62, a, light)
        }
      }
      spiral(ctx, b, r * 0.27, clamp01(p / 0.26), turn)
      const core = r * (0.8 + 1.5 * p ** 2) + b.w * 0.5 * (1 - size)
      blit(
        ctx,
        grain(colors[1]),
        b.x,
        b.y,
        core,
        core,
        0,
        p * 0.9 * (size > 0 ? 1 : 0),
      )
    })
  }

  // ── La carte explose ─────────────────────────────────────────────────────

  // Détonation au centre de la carte : un éclair blanc, une boule de gaz qui
  // gonfle et se déchire, une gerbe d'étincelles, et des éclats flous qui
  // passent au ras de l'œil. `power` règle l'ensemble, de 0,3 à 1.
  blast(b: Box, colors: Palette, power: number, duration: number) {
    const reach = b.h * (0.75 + 1.6 * power)
    const gas = make(16 + 74 * power, (i) => {
      const a = rand(0, TAU)
      return {
        cos: Math.cos(a),
        sin: Math.sin(a),
        r: reach * rand(0.1, 0.85),
        size: reach * rand(0.32, 0.75),
        angle: rand(0, TAU),
        turn: rand(-1.2, 1.2),
        life: rand(0.35, 0.85),
        light: rand(0.2, 0.5),
        image: cloud(colors[i % colors.length], i % 3),
      }
    })
    this.add('back', duration, (ctx, p, t) => {
      const out = 1 - Math.exp(-6.5 * t)
      const core = reach * (0.9 + 1.5 * out)
      blit(ctx, puff(colors[0]), b.x, b.y, core, core, 0, (1 - p) ** 5)
      for (const s of gas) {
        const k = p / s.life
        if (k >= 1) {
          continue
        }
        const x = b.x + s.cos * s.r * out
        const y = b.y + s.sin * s.r * out - reach * 0.12 * p
        const size = s.size * (0.3 + 1.1 * out)
        const light = s.light * (1 - k) ** 1.5
        blit(ctx, s.image, x, y, size, size, s.angle + s.turn * out, light)
      }
    })
    // L'éclair : deux images presque blanches, puis plus rien
    this.add('front', 0.24, (ctx, p) => {
      const size = b.h * (1.2 + 2.6 * power) * (0.6 + 0.4 * easeOut(p))
      const light = (1 - p) ** 2 * (0.5 + 0.5 * power)
      blit(ctx, puff('#ffffff'), b.x, b.y, size, size, 0, light)
      const wide = size * 2.6
      blit(ctx, grain(colors[1]), b.x, b.y, wide, b.h * 0.13, 0, light)
    })
    this.spray(b, colors, {
      count: 70 + 430 * power,
      speed: b.h * (3.6 + 8 * power),
      size: 5 + 3 * power,
      duration: duration * 1.15,
    })
    // Vers l'œil : ils grossissent en s'éloignant du centre
    const near = make(5 + 20 * power, () => ({
      a: rand(0, TAU),
      v: b.h * rand(1.1, 2.6),
      size: b.w * rand(0.06, 0.2),
      image: puff(pick(colors)),
    }))
    this.add('front', 0.75, (ctx, p) => {
      for (const s of near) {
        const d = s.v * p * (0.4 + p)
        const size = s.size * (0.3 + 2.4 * p * p)
        const light = Math.sin(Math.PI * p) * 0.5
        const x = b.x + Math.cos(s.a) * d
        blit(ctx, s.image, x, b.y + Math.sin(s.a) * d, size, size, 0, light)
      }
    })
  }

  // Étincelles parties du centre : très vite, puis freinées net ; elles
  // restent suspendues, scintillent et retombent
  spray(
    b: Box,
    colors: Palette,
    o: { count: number; speed: number; size: number; duration: number },
  ) {
    const drag = 4.6
    const items = make(o.count, () => {
      const a = rand(0, TAU)
      const v = o.speed * (0.12 + 0.88 * Math.random() ** 1.6)
      return {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        z: rand(0.4, 1.5),
        fall: b.h * rand(0.02, 0.16),
        phase: rand(0, TAU),
        life: rand(0.4, 1),
        front: Math.random() < 0.3,
        image: grain(pick(colors)),
      }
    })
    const at = (s: (typeof items)[number], t: number) => {
      const travel = (1 - Math.exp(-drag * t)) / drag
      return {
        x: b.x + s.vx * travel,
        y: b.y + s.vy * travel + s.fall * t * t,
      }
    }
    for (const layer of ['back', 'front'] as const) {
      const own = items.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, p, t) => {
        const calm = clamp01(t * 1.6)
        for (const s of own) {
          const k = p / s.life
          if (k >= 1) {
            continue
          }
          const here = at(s, t)
          const past = at(s, Math.max(0, t - 0.055))
          const shine = 1 - calm * 0.65 * (1 - twinkle(t, s.phase))
          const light = (1 - k * k) * shine
          streak(ctx, s.image, here, past, o.size * s.z * (1 - k * 0.4), light)
        }
      })
    }
  }

  // Onde de choc : un front net, né au centre, qui balaie l'écran
  shock(b: Box, color: string, radius: number, duration: number, power = 1) {
    this.add('back', duration, (ctx, p) => {
      const r = b.w * 0.15 + easeOut(p) * radius
      const light = (1 - p) ** 1.4 * power
      blit(ctx, front(color), b.x, b.y, r * 2, r * 2, 0, light)
    })
  }

  // Anneau de matière projeté à plat autour de la carte, qui passe devant puis
  // derrière elle : une onde vue de côté, comme celle d'une supernova
  belt(
    b: Box,
    color: string,
    o: { radius: number; duration: number; lean: number; roll: number },
  ) {
    for (const layer of ['back', 'front'] as const) {
      this.add(layer, o.duration, (ctx, p) => {
        const r = b.w * 0.2 + easeOut(p) * o.radius
        ctx.translate(b.x, b.y)
        ctx.rotate(o.roll)
        ctx.beginPath()
        ctx.rect(-r, layer === 'front' ? 0 : -r, r * 2, r)
        ctx.clip()
        ctx.scale(1, o.lean)
        ctx.globalAlpha = (1 - p) ** 1.3
        ctx.drawImage(front(color), -r, -r, r * 2, r * 2)
        ctx.drawImage(front('#ffffff'), -r, -r, r * 2, r * 2)
      })
    }
  }

  // ── Signatures des raretés ───────────────────────────────────────────────

  // Confettis soufflés par l'explosion : du papier, pas de la lumière. Ils
  // partent d'un coup, freinent, puis redescendent en tournoyant.
  popper(
    b: Box,
    from: Point,
    colors: Palette,
    o: {
      count: number
      streamers: number
      aim: number
      cone: number
      power: number
      duration: number
    },
  ) {
    const drag = 3
    const throwOne = () => {
      const a = o.aim + rand(-o.cone, o.cone) * rand(0.3, 1)
      const v = b.h * o.power * rand(0.35, 1.1)
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v }
    }
    const papers = make(o.count, () => {
      const color = pick(colors)
      return {
        ...throwOne(),
        size: b.w * rand(0.03, 0.065),
        fall: b.h * rand(0.3, 0.62),
        sway: b.w * rand(0.03, 0.13),
        phase: rand(0, TAU),
        flip: rand(5, 13),
        angle: rand(0, TAU),
        spin: rand(-3, 3),
        life: rand(0.7, 1),
        front: Math.random() < 0.16,
        recto: solid('paper', color),
        verso: solid('paperBack', color),
      }
    })
    const curls = make(o.streamers, () => ({
      ...throwOne(),
      color: pick(colors),
      fall: b.h * rand(0.25, 0.4),
      phase: rand(0, TAU),
      length: rand(0.22, 0.4),
    }))
    const place = (s: { vx: number; vy: number; fall: number }, t: number) => {
      const travel = (1 - Math.exp(-drag * t)) / drag
      return {
        x: from.x + s.vx * travel,
        y: from.y + s.vy * travel + s.fall * (t - travel),
      }
    }
    for (const layer of ['back', 'front'] as const) {
      const own = papers.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, p, t) => {
        ctx.globalCompositeOperation = 'source-over'
        for (const s of own) {
          const k = p / s.life
          if (k >= 1) {
            continue
          }
          const here = place(s, t)
          const calm = Math.min(1, t * 1.4)
          const x = here.x + Math.sin(t * 2.6 + s.phase) * s.sway * calm
          const face = Math.cos(s.phase + s.flip * t)
          blit(
            ctx,
            face > 0 ? s.recto : s.verso,
            x,
            here.y,
            s.size,
            s.size * 1.6 * Math.max(0.1, Math.abs(face)),
            s.angle + s.spin * t,
            Math.min(1, (1 - k) * 4),
          )
        }
      })
    }
    this.add('back', o.duration, (ctx, p, t) => {
      ctx.globalCompositeOperation = 'source-over'
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = b.w * 0.018
      ctx.globalAlpha = Math.min(1, (1 - p) * 3)
      for (const s of curls) {
        ctx.strokeStyle = s.color
        ctx.beginPath()
        for (let i = 0; i <= 40; i++) {
          const past = t - (i / 40) * s.length * (1 + t)
          if (past < 0) {
            break
          }
          const at = place(s, past)
          const curl = i * 0.62 + s.phase + t * 5
          const wide = b.w * 0.045 * Math.min(1, i / 8) * Math.min(1, t * 3)
          ctx.lineTo(
            at.x + Math.cos(curl) * wide,
            at.y + Math.sin(curl) * wide * 0.7,
          )
        }
        ctx.stroke()
      }
    })
  }

  // Décharge : des éclairs jaillissent de la carte dans toutes les directions,
  // et un anneau de plasma s'élargit avec eux
  discharge(
    b: Box,
    color: string,
    o: { count: number; reach: number; width: number; duration: number },
  ) {
    const turn = rand(0, TAU)
    const arcs = make(o.count, (i) => {
      const a = turn + (i / (o.count * density())) * TAU + rand(-0.2, 0.2)
      const far = o.reach * rand(0.6, 1)
      const tip = { x: b.x + Math.cos(a) * far, y: b.y + Math.sin(a) * far }
      return {
        strands: [forge(b, tip), forge(b, tip)],
        late: rand(0, 0.12),
        phase: rand(0, TAU),
      }
    })
    const waves = [0, 1, 2].map(() =>
      Array.from({ length: 90 }, () => rand(-1, 1)),
    )
    this.add('back', o.duration, (ctx, p, t) => {
      for (const s of arcs) {
        const k = clamp01((p - s.late) / (1 - s.late))
        if (k === 0) {
          continue
        }
        const grown = Math.min(1, k * 9)
        const light =
          (1 - k) ** 1.5 * (0.75 + 0.25 * Math.sin(t * 60 + s.phase))
        for (const strand of s.strands[k > 0.3 ? 1 : 0]) {
          const width = o.width * strand.width
          trace(ctx, strand.points, color, grown, width, light)
        }
      }
      // L'anneau : un cercle qui tremble
      const r = b.w * 0.3 + easeOut(p) * o.reach * 0.62
      const noise = waves[Math.floor(t * 22) % waves.length]
      const ring = noise.map((n, i) => {
        const a = (i / noise.length) * TAU
        const d = r * (1 + n * 0.035)
        return { x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d }
      })
      ring.push(ring[0])
      trace(ctx, ring, color, 1, o.width * 0.8, (1 - p) ** 1.2)
    })
  }

  // La carte reste chargée : des arcs courent sur son contour
  crackle(b: Box, color: string, duration: number) {
    const still = { ...b }
    const arcs = make(26, (i) => {
      const at = Math.random()
      const out = { ...b, w: b.w * 1.05, h: b.h * 1.04 }
      const from = edgePoint(out, at)
      const to = edgePoint(out, at + rand(0.05, 0.13))
      return {
        points: jag(from, to, 0.24, 5),
        start: (i / 26) * 0.86,
        life: rand(0.07, 0.13),
      }
    })
    this.add('front', duration, (ctx, p) => {
      follow(ctx, still, b)
      cardPath(ctx, still)
      ctx.strokeStyle = color
      for (const [width, light] of [
        [b.w * 0.07, 0.14],
        [b.w * 0.03, 0.3],
        [b.w * 0.008, 0.9],
      ]) {
        ctx.lineWidth = width
        ctx.globalAlpha = light * (1 - p) ** 2
        ctx.stroke()
      }
      for (const s of arcs) {
        const k = (p - s.start) / s.life
        if (k > 0 && k < 1) {
          trace(ctx, s.points, color, 1, b.w * 0.008, 1 - k * k)
        }
      }
    })
  }

  // Sceau : il se trace sur le dos de la carte pendant la charge. À `open`,
  // il est soufflé hors d'elle, prend tout l'écran en tournoyant, et ses runes
  // sont projetées par cercles successifs.
  sigil(
    b: Box,
    colors: Palette,
    o: { open: number; duration: number; radius: number },
  ) {
    const dial = sigilDial(colors[0])
    const star = sigilStar(colors[1])
    const count = 16
    const runes = Array.from({ length: count * 3 }, (_, i) => ({
      a: ((i % count) / count) * TAU + Math.floor(i / count) * 0.2,
      row: Math.floor(i / count),
      spin: rand(-2, 2),
      image: rune(i * 7, colors[i % 2]),
      halo: puff(colors[0]),
    }))
    this.add('front', o.open, (ctx, p, t) => {
      const size = b.w * 0.92
      const drawn = easeOut(clamp01(p * 1.4)) * TAU
      ctx.beginPath()
      ctx.moveTo(b.x, b.y)
      ctx.arc(b.x, b.y, size, -Math.PI / 2, drawn - Math.PI / 2)
      ctx.clip()
      const spin = t * 0.8 + p ** 4 * 5
      blit(ctx, dial, b.x, b.y, size, size, spin, 0.4 + 0.6 * p)
      blit(ctx, star, b.x, b.y, size, size, -spin, 0.4 + 0.6 * p)
      const heart = b.w * (0.2 + p ** 3)
      blit(ctx, grain(colors[1]), b.x, b.y, heart, heart, 0, p)
    })
    const after = o.duration - o.open
    this.add('back', o.duration, (ctx, _, time) => {
      const t = time - o.open
      if (t < 0) {
        return
      }
      const u = clamp01(t / after)
      const out = 1 - Math.exp(-7 * t)
      // Un léger dépassement, puis il se pose
      const swell = out * (1 + 0.16 * Math.exp(-3 * t) * Math.sin(t * 9))
      const size = o.radius * 2 * swell
      const spin = 5 * (1 - out) + t * 0.25
      const light = (1 - u) ** 1.4
      const hot = Math.exp(-5 * t)
      for (const power of [light, hot]) {
        blit(ctx, dial, b.x, b.y, size, size, -spin, power)
        blit(ctx, star, b.x, b.y, size, size, spin * 1.4, power)
      }
      for (const s of runes) {
        const age = t - s.row * 0.11
        if (age <= 0) {
          continue
        }
        const go = 1 - Math.exp((-4.2 + s.row) * age)
        const d = o.radius * go * (0.78 + s.row * 0.55)
        const a = s.a - spin + go * 0.5
        const x = b.x + Math.cos(a) * d
        const y = b.y + Math.sin(a) * d
        const side = o.radius * (0.13 + 0.09 * s.row) * (0.4 + 0.6 * go)
        const shine = Math.min(1, age * 12) * (1 - u) ** (1.2 + s.row)
        const turn = a + Math.PI / 2 + s.row * s.spin * go
        blit(ctx, s.halo, x, y, side * 2.4, side * 2.4, 0, shine * 0.4)
        blit(ctx, s.image, x, y, side, side, turn, shine)
      }
    })
  }

  // Des runes montent lentement autour de la carte, à des profondeurs diverses
  drift(b: Box, colors: Palette, count: number, duration: number) {
    const items = make(count, (i) => ({
      x: b.x + (i % 2 ? 1 : -1) * rand(0.45, 1.5) * b.w,
      y: b.y + rand(-0.1, 0.75) * b.h,
      up: rand(0.35, 0.95) * b.h,
      delay: rand(0, 0.4),
      size: b.w * rand(0.05, 0.17),
      sway: rand(-0.4, 0.4),
      phase: rand(0, TAU),
      image: rune(i * 5, pick(colors)),
    }))
    this.add('front', duration, (ctx, p, t) => {
      for (const s of items) {
        const k = (p - s.delay) / (1 - s.delay)
        if (k > 0) {
          const y = s.y - s.up * easeOut(k)
          const turn = s.sway * Math.sin(t * 1.4 + s.phase)
          const light = Math.sin(Math.PI * k) * 0.85
          blit(ctx, s.image, s.x, y, s.size, s.size, turn, light)
        }
      }
    })
  }

  // Halo : des lames de lumière jaillissent du centre de la carte et respirent
  halo(b: Box, radius: number, duration: number) {
    const count = 56
    const blades = Array.from({ length: count }, (_, i) => ({
      a: (i / count) * TAU - Math.PI / 2,
      late: 1 - Math.abs((i / count) * 2 - 1),
      long: [2.5, 1.15, 1.6, 1.15][i % 4] * rand(0.85, 1.15),
      wide: [0.3, 0.13, 0.2, 0.13][i % 4],
      phase: rand(0, TAU),
      image: blade(BLADES[i % 2]),
    }))
    this.add('back', duration, (ctx, p, t) => {
      const fade = (1 - p) ** 1.3
      const rise = easeOut(clamp01(t * 3))
      const rim = radius * rise
      const glow = radius * 5
      blit(ctx, puff('#f59e0b'), b.x, b.y, glow, glow, 0, fade * 0.55)
      for (const s of blades) {
        const k = easeOut(clamp01((t - s.late * 0.12) * 3.6))
        const breath = 1 + 0.13 * Math.sin(t * 2.6 + s.phase)
        const len = radius * s.long * k * breath
        const d = rim * 0.3 + len / 2
        const a = s.a + t * 0.09
        blit(
          ctx,
          s.image,
          b.x + Math.cos(a) * d,
          b.y + Math.sin(a) * d,
          len,
          radius * s.wide * (0.6 + 0.4 * breath),
          a,
          fade * k * (0.32 + 0.18 * breath),
        )
      }
      const heart = rim * 3.1
      blit(ctx, puff('#fde68a'), b.x, b.y, heart, heart, 0, fade * 0.75)
    })
  }

  // L'écran s'embrase depuis la carte, en se fondant vers les bords
  flash(b: Box, color: string, duration: number, power: number) {
    this.add('back', duration, (ctx, p) => {
      const size = Math.hypot(window.innerWidth, window.innerHeight) * 1.5
      const light = (1 - p) ** 2.4 * power
      blit(ctx, puff(color), b.x, b.y, size, size, 0, light)
    })
  }

  // ── Signatures ───────────────────────────────────────────────────────────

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

// Front d'une onde de choc : une arête vive, et un voile qui la suit
const front = (color: string) =>
  image(`front${color}`, 512, 512, (ctx) => {
    masked(ctx, color, () =>
      radial(ctx, [
        [0, 0],
        [0.66, 0],
        [0.84, 0.1],
        [0.92, 0.4],
        [0.955, 1],
        [0.975, 0.5],
        [1, 0],
      ]),
    )
    ctx.globalCompositeOperation = 'lighter'
    radial(ctx, [
      [0, 0],
      [0.93, 0],
      [0.955, 0.9],
      [0.97, 0],
      [1, 0],
    ])
  })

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

// Lueur sans cœur : poussière, nuée, halo
const puff = (color: string) =>
  image(`puff${color}`, 128, 128, (ctx) =>
    masked(ctx, color, () =>
      radial(ctx, [
        [0, 0.8],
        [0.25, 0.55],
        [0.5, 0.24],
        [0.75, 0.06],
        [1, 0],
      ]),
    ),
  )

// Trait gravé : lueur de la couleur, cœur presque blanc
function engrave(ctx: CanvasRenderingContext2D, color: string, width: number) {
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = width * 5
  ctx.strokeStyle = color
  ctx.lineWidth = width * 1.7
  ctx.stroke()
  ctx.shadowBlur = 0
  ctx.strokeStyle = 'rgb(255 255 255 / 0.85)'
  ctx.lineWidth = width * 0.6
  ctx.stroke()
}

// Alphabet inventé : chaque rune est une suite de traits sur une grille 2 × 4
const RUNES = [
  '00-04 00-22 22-04',
  '10-14 10-21 10-01 14-23',
  '00-04 20-24 01-23',
  '10-14 02-22 14-03 14-23',
  '00-20 10-14 03-14 23-14',
  '00-12 20-12 12-14 04-24',
  '10-22 22-14 14-02 02-10 12-12',
  '00-04 00-21 02-23',
  '20-02 02-24 10-10 14-14',
  '10-14 01-12 21-12 03-23',
  '00-24 00-01 24-23 20-11',
  '00-04 04-24 24-22 12-22',
].map((glyph) =>
  glyph.split(' ').map((s) => [...s.replace('-', '')].map(Number)),
)

const rune = (i: number, color: string) => {
  const n = i % RUNES.length
  return image(`rune${n}${color}`, 128, 128, (ctx) => {
    ctx.beginPath()
    for (const [x1, y1, x2, y2] of RUNES[n]) {
      ctx.moveTo(40 + x1 * 24, 20 + y1 * 22)
      ctx.lineTo(40 + x2 * 24, 20 + y2 * 22)
    }
    engrave(ctx, color, 5)
  })
}

function circle(ctx: CanvasRenderingContext2D, r: number, x = 512, y = 512) {
  ctx.moveTo(x + r, y)
  ctx.arc(x, y, r, 0, TAU)
}

// Cadran : deux cercles qui bordent les runes, et des graduations
const sigilDial = (color: string) =>
  image(`dial${color}`, 1024, 1024, (ctx) => {
    ctx.beginPath()
    circle(ctx, 490)
    circle(ctx, 456)
    circle(ctx, 326)
    engrave(ctx, color, 3.2)
    ctx.beginPath()
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * TAU
      const from = i % 6 ? 468 : 458
      ctx.moveTo(512 + Math.cos(a) * from, 512 + Math.sin(a) * from)
      ctx.lineTo(512 + Math.cos(a) * 482, 512 + Math.sin(a) * 482)
    }
    engrave(ctx, color, 2)
  })

// Étoile à sept branches, un petit cercle à chaque pointe
const sigilStar = (color: string) =>
  image(`star${color}`, 1024, 1024, (ctx) => {
    const tip = (i: number) => {
      const a = (i / 7) * TAU - Math.PI / 2
      return [512 + Math.cos(a) * 318, 512 + Math.sin(a) * 318] as const
    }
    ctx.beginPath()
    for (const step of [2, 3]) {
      ctx.moveTo(...tip(0))
      for (let i = 1; i <= 7; i++) {
        ctx.lineTo(...tip(i * step))
      }
    }
    circle(ctx, 150)
    engrave(ctx, color, 2.6)
    ctx.beginPath()
    for (let i = 0; i < 7; i++) {
      circle(ctx, 20, ...tip(i))
    }
    engrave(ctx, color, 3.4)
  })

const BLADES = ['#fbbf24', '#f97316'] as const

/** Peint d'avance, une par une, les images des révélations : trop lourdes pour
 *  l'être au moment de l'explosion. */
export function warmImages(palettes: readonly Palette[]) {
  const jobs = [
    () => sunRay(),
    ...BLADES.map((color) => () => blade(color)),
    ...palettes.flatMap((palette) =>
      palette.flatMap((color) => [
        () => [0, 1, 2].map((seed) => cloud(color, seed)),
        () => [grain(color), puff(color), beam(color)],
        () => front(color),
      ]),
    ),
  ]
  jobs.forEach((job, i) => {
    setTimeout(job, i * 25)
  })
}

// Lame de lumière : elle naît dans la lueur et s'effile en pointe diffuse
const blade = (color: string) =>
  image(`blade${color}`, 256, 64, (ctx) => {
    masked(ctx, color, () => {
      const g = ctx.createLinearGradient(0, 0, 256, 0)
      g.addColorStop(0, 'rgb(255 255 255 / 0)')
      g.addColorStop(0.25, 'rgb(255 255 255 / 0.8)')
      g.addColorStop(0.5, 'rgb(255 255 255 / 0.42)')
      g.addColorStop(1, 'rgb(255 255 255 / 0)')
      ctx.fillStyle = g
      ctx.filter = 'blur(4px)'
      ctx.beginPath()
      ctx.moveTo(0, 10)
      ctx.quadraticCurveTo(120, 22, 250, 32)
      ctx.quadraticCurveTo(120, 42, 0, 54)
      ctx.fill()
      ctx.filter = 'none'
    })
    ctx.globalCompositeOperation = 'lighter'
    const core = ctx.createLinearGradient(0, 0, 200, 0)
    core.addColorStop(0, 'rgb(255 250 230 / 0)')
    core.addColorStop(0.3, 'rgb(255 250 230 / 0.6)')
    core.addColorStop(1, 'rgb(255 250 230 / 0)')
    polygon(ctx, [
      [0, 24],
      [200, 32],
      [0, 40],
    ])
    ctx.fillStyle = core
    ctx.fill()
  })

const SUN_RAYS = 8

// Rayon plein du soleil, effilé vers la droite, dans son halo
const sunRay = () =>
  image('sunRay', 256, 128, (ctx) => {
    ctx.shadowColor = '#fbbf24'
    ctx.fillStyle = '#fff7dc'
    for (const blur of [26, 10]) {
      ctx.shadowBlur = blur
      ctx.beginPath()
      ctx.moveTo(34, 38)
      ctx.quadraticCurveTo(92, 56, 226, 64)
      ctx.quadraticCurveTo(92, 72, 34, 90)
      ctx.quadraticCurveTo(46, 64, 34, 38)
      ctx.fill()
    }
  })

// La spirale du soleil, tracée depuis son centre jusqu'à `grown`
function spiral(
  ctx: CanvasRenderingContext2D,
  at: Point,
  radius: number,
  grown: number,
  turn: number,
) {
  ctx.beginPath()
  for (let i = 0; i <= 60 * grown; i++) {
    const k = i / 60
    const a = k * TAU * 2.2 + turn
    ctx.lineTo(at.x + Math.cos(a) * radius * k, at.y + Math.sin(a) * radius * k)
  }
  ctx.lineCap = 'round'
  for (const [width, color, light] of [
    [0.5, '#f59e0b', 0.35],
    [0.2, '#fffbeb', 1],
  ] as const) {
    ctx.lineWidth = radius * width
    ctx.strokeStyle = color
    ctx.globalAlpha = light
    ctx.stroke()
  }
}

// Volute de fumée : un amas de bouffées creusé d'ombres, peint une fois puis
// teinté
const volute = (seed: number) =>
  image(`volute${seed}`, 256, 256, (ctx) => {
    const dab = (x: number, y: number, size: number, alpha: number) => {
      ctx.globalAlpha = alpha
      ctx.drawImage(puff('#ffffff'), x - size / 2, y - size / 2, size, size)
    }
    for (let i = 0; i < 34; i++) {
      const a = rand(0, TAU)
      const d = rand(0, 74)
      const x = 128 + Math.cos(a) * d
      dab(x, 128 + Math.sin(a) * d, rand(40, 104), rand(0.12, 0.4))
    }
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 12; i++) {
      dab(rand(50, 200), rand(50, 200), rand(24, 70), rand(0.2, 0.55))
    }
  })

const cloud = (color: string, seed: number) =>
  image(`cloud${seed}${color}`, 256, 256, (ctx) =>
    masked(ctx, color, () => ctx.drawImage(volute(seed), 0, 0)),
  )

// ── Éclats pleins ──────────────────────────────────────────────────────────

export type Shape = 'foil' | 'facet' | 'paper' | 'paperBack'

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
  // Confetti, et son envers dans l'ombre
  paper: (ctx, color) => {
    ctx.fillStyle = color
    ctx.fillRect(0, 0, 128, 128)
  },
  paperBack: (ctx, color) => {
    ctx.beginPath()
    ctx.rect(0, 0, 128, 128)
    ctx.fillStyle = color
    ctx.fill()
    shade(ctx, -0.38)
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
  ctx.setTransform(c, s, -s, c, (x + BLEED) * dpr, (y + BLEED) * dpr)
  ctx.drawImage(img, -w / 2, -h / 2, w, h)
  ctx.setTransform(dpr, 0, 0, dpr, BLEED * dpr, BLEED * dpr)
}

type Point = { x: number; y: number }

// Ligne brisée : chaque segment se coupe en deux et son milieu s'écarte
function jag(from: Point, to: Point, rough: number, depth: number): Point[] {
  let points = [from, to]
  let off = Math.hypot(to.x - from.x, to.y - from.y) * rough
  for (let n = 0; n < depth; n++) {
    points = points.flatMap((a, i) => {
      const z = points[i + 1]
      if (!z) {
        return [a]
      }
      const len = Math.hypot(z.x - a.x, z.y - a.y) || 1
      const by = rand(-off, off)
      return [
        a,
        {
          x: (a.x + z.x) / 2 - ((z.y - a.y) / len) * by,
          y: (a.y + z.y) / 2 + ((z.x - a.x) / len) * by,
        },
      ]
    })
    off *= 0.5
  }
  return points
}

// Un éclair : un tronc, et des branches qui s'amincissent en s'écartant
function forge(from: Point, to: Point) {
  const trunk = jag(from, to, 0.11, 7)
  const strands = [{ points: trunk, width: 1 }]
  const down = Math.atan2(to.y - from.y, to.x - from.x)
  const len = Math.hypot(to.x - from.x, to.y - from.y)
  for (let i = 0; i < 7; i++) {
    const root = trunk[Math.floor(rand(0.12, 0.8) * trunk.length)]
    const a = down + (i % 2 ? 1 : -1) * rand(0.35, 0.95)
    const reach = len * rand(0.1, 0.34)
    const tip = {
      x: root.x + Math.cos(a) * reach,
      y: root.y + Math.sin(a) * reach,
    }
    strands.push({ points: jag(root, tip, 0.13, 5), width: rand(0.25, 0.5) })
  }
  return strands
}

// Trait incandescent : un cœur blanc dans des halos de plus en plus larges
function trace(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  color: string,
  grown: number,
  width: number,
  alpha: number,
) {
  if (alpha <= 0.004) {
    return
  }
  const end = Math.max(2, Math.ceil(points.length * grown))
  ctx.beginPath()
  for (let i = 0; i < Math.min(end, points.length); i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const [wide, light, tone] of [
    [11, 0.05, color],
    [6, 0.11, color],
    [2.8, 0.42, color],
    [1, 1, '#ffffff'],
  ] as const) {
    ctx.lineWidth = width * wide
    ctx.globalAlpha = Math.min(1, alpha * light)
    ctx.strokeStyle = tone
    ctx.stroke()
  }
}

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

// Ce qui a été tracé sur la carte immobile la suit quand elle se tasse
function follow(ctx: CanvasRenderingContext2D, still: Box, now: Box) {
  const k = now.w / still.w
  ctx.translate(now.x, now.y)
  ctx.scale(k, k)
  ctx.translate(-still.x, -still.y)
}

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
