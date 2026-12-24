import type { Splash } from './acts.ts'
import type { TideState } from './Tide.tsx'

// Gouttes de l'éclatement, simulées une par une dans le repère du breuvage :
// unité la hauteur de l'écran, origine en bas au milieu.

export const KIND = { drop: 0, strand: 1, ripple: 2 } as const

export type Bit = {
  kind: (typeof KIND)[keyof typeof KIND]
  x: number
  y: number
  vx: number
  vy: number
  /** Queue d'un filament ; sa tête est en `x`, `y`. */
  tx: number
  ty: number
  tvx: number
  tvy: number
  r: number
  seed: number
  age: number
  life: number
  /** Passe tout près de l'œil : floue, et jamais dans le breuvage. */
  near: boolean
  /** Perles que donnera un filament. */
  beads: number
  /** Profondeur où elle touche la surface, vue un peu d'en haut. */
  depth: number
}

/** Rectangle à laisser lisible : la carte, ou la rangée d'un lot. */
export type Shield = { y: number; halfW: number; halfH: number }

const LIMIT = 1400
export const MAX_BITS = LIMIT

const { random, PI, sin, cos, exp, abs, min, max, hypot } = Math
const between = (a: number, b: number) => a + random() * (b - a)
/** Écart en cloche, de -1 à 1 environ. */
const bell = () => (random() + random() + random()) / 1.5 - 1

const make = (o: Partial<Bit>): Bit => ({
  kind: KIND.drop,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  tx: 0,
  ty: 0,
  tvx: 0,
  tvy: 0,
  r: 0.01,
  seed: random(),
  age: 0,
  life: 9,
  near: false,
  beads: 1,
  depth: random() * 0.09,
  ...o,
})

export type DropSim = { bits: Bit[]; waves: number }
export const createDropSim = (): DropSim => ({ bits: [], waves: 0 })

/** La pellicule éclate : tout part de son contour. */
function burst(
  sim: DropSim,
  splash: Splash,
  bubble: { x: number; y: number; z: number },
  share: number,
) {
  // Jets inégaux, mal répartis : jamais une roue de rayons réguliers
  const jets = Array.from({ length: splash.jets }, (_, j) => ({
    a: ((j + between(-0.4, 0.4)) / splash.jets) * PI * 2 + PI / 2,
    power: between(0.5, 1.45),
  }))
  const launch = (speed: number, loose: number) => {
    const jet = jets[Math.floor(random() * jets.length)]
    const grouped = random() < splash.grouping
    const a = grouped ? jet.a + bell() * 0.32 : random() * PI * 2
    const v = speed * (grouped ? jet.power : between(0.6, 1))
    const aim = a + bell() * loose
    const ring = bubble.z * between(0.88, 1.06)
    return {
      x: bubble.x + cos(a) * ring,
      y: bubble.y + sin(a) * ring,
      vx: cos(aim) * v,
      vy: sin(aim) * v + 0.28,
    }
  }
  const n = (count: number) => Math.round(count * share)
  for (let i = 0; i < n(splash.mist); i++) {
    sim.bits.push(
      make({
        ...launch(between(1.2, 7), 0.5),
        r: between(0.0014, 0.0036),
        life: between(0.5, 1.3),
      }),
    )
  }
  for (let i = 0; i < n(splash.strands); i++) {
    const p = launch(between(1.8, 4.6), 0.3)
    // La queue traîne loin derrière la tête : un fil long et fin
    const lag = between(0.02, 0.3)
    const side = bell() * 0.12
    const r = between(0.0045, 0.0095) * splash.size
    const life = between(0.12, 0.26)
    const long = hypot(p.vx, p.vy) * (1 - lag) * life * 0.65
    sim.bits.push(
      make({
        kind: KIND.strand,
        ...p,
        tx: p.x,
        ty: p.y,
        tvx: p.vx * lag - p.vy * side,
        tvy: p.vy * lag + p.vx * side,
        r,
        life,
        // Un fil se rompt en perles espacées de quelques diamètres
        beads: max(1, min(6, Math.round(long / (r * 7)))),
      }),
    )
  }
  for (let i = 0; i < n(splash.drops); i++) {
    sim.bits.push(
      make({
        ...launch(between(0.5, 5), 0.5),
        r: (0.0045 + 0.029 * random() ** 2.4) * splash.size,
      }),
    )
  }
  // Gorgées de liquide : lourdes, molles, elles traversent l'écran
  for (let i = 0; i < n(splash.gulps); i++) {
    sim.bits.push(
      make({
        ...launch(between(1.2, 3.6), 0.3),
        r: between(0.028, 0.05) * splash.size,
      }),
    )
  }
  for (let i = 0; i < n(splash.near); i++) {
    sim.bits.push(
      make({
        ...launch(between(1.6, 3.4), 0.4),
        r: between(0.026, 0.042) * splash.size,
        near: true,
      }),
    )
  }
}

/** Hauteur de la surface en `x`, comme la dessine le breuvage. */
function surfaceAt(tide: TideState, x: number) {
  const away = Math.sqrt((x - tide.bubble.x) ** 2 + 0.004)
  // Le souffle creuse la surface, qui se referme en vague
  const crater =
    0.13 * exp(-away * away * 7) * tide.pop * 24.5 * exp(-tide.pop * 9)
  const wave =
    0.15 *
    exp(-tide.pop * 2.6) *
    sin(away * 19 - tide.pop * 17) *
    exp(-abs(away - tide.pop * 1.3) * 3)
  return (
    tide.level +
    0.011 * sin(x * 5 + tide.time * 1.5) +
    0.007 * sin(x * 11 - tide.time * 2.3) +
    wave -
    crater
  )
}

/** Le breuvage frappé par le souffle se soulève en hautes gerbes. */
function heave(
  sim: DropSim,
  splash: Splash,
  tide: TideState,
  wide: number,
  share: number,
) {
  for (let i = 0; i < splash.heave * share; i++) {
    // De part et d'autre : la carte se pose au milieu
    const away = tide.bubble.z * 0.55 + abs(bell()) * wide * 0.5
    const x = tide.bubble.x + (random() < 0.5 ? -away : away)
    const y = surfaceAt(tide, x)
    const vx = (x - tide.bubble.x) * between(0.6, 1.8)
    const vy = between(0.9, 2.9) * between(0.6, 1)
    const strand = random() < 0.25
    sim.bits.push(
      make({
        x,
        y,
        vx,
        vy,
        r: strand
          ? between(0.006, 0.011) * splash.size
          : (0.005 + 0.024 * random() ** 2) * splash.size,
        ...(strand && {
          kind: KIND.strand,
          tx: x,
          ty: y,
          tvx: vx * 0.2,
          tvy: vy * 0.15,
          life: between(0.14, 0.28),
          beads: 5,
        }),
      }),
    )
  }
}

/** Un filament se rompt en chapelet ; chaque perle garde son élan. */
function snap(sim: DropSim, b: Bit) {
  const { beads } = b
  for (let i = 0; i < beads; i++) {
    const k = (i + 0.5) / beads
    sim.bits.push(
      make({
        x: b.tx + (b.x - b.tx) * k,
        y: b.ty + (b.y - b.ty) * k,
        vx: b.tvx + (b.vx - b.tvx) * k + bell() * 0.05,
        vy: b.tvy + (b.vy - b.tvy) * k + bell() * 0.05,
        r: b.r * (0.62 + 0.6 * k) * between(1.2, 1.7),
        depth: b.depth,
      }),
    )
  }
}

/** Une goutte rentre dans le breuvage : un rond, et des gouttelettes. */
function land(sim: DropSim, b: Bit, y: number) {
  // Une goutte née sous la surface ne fait pas de rond
  if (b.r < 0.009 || b.age < 0.05) {
    return
  }
  sim.bits.push(
    make({
      kind: KIND.ripple,
      x: b.x,
      y,
      depth: b.depth,
      r: 0.012 + b.r * 2.6,
      life: 0.45 + b.r * 12,
    }),
  )
  const rebound = b.r > 0.012 ? 2 + Math.floor(random() * 3) : 0
  for (let i = 0; i < rebound; i++) {
    sim.bits.push(
      make({
        x: b.x + bell() * b.r,
        y: y + 0.004,
        vx: b.vx * 0.15 + bell() * 0.32,
        vy: between(0.35, 0.8) * min(1, 0.5 + b.r * 30),
        r: b.r * between(0.16, 0.36),
        depth: b.depth,
      }),
    )
  }
}

/** Freinage de l'air, plus fort sur les petites, puis gravité. */
function fall(b: Bit, dt: number, gravity: number) {
  const slow = exp(-dt * (b.near ? 1.5 : min(11, 2.2 + 0.018 / b.r)))
  b.vx *= slow
  b.vy = b.vy * slow - gravity * dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  if (b.kind === KIND.strand) {
    b.tvx *= slow
    b.tvy = b.tvy * slow - gravity * dt
    b.tx += b.tvx * dt
    b.ty += b.tvy * dt
  }
  if (b.near) {
    // Elle vient vers l'œil
    b.r *= 1 + 0.5 * dt
  }
}

function move(b: Bit, dt: number, tide: TideState, gravity: number) {
  if (b.kind === KIND.ripple) {
    // Le rond flotte : il suit la surface
    b.y = surfaceAt(tide, b.x) - 0.012 - b.depth
  } else {
    fall(b, dt, gravity)
  }
}

const touches = (b: Bit, tide: TideState) =>
  b.kind === KIND.drop &&
  !b.near &&
  b.vy < 0 &&
  tide.level > 0 &&
  b.y < surfaceAt(tide, b.x) - 0.012 - b.depth

export function stepDrops(
  sim: DropSim,
  dt: number,
  tide: TideState,
  splash: Splash,
  view: { wide: number; share: number },
) {
  const { wide, share } = view
  while (
    sim.waves < splash.waves.length &&
    tide.pop > splash.waves[sim.waves]
  ) {
    burst(sim, splash, tide.bubble, share / splash.waves.length)
    if (sim.waves === 0) {
      heave(sim, splash, tide, wide, share)
    }
    sim.waves++
  }
  const moving = sim.bits
  sim.bits = []
  for (const b of moving) {
    b.age += dt
    move(b, dt, tide, splash.gravity)
    if (b.kind === KIND.strand && b.age >= b.life) {
      snap(sim, b)
    } else if (touches(b, tide)) {
      land(sim, b, surfaceAt(tide, b.x) - 0.012 - b.depth)
    } else if (
      b.age < b.life &&
      b.y > -0.15 &&
      abs(b.x) < wide / 2 + 0.3 &&
      sim.bits.length < LIMIT
    ) {
      sim.bits.push(b)
    }
  }
}

export const speedOf = (b: Bit) => hypot(b.vx, b.vy)
