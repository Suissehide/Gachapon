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
export const BLEED = 24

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

  // ── Commune : le sol ─────────────────────────────────────────────────────

  // Onde qui court sur le sol, vue en perspective, au pied de la carte
  ripple(b: Box, color: string, radius: number, duration: number, power = 1) {
    this.add('back', duration, (ctx, p) => {
      const r = b.w * 0.3 + easeOut(p) * radius
      const light = (1 - p) ** 1.6 * power
      blit(ctx, band(color), b.x, floorOf(b), r * 2, r * 2 * FLOOR, 0, light)
    })
  }

  // La carte s'écrase : la poussière roule sur les côtés et des éclats sautent
  slam(b: Box, colors: Palette, duration: number) {
    const floor = floorOf(b)
    const dust = make(90, (i) => {
      const side = i % 2 ? 1 : -1
      return {
        x: b.x + side * rand(0.1, 0.5) * b.w,
        go: side * b.w * rand(0.15, 1.5),
        up: b.w * rand(0, 0.34) * Math.random(),
        size: b.w * rand(0.22, 0.6),
        life: rand(0.5, 1),
        light: rand(0.1, 0.32),
        image: puff(pick(colors)),
      }
    })
    const chips = make(34, () => ({
      x: b.x + rand(-0.55, 0.55) * b.w,
      vx: rand(-1, 1) * b.w * 1.5,
      vy: -b.h * rand(0.6, 1.9),
      size: b.w * rand(0.018, 0.05),
      spin: rand(-9, 9),
      image: solid('chip', pick(colors)),
    }))
    const gravity = b.h * 5.2
    this.add('back', duration, (ctx, p, _t) => {
      for (const s of dust) {
        const k = p / s.life
        if (k >= 1) {
          continue
        }
        const out = easeOut(k)
        const size = s.size * (0.4 + out)
        const light = s.light * Math.min(1, k * 9) * (1 - k)
        const y = floor - s.up * out
        blit(ctx, s.image, s.x + s.go * out, y, size, size * 0.62, 0, light)
      }
    })
    this.add('front', duration, (ctx, _, t) => {
      ctx.globalCompositeOperation = 'source-over'
      for (const s of chips) {
        const y = s.vy * t + (gravity * t * t) / 2
        if (y > b.h * 0.04) {
          continue
        }
        blit(
          ctx,
          s.image,
          s.x + s.vx * t,
          floor + y,
          s.size,
          s.size,
          s.spin * t,
          1,
        )
      }
    })
  }

  // ── Peu commune : la fête ────────────────────────────────────────────────

  // Un canon à confettis : du papier, pas de la lumière. Il part d'un coup,
  // freine dans l'air, puis redescend en tournoyant, serpentins compris.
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

  // ── Rare : l'orage ───────────────────────────────────────────────────────

  // La foudre part du bord de l'écran et frappe `to`. Elle repasse une fois par un
  // autre chemin, comme une vraie, puis s'éteint.
  bolt(
    from: Point,
    to: Point,
    color: string,
    o: { width: number; duration: number },
  ) {
    const passes = [0, 1].map(() => forge(from, to))
    const wide = Math.max(260, Math.hypot(to.x - from.x, to.y - from.y))
    this.add('front', o.duration, (ctx, p, t) => {
      const again = p > 0.3
      const local = again ? (p - 0.3) / 0.7 : p / 0.3
      const light = (1 - local) ** 1.3 * (again ? 0.75 : 1)
      const grown = again ? 1 : Math.min(1, t * 22)
      for (const s of passes[again ? 1 : 0]) {
        trace(ctx, s.points, color, grown, o.width * s.width, light)
      }
      // Le ciel et le point d'impact s'éclairent avec elle
      const sky = wide * 2.4
      blit(ctx, puff(color), from.x, from.y, sky, sky * 0.6, 0, light * 0.45)
      if (grown === 1) {
        const r = o.width * 60
        blit(ctx, grain(color), to.x, to.y, r, r, 0, light * 0.9)
      }
    })
  }

  // La carte reste chargée : des arcs courent sur son contour
  crackle(b: Box, color: string, duration: number) {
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
      cardPath(ctx, b)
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

  // Gerbe d'étincelles lourdes : elles partent en cône et retombent en pluie
  sparks(
    from: Point,
    colors: Palette,
    o: {
      count: number
      aim: number
      cone: number
      speed: number
      gravity: number
      duration: number
      size: number
      spread?: number
    },
  ) {
    const items = make(o.count, () => {
      const a = o.aim + rand(-1, 1) * o.cone
      const v = o.speed * (0.25 + 0.75 * Math.random())
      return {
        x: from.x + rand(-0.5, 0.5) * (o.spread ?? 0),
        y: from.y + rand(-0.22, 0.22) * (o.spread ?? 0),
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        z: rand(0.5, 1.4),
        life: rand(0.45, 1),
        image: grain(pick(colors)),
      }
    })
    const at = (s: (typeof items)[number], t: number) => {
      const travel = (1 - Math.exp(-1.1 * t)) / 1.1
      return {
        x: s.x + s.vx * travel,
        y: s.y + s.vy * travel + (o.gravity * t * t) / 2,
      }
    }
    this.add('front', o.duration, (ctx, p, t) => {
      for (const s of items) {
        const k = p / s.life
        if (k < 1) {
          const past = at(s, Math.max(0, t - 0.03))
          const light = Math.min(1, t * 14) * (1 - k * k)
          streak(ctx, s.image, at(s, t), past, o.size * s.z, light)
        }
      }
    })
  }

  // ── Épique : les runes ───────────────────────────────────────────────────

  // Un cercle magique se trace derrière la carte, ses runes s'allument une à
  // une, tout s'aligne à `open`, puis les runes se détachent et s'envolent.
  sigil(
    b: Box,
    colors: Palette,
    o: { open: number; duration: number; radius: number },
  ) {
    const count = 18
    const runes = Array.from({ length: count }, (_, i) => ({
      a: (i / count) * TAU - Math.PI / 2,
      lit: (i / count) * 0.78,
      far: rand(0.5, 1.7),
      swirl: rand(0.5, 1.2),
      tumble: rand(-3, 3),
      image: rune(i, colors[i % 2]),
      halo: puff(colors[0]),
    }))
    const dial = sigilDial(colors[0])
    const star = sigilStar(colors[1])
    this.add('back', o.duration, (ctx, _, t) => {
      const k = clamp01(t / o.open)
      const u = clamp01((t - o.open) / (o.duration - o.open))
      const flash = u > 0 ? (1 - u) ** 10 : 0
      const light = u > 0 ? (1 - u) ** 1.7 : 0.85
      const r = o.radius * (1 + 0.1 * easeOut(Math.min(1, u * 5)))
      const size = r * 2 * DIAL
      const glow = r * 2.7
      const heat = (0.15 + 0.5 * k ** 2) * light + flash * 0.5
      blit(ctx, puff(colors[0]), b.x, b.y, glow, glow, 0, heat)
      // Le cadran se trace au compas
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(b.x, b.y)
      const drawn = easeOut(clamp01(k * 1.5)) * TAU
      ctx.arc(b.x, b.y, size, -Math.PI / 2, drawn - Math.PI / 2)
      ctx.clip()
      for (const power of [light, flash]) {
        blit(ctx, dial, b.x, b.y, size, size, t * 0.22, power)
      }
      ctx.restore()
      const lock = (1 - easeOut(k)) * -2.6 - t * 0.16
      const open = easeOut(clamp01((k - 0.15) * 1.5))
      for (const power of [open * light, flash]) {
        blit(ctx, star, b.x, b.y, size * open, size * open, lock, power)
      }
      for (const s of runes) {
        const on = clamp01((k - s.lit) * 7)
        const gone = easeOut(u)
        const a = s.a + t * 0.22 + gone * s.swirl
        const d = r * (1 + gone * s.far)
        const x = b.x + Math.cos(a) * d
        const y = b.y + Math.sin(a) * d - u * u * r * 0.3
        const side = r * 0.17 * (1 + (1 - on) * 0.9 + gone * 0.5)
        const turn = a + Math.PI / 2 + gone * s.tumble
        const shine = on * (u > 0 ? (1 - u) ** 1.1 : 1)
        blit(ctx, s.halo, x, y, side * 2.6, side * 2.6, 0, shine * 0.4)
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

  // ── Légendaire : le ciel s'ouvre ─────────────────────────────────────────

  // Pilier de lumière diffuse : un fil tombe du ciel, s'élargit en colonne où
  // monte une poussière d'or, puis se dissout en s'évasant à `open`.
  pillar(
    b: Box,
    colors: Palette,
    o: { open: number; duration: number; width: number; motes: number },
  ) {
    const floor = floorOf(b) + b.h * 0.08
    const tall = floor + 40
    const veils = Array.from({ length: 6 }, (_, i) => ({
      x: rand(-0.3, 0.3),
      wide: rand(0.18, 0.5),
      pace: rand(0.6, 1.6),
      phase: rand(0, TAU),
      image: column(colors[i % colors.length]),
    }))
    const motes = make(o.motes, () => ({
      x: (Math.random() + Math.random() - 1) * 0.42,
      v: rand(0.5, 1.5),
      phase: Math.random(),
      z: rand(0.4, 1.4),
      image: grain(pick(colors)),
    }))
    const shape = (t: number) => {
      const fall = clamp01(t / (o.open * 0.24)) ** 2
      const k = clamp01((t - o.open * 0.2) / (o.open * 0.8))
      const u = clamp01((t - o.open) / (o.duration - o.open))
      return {
        fall,
        width: o.width * (0.07 + 0.93 * k * k) * (1 + 1.6 * easeOut(u)),
        light: (0.45 + 0.55 * k) * (1 - u) ** 2,
        k,
      }
    }
    this.add('back', o.duration, (ctx, _, t) => {
      const { fall, width, light, k } = shape(t)
      const h = tall * fall
      const y = h / 2 - 40
      blit(ctx, column(colors[0]), b.x, y, width * 2.6, h, 0, light * 0.42)
      blit(ctx, column(colors[1]), b.x, y, width * 1.3, h, 0, light * 0.6)
      blit(ctx, column('#ffffff'), b.x, y, width * 0.42, h, 0, light * 0.7)
      for (const s of veils) {
        const x = b.x + (s.x + Math.sin(t * s.pace + s.phase) * 0.16) * width
        const breath = 0.6 + 0.4 * Math.sin(t * s.pace * 2.3 + s.phase)
        blit(ctx, s.image, x, y, width * s.wide, h, 0, light * breath * 0.4)
      }
      if (fall === 1) {
        const pool = width * 2.8
        const y0 = floor - b.h * 0.02
        blit(ctx, puff(colors[0]), b.x, y0, pool, pool * FLOOR, 0, light)
        const hot = pool * 0.6
        blit(ctx, puff('#fff3c4'), b.x, y0, hot, hot * FLOOR, 0, light)
      }
      for (const s of motes) {
        const way = (s.phase + t * s.v * (0.3 + 0.5 * k)) % 1
        const x = b.x + s.x * width
        const high = floor - way * tall
        const shine = light * k * Math.sin(Math.PI * way)
        const past = { x, y: high + 14 + 30 * s.v }
        streak(ctx, s.image, { x, y: high }, past, 5 * s.z, shine)
      }
    })
    // La carte baigne dedans
    this.add('front', o.duration, (ctx, _, t) => {
      const { fall, width, light } = shape(t)
      const h = tall * fall
      const y = h / 2 - 40
      blit(ctx, column(colors[1]), b.x, y, width * 1.2, h, 0, light * 0.2)
    })
  }

  // Halo : un soleil se lève derrière la carte. Des
  // lames de lumière en sortent une à une, du haut vers le bas, et respirent.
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
      const fade = Math.min(1, (1 - p) * 2) ** 1.5
      const rise = easeOut(clamp01(t * 3))
      const rim = radius * rise
      const glow = radius * 5
      blit(ctx, puff('#f59e0b'), b.x, b.y, glow, glow, 0, fade * 0.55)
      for (const s of blades) {
        const k = easeOut(clamp01((t - 0.08 - s.late * 0.3) * 2.6))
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
          fade * k * 0.9,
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

  // ── Série B ──────────────────────────────────────────────────────────────

  // Commune : la silhouette de la carte se répète, de plus en plus grande
  echo(b: Box, colors: Palette, duration: number) {
    this.add('back', duration, (ctx, _, t) => {
      for (let i = 0; i < 5; i++) {
        const k = clamp01((t - i * 0.075) / (duration - 0.3))
        if (k === 0 || k === 1) {
          continue
        }
        const by = 1 + easeOut(k) * (0.35 + i * 0.13)
        const light = (1 - k) ** 1.8 * (1 - i * 0.12)
        cardPath(ctx, { ...b, w: b.w * by, h: b.h * by })
        ctx.strokeStyle = colors[i % colors.length]
        for (const [width, power] of [
          [0.1, 0.12],
          [0.045, 0.25],
          [0.012, 1],
        ]) {
          ctx.lineWidth = b.w * width * (1 - k * 0.6)
          ctx.globalAlpha = light * power
          ctx.stroke()
        }
      }
    })
  }

  // Peu commune : une fleur de lumière s'ouvre derrière la carte, corolle après
  // corolle, puis se referme
  bloom(b: Box, colors: Palette, duration: number) {
    const crowns = [
      { count: 9, long: 1.12, wide: 0.5, late: 0.3, color: colors[0] },
      { count: 9, long: 0.92, wide: 0.42, late: 0.14, color: colors[1] },
      { count: 9, long: 0.72, wide: 0.34, late: 0, color: colors[2] },
    ]
    const pollen = make(70, () => ({
      a: rand(0, TAU),
      r: b.h * rand(0.45, 1.05),
      phase: rand(0, TAU),
      z: rand(0.4, 1.3),
    }))
    this.add('back', duration, (ctx, p, t) => {
      const close = easeOut(clamp01((p - 0.62) / 0.38))
      const fade = 1 - close ** 2
      const glow = b.h * 2.6
      const rise = Math.min(1, t * 4)
      blit(ctx, puff(colors[0]), b.x, b.y, glow, glow, 0, fade * rise * 0.5)
      crowns.forEach((c, row) => {
        const k = clamp01((t - c.late * 0.6) * 1.9)
        const open = (1 - (1 - k) ** 4) * (1 - close * 0.45)
        for (let i = 0; i < c.count; i++) {
          const sway = Math.sin(t * 1.5 + i * 2.1 + row) * 0.03
          const a =
            ((i + row * 0.5) / c.count) * TAU +
            (1 - open) * 1.1 +
            sway +
            t * 0.05
          const len = b.h * c.long * (0.2 + 0.8 * open)
          const wide = b.h * c.wide * (0.25 + 0.75 * open)
          const x = b.x + (Math.cos(a) * len) / 2
          const y = b.y + (Math.sin(a) * len) / 2
          blit(ctx, petal(c.color), x, y, len, wide, a, fade * k * 0.55)
        }
      })
      for (const s of pollen) {
        const out = easeOut(clamp01(t * 0.9))
        const a = s.a + t * 0.12
        const x = b.x + Math.cos(a) * s.r * out
        const y = b.y + Math.sin(a) * s.r * out - t * 12
        const light = fade * (0.3 + 0.7 * twinkle(t, s.phase))
        blit(ctx, grain(colors[2]), x, y, 9 * s.z, 9 * s.z, 0, light)
      }
    })
  }

  // Rare : des cristaux arrivent des bords de l'écran et enferment la carte
  // dans la glace, qui vole en éclats à `open`
  freeze(b: Box, colors: Palette, o: { open: number; duration: number }) {
    const far = Math.hypot(window.innerWidth, window.innerHeight) * 0.55
    const fly = o.open * 0.55
    const items = make(76, (i) => {
      const root = edgePoint(b, i / (76 * density()) + rand(-0.01, 0.01))
      const out = Math.atan2(root.y - b.y, root.x - b.x) + rand(-0.35, 0.35)
      const v = b.h * rand(0.9, 2.9)
      return {
        ...root,
        out,
        late: rand(0, 0.4),
        long: b.h * rand(0.12, 0.44) * (i % 3 ? 0.7 : 1),
        wide: rand(0.2, 0.34),
        vx: Math.cos(out) * v,
        vy: Math.sin(out) * v - b.h * 0.5,
        spin: rand(-5, 5),
        front: i % 3 === 0,
        image: solid('ice', pick(colors)),
      }
    })
    const mist = make(64, () => ({
      a: rand(0, TAU),
      r: b.h * rand(0.3, 1.2),
      size: b.h * rand(0.5, 1.1),
    }))
    for (const layer of ['back', 'front'] as const) {
      const own = items.filter((s) => s.front === (layer === 'front'))
      this.add(layer, o.duration, (ctx, _, t) => {
        const after = Math.max(0, t - o.open)
        const u = after / (o.duration - o.open)
        if (layer === 'back') {
          const cold = after ? (1 - u) ** 2 * 0.14 : clamp01(t / o.open) * 0.07
          for (const s of mist) {
            const r = s.r * (after ? 0.5 + easeOut(u) : 0.5)
            const x = b.x + Math.cos(s.a) * r
            const y = b.y + Math.sin(s.a) * r * 0.8
            blit(ctx, puff(colors[1]), x, y, s.size, s.size, 0, cold)
          }
        }
        ctx.globalCompositeOperation = 'source-over'
        for (const s of own) {
          const come = clamp01((t - s.late * fly) / (fly * 0.6))
          if (come === 0) {
            continue
          }
          // En vol il pique vers la carte ; planté, il pousse vers l'extérieur
          const away = far * (1 - come) ** 2
          const grown =
            0.45 + 0.55 * easeOut(clamp01((t - fly) / (o.open - fly)))
          const drift = (1 - Math.exp(-2.4 * after)) / 2.4
          const len = s.long * (after ? 1 - u * 0.4 : grown)
          const x = s.x + Math.cos(s.out) * (away + len * 0.36) + s.vx * drift
          const y =
            s.y +
            Math.sin(s.out) * (away + len * 0.36) +
            s.vy * drift +
            b.h * 1.5 * after * after
          const light = Math.min(1, come * 3) * Math.min(1, (1 - u) * 2.5)
          blit(
            ctx,
            s.image,
            x,
            y,
            len,
            len * s.wide,
            s.out + s.spin * drift,
            light,
          )
        }
      })
    }
  }

  // Épique : un gouffre avale tout ce qui l'entoure. Le noir se fait un
  // instant, puis il recrache une fumée épaisse, éclairée du dedans.
  abyss(b: Box, colors: Palette, o: { open: number; duration: number }) {
    const pull = o.open * 0.86
    const wisps = make(150, () => ({
      a: rand(0, TAU),
      r: b.h * rand(0.8, 2.1),
      late: rand(0, 0.45),
      swirl: rand(1.6, 3.4),
      size: rand(3, 9),
      image: grain(pick(colors)),
    }))
    const smoke = make(110, (i) => {
      const a = rand(0, TAU)
      return {
        cos: Math.cos(a),
        sin: Math.sin(a),
        r: b.h * rand(0.25, 1.5),
        size: b.h * rand(0.5, 1.15),
        turn: rand(-0.9, 0.9),
        angle: rand(0, TAU),
        life: rand(0.55, 1),
        light: rand(0.16, 0.42),
        image: cloud(colors[i % colors.length], i % 3),
      }
    })
    const place = (s: (typeof wisps)[number], t: number) => {
      const k = clamp01((t - s.late * pull) / (pull * (1 - s.late)))
      const fall = 1 - k ** 2.2
      const a = s.a + s.swirl * k * k
      return {
        x: b.x + Math.cos(a) * s.r * fall,
        y: b.y + Math.sin(a) * s.r * fall * 0.86,
        k,
      }
    }
    this.add('back', o.duration, (ctx, _, t) => {
      if (t < o.open) {
        const k = clamp01(t / pull)
        const rim = b.h * (1.75 - 0.55 * k)
        blit(ctx, puff(colors[0]), b.x, b.y, rim * 1.7, rim * 1.7, 0, k * 0.8)
        ctx.globalCompositeOperation = 'source-over'
        blit(ctx, puff('#000000'), b.x, b.y, rim * 1.25, rim * 1.25, 0, k)
        blit(ctx, puff('#000000'), b.x, b.y, rim, rim, 0, k)
        ctx.globalCompositeOperation = 'lighter'
        for (const s of wisps) {
          const here = place(s, t)
          const light = Math.min(1, here.k * 5) * (here.k < 1 ? 0.9 : 0)
          const past = place(s, t - 0.05)
          streak(ctx, s.image, here, past, s.size * (1.2 - here.k), light)
        }
        return
      }
      const u = (t - o.open) / (o.duration - o.open)
      const out = 1 - (1 - u) ** 5
      const core = b.h * (1.4 + 2 * out)
      blit(ctx, puff(colors[1]), b.x, b.y, core, core, 0, (1 - u) ** 4)
      for (const s of smoke) {
        const k = u / s.life
        if (k >= 1) {
          continue
        }
        const x = b.x + s.cos * s.r * out
        const y = b.y + s.sin * s.r * out * 0.85 - u * b.h * 0.18
        const size = s.size * (0.35 + 0.95 * out)
        const light = s.light * (1 - k) ** 1.3 * Math.min(1, u * 40)
        blit(ctx, s.image, x, y, size, size, s.angle + s.turn * out, light)
      }
    })
  }

  // Légendaire : deux ailes de feu se déplient derrière la carte, battent une
  // fois, puis se consument en laissant monter des braises
  wings(b: Box, duration: number) {
    // Écran étroit : elles se dressent au lieu de sortir du cadre
    const narrow = window.innerWidth < b.w * 2.6
    const span = b.h * (narrow ? 1.15 : 1.5)
    const raise = narrow ? -0.32 : 0
    const rows = [
      { count: 15, long: 1, wide: 0.17, from: -1.22, to: 0.5, tone: 0 },
      { count: 12, long: 0.7, wide: 0.15, from: -1.1, to: 0.55, tone: 1 },
      { count: 9, long: 0.45, wide: 0.13, from: -0.95, to: 0.6, tone: 2 },
    ]
    const feathers = rows.flatMap((row) =>
      Array.from({ length: row.count }, (_, i) => {
        const k = i / (row.count - 1)
        return {
          k,
          a: row.from + raise + (row.to - row.from) * k,
          // Les rémiges du haut sont les plus longues
          long: span * row.long * (1 - 0.6 * k ** 1.2) * rand(0.96, 1.04),
          wide: span * row.wide,
          tone: row.tone,
          phase: rand(0, TAU),
        }
      }),
    )
    const embers = make(170, (i) => {
      const f = feathers[Math.floor(rand(0, feathers.length))]
      const d = f.long * rand(0.35, 1)
      return {
        x: (i % 2 ? 1 : -1) * (b.w * 0.24 + Math.cos(f.a) * d),
        y: Math.sin(f.a) * d - b.h * 0.05,
        born: rand(0.3, duration * 0.6),
        up: b.h * rand(0.3, 1.1),
        z: rand(0.4, 1.5),
        phase: rand(0, TAU),
        image: grain(pick(['#f97316', '#fbbf24', '#fde68a'])),
      }
    })
    this.add('back', duration, (ctx, p, t) => {
      const spread = 1 - (1 - clamp01(t * 1.9)) ** 4
      const beat = Math.sin(clamp01((t - 0.55) / 0.75) * TAU) * 0.13
      const burn = clamp01((p - 0.5) * 2)
      const heat = b.h * 3.4
      const lit = Math.min(1, t * 6) * (1 - burn)
      blit(ctx, puff('#ea580c'), b.x, b.y, heat, heat * 0.8, 0, lit * 0.55)
      // Peintes, pas additionnées : chaque plume garde son dessin
      ctx.globalCompositeOperation = 'source-over'
      for (const side of [-1, 1]) {
        for (const s of feathers) {
          const flick = Math.sin(t * 4.5 + s.phase)
          const lean = s.a * spread + (1 - spread) * 1.35
          const a = lean + beat * (1.4 - s.k) + flick * 0.018
          const len = s.long * (0.35 + 0.65 * spread) * (1 + flick * 0.025)
          const x = b.x + side * (b.w * 0.24 + (Math.cos(a) * len) / 2)
          const y = b.y - b.h * 0.05 + (Math.sin(a) * len) / 2
          // Elles se consument de la pointe vers l'épaule
          const left = clamp01(1 - burn * (1.7 - s.tone * 0.35))
          const light = Math.min(1, t * 9) * left * 0.94
          const angle = side > 0 ? a : Math.PI - a
          blit(ctx, plume(s.tone), x, y, len, s.wide, angle, light)
        }
      }
      // Le brasier, à l'épaule
      ctx.globalCompositeOperation = 'lighter'
      const hearth = b.h * (1.25 + 0.05 * Math.sin(t * 7))
      blit(ctx, puff('#f59e0b'), b.x, b.y, hearth, hearth, 0, lit * 0.8)
    })
    this.add('front', duration, (ctx, _, t) => {
      for (const s of embers) {
        const age = (t - s.born) / (duration - s.born)
        if (age > 0) {
          const x = b.x + s.x + Math.sin(t * 2.2 + s.phase) * 14
          const y = b.y + s.y - s.up * age
          const light =
            Math.sin(Math.PI * age) * (0.4 + 0.6 * twinkle(t, s.phase))
          blit(ctx, s.image, x, y, 9 * s.z, 9 * s.z, 0, light)
        }
      }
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

// Colonne de lumière : elle s'efface doucement sur les bords et au pied
const column = (color: string) =>
  image(`column${color}`, 128, 128, (ctx) => {
    masked(ctx, color, () => {
      const g = ctx.createLinearGradient(0, 0, 128, 0)
      for (let i = 0; i <= 16; i++) {
        const x = (i / 16) * 2 - 1
        const alpha = Math.exp(-x * x * 5) * (1 - x * x)
        g.addColorStop(i / 16, `rgb(255 255 255 / ${alpha.toFixed(3)})`)
      }
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 128, 128)
    })
    ctx.globalCompositeOperation = 'destination-in'
    const down = ctx.createLinearGradient(0, 0, 0, 128)
    down.addColorStop(0, 'rgb(0 0 0 / 1)')
    down.addColorStop(0.82, 'rgb(0 0 0 / 0.9)')
    down.addColorStop(1, 'rgb(0 0 0 / 0)')
    ctx.fillStyle = down
    ctx.fillRect(0, 0, 128, 128)
  })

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

// Le cercle déborde de l'anneau des runes : rapport entre les deux
const DIAL = 1.3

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

/** Peint d'avance, une par une, les images trop lourdes pour l'être en pleine
 *  révélation. */
export function warmReveal() {
  const jobs = [
    ...BLADES.map((color) => () => blade(color)),
    ...[0, 1, 2].map((tone) => () => plume(tone)),
  ]
  jobs.forEach((job, i) => {
    setTimeout(job, i * 60)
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

// ── Images de la série B ───────────────────────────────────────────────────

// Pétale : translucide au cœur, liseré de lumière
const petal = (color: string) =>
  image(`petal${color}`, 256, 128, (ctx) => {
    const outline = () => {
      ctx.beginPath()
      ctx.moveTo(6, 64)
      ctx.bezierCurveTo(70, 40, 130, 0, 200, 22)
      ctx.quadraticCurveTo(236, 38, 250, 64)
      ctx.quadraticCurveTo(236, 90, 200, 106)
      ctx.bezierCurveTo(130, 128, 70, 88, 6, 64)
    }
    masked(ctx, color, () => {
      const g = ctx.createLinearGradient(0, 0, 256, 0)
      g.addColorStop(0, 'rgb(255 255 255 / 0.9)')
      g.addColorStop(0.55, 'rgb(255 255 255 / 0.25)')
      g.addColorStop(1, 'rgb(255 255 255 / 0.7)')
      ctx.filter = 'blur(2px)'
      outline()
      ctx.fillStyle = g
      ctx.fill()
      ctx.filter = 'none'
    })
    ctx.globalCompositeOperation = 'lighter'
    ctx.filter = 'blur(1.5px)'
    outline()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgb(255 255 255 / 0.55)'
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(20, 64)
    ctx.lineTo(225, 64)
    ctx.strokeStyle = 'rgb(255 255 255 / 0.25)'
    ctx.stroke()
    ctx.filter = 'none'
  })

// Volute de fumée : un amas de bouffées, éclairé d'un côté
const cloud = (color: string, seed: number) =>
  image(`cloud${seed}${color}`, 256, 256, (ctx) => {
    masked(ctx, color, () => {
      for (let i = 0; i < 34; i++) {
        const a = rand(0, TAU)
        const d = rand(0, 74)
        const size = rand(40, 104)
        ctx.globalAlpha = rand(0.12, 0.4)
        ctx.drawImage(
          puff('#ffffff'),
          128 + Math.cos(a) * d - size / 2,
          128 + Math.sin(a) * d - size / 2,
          size,
          size,
        )
      }
      ctx.globalAlpha = 1
    })
    // Des creux d'ombre donnent l'épaisseur
    ctx.globalCompositeOperation = 'destination-out'
    for (let i = 0; i < 12; i++) {
      const size = rand(24, 70)
      ctx.globalAlpha = rand(0.2, 0.55)
      ctx.drawImage(puff('#ffffff'), rand(40, 170), rand(40, 170), size, size)
    }
    ctx.globalAlpha = 1
  })

// Plume de feu : barbes effilées le long d'une hampe, du blanc d'or au rouge
const plume = (tone: number) =>
  image(`plume${tone}`, 320, 96, (ctx) => {
    const [hot, mid, tip] = [
      ['#ea580c', '#dc2626', '#f97316'],
      ['#f59e0b', '#ea580c', '#fbbf24'],
      ['#fde68a', '#f59e0b', '#fef3c7'],
    ][tone]
    const g = ctx.createLinearGradient(0, 0, 320, 0)
    g.addColorStop(0, hot)
    g.addColorStop(0.5, mid)
    g.addColorStop(0.85, tip)
    g.addColorStop(1, faded(tip))
    ctx.strokeStyle = g
    ctx.lineCap = 'round'
    ctx.filter = 'blur(1.2px)'
    for (let i = 0; i < 74; i++) {
      const k = i / 73
      const x = 6 + k * 236
      const reach = 40 * Math.sin(Math.PI * Math.min(1, 0.12 + k * 0.8)) ** 0.7
      for (const side of [-1, 1]) {
        // Un vexille plus étroit que l'autre, comme sur une vraie rémige
        const wide = reach * (side > 0 ? 1 : 0.55)
        ctx.globalAlpha = 0.5
        ctx.lineWidth = 3.4
        ctx.beginPath()
        ctx.moveTo(x, 48)
        ctx.quadraticCurveTo(
          x + 34,
          48 + side * wide * 0.4,
          x + 66,
          48 + side * wide,
        )
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 0.9
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgb(255 247 214 / 0.75)'
    ctx.beginPath()
    ctx.moveTo(60, 48)
    ctx.lineTo(236, 48)
    ctx.stroke()
    ctx.filter = 'none'
  })

// ── Éclats pleins ──────────────────────────────────────────────────────────

export type Shape = 'foil' | 'facet' | 'chip' | 'paper' | 'paperBack' | 'ice'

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
  // Éclat de pierre
  chip: (ctx, color) => {
    polygon(ctx, [
      [14, 50],
      [58, 8],
      [116, 40],
      [98, 108],
      [36, 116],
    ])
    ctx.fillStyle = color
    ctx.fill()
    polygon(ctx, [
      [14, 50],
      [62, 62],
      [98, 108],
      [36, 116],
    ])
    shade(ctx, -0.45)
  },
  // Cristal de glace, pointe à droite : facettes claires et sombres
  ice: (ctx, color) => {
    for (const [points, light] of [
      [
        [
          [0, 44],
          [84, 14],
          [128, 60],
          [20, 62],
        ],
        0.5,
      ],
      [
        [
          [20, 62],
          [128, 60],
          [84, 74],
          [10, 78],
        ],
        0.12,
      ],
      [
        [
          [10, 78],
          [84, 74],
          [128, 60],
          [70, 112],
          [0, 92],
        ],
        -0.32,
      ],
    ] as [[number, number][], number][]) {
      polygon(ctx, points)
      ctx.globalAlpha = 0.82
      ctx.fillStyle = color
      ctx.fill()
      shade(ctx, light)
    }
    ctx.globalAlpha = 1
    polygon(ctx, [
      [0, 44],
      [84, 14],
      [128, 60],
    ])
    ctx.lineWidth = 3
    ctx.strokeStyle = 'rgb(255 255 255 / 0.85)'
    ctx.stroke()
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

// Le sol, au pied de la carte, vu sous cet aplatissement
const FLOOR = 0.24
const floorOf = (b: Box) => b.y + b.h * 0.5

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
