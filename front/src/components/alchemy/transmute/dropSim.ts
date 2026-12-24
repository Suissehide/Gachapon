import type { Splash } from './acts.ts'
import type { TideState } from './Tide.tsx'

// Gouttes de l'éclatement, simulées une par une dans le repère du breuvage :
// unité la hauteur de l'écran, origine en bas au milieu.

export const KIND = { drop: 0, ripple: 1 } as const

export type Bit = {
  kind: (typeof KIND)[keyof typeof KIND]
  x: number
  y: number
  vx: number
  vy: number
  r: number
  seed: number
  age: number
  life: number
  /** Part de la gravité qu'elle subit : la brume flotte, l'éclaboussure tombe. */
  weight: number
  /** Vers l'œil : elle grossit de cette part par seconde. */
  rush: number
  /** Passe tout près de l'œil : floue, et jamais dans le breuvage. */
  near: boolean
  /** Profondeur où elle touche la surface, vue un peu d'en haut. */
  depth: number
}

/** Rectangle à laisser lisible : la carte, ou la rangée d'un lot. */
export type Shield = { y: number; halfW: number; halfH: number }

const LIMIT = 1600
export const MAX_BITS = LIMIT

const { random, PI, sin, cos, exp, abs, min, hypot } = Math
const between = (a: number, b: number) => a + random() * (b - a)
/** Écart en cloche, de -1 à 1 environ. */
const bell = () => (random() + random() + random()) / 1.5 - 1

const make = (o: Partial<Bit>): Bit => ({
  kind: KIND.drop,
  x: 0,
  y: 0,
  vx: 0,
  vy: 0,
  r: 0.01,
  seed: random(),
  age: 0,
  life: 9,
  weight: 1,
  rush: 0,
  near: false,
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
    const a = grouped ? jet.a + bell() * 0.45 : random() * PI * 2
    const v = speed * (grouped ? jet.power : between(0.6, 1))
    const aim = a + bell() * loose
    const ring = bubble.z * between(0.88, 1.06)
    return {
      x: bubble.x + cos(a) * ring,
      y: bubble.y + sin(a) * ring,
      vx: cos(aim) * v,
      vy: sin(aim) * v + 0.12,
    }
  }
  const n = (count: number) => Math.round(count * share)
  for (let i = 0; i < n(splash.mist); i++) {
    sim.bits.push(
      make({
        ...launch(between(0.6, 7.5), 0.7),
        r: between(0.0011, 0.0028),
        life: between(0.3, 1.1),
        weight: between(0, 0.12),
      }),
    )
  }
  for (let i = 0; i < n(splash.drops); i++) {
    // Beaucoup de très fines, quelques moyennes
    const k = random() ** 3.4
    // Une petite part retombe en cloche ; le reste s'évapore dans son élan
    const heavy = random() < 0.1
    sim.bits.push(
      make({
        ...launch(0.5 + 5.2 * random() ** 1.3, 0.55),
        r: (0.0024 + 0.0105 * k) * splash.size,
        life: heavy ? 3 : between(0.4, 1.25),
        weight: heavy ? between(0.45, 0.8) : between(0.08, 0.26),
        rush: random() < 0.35 ? between(0.4, 1.8) : 0,
      }),
    )
  }
  for (let i = 0; i < n(splash.near); i++) {
    sim.bits.push(
      make({
        ...launch(between(1.4, 3.6), 0.6),
        r: between(0.007, 0.013) * splash.size,
        life: between(0.4, 0.8),
        weight: 0.1,
        rush: between(1.6, 3),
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
    // En éventail, chacune sous son angle
    const lean = Math.sign(x - tide.bubble.x) * between(0.1, 1.1)
    const v = between(0.8, 3.4)
    sim.bits.push(
      make({
        x,
        y,
        vx: sin(lean) * v,
        vy: cos(lean) * v,
        r: (0.0022 + 0.009 * random() ** 2.6) * splash.size,
        life: between(0.5, 1.5),
        weight: between(0.25, 0.7),
      }),
    )
  }
}

/** Une goutte rentre dans le breuvage : un rond, et des gouttelettes. */
function land(sim: DropSim, b: Bit, y: number) {
  // Une goutte née sous la surface ne fait pas de rond
  if (b.r < 0.0045 || b.age < 0.05) {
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
  const rebound = b.r > 0.007 ? 2 + Math.floor(random() * 3) : 0
  for (let i = 0; i < rebound; i++) {
    sim.bits.push(
      make({
        x: b.x + bell() * b.r,
        y: y + 0.004,
        vx: b.vx * 0.15 + bell() * 0.32,
        vy: between(0.35, 0.8) * min(1, 0.5 + b.r * 45),
        r: b.r * between(0.2, 0.4),
        life: between(0.3, 0.6),
        depth: b.depth,
      }),
    )
  }
}

/** Freinage de l'air, remous, puis gravité. */
function fall(b: Bit, dt: number, gravity: number) {
  const slow = exp(-dt * min(3.6, 0.8 + 0.0032 / b.r))
  // Les remous courbent la course des plus fines
  const swirl = min(2.2, 0.006 / b.r) * dt
  const turn = b.seed * 40 + b.age * 5
  b.vx = b.vx * slow + sin(b.y * 11 + turn) * swirl
  b.vy = b.vy * slow + cos(b.x * 11 + turn) * swirl - gravity * b.weight * dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  b.r *= 1 + b.rush * dt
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
    if (touches(b, tide)) {
      land(sim, b, surfaceAt(tide, b.x) - 0.012 - b.depth)
    } else if (
      b.age < b.life &&
      b.y > -0.15 &&
      b.y < 1.3 &&
      abs(b.x) < wide / 2 + 0.3 &&
      sim.bits.length < LIMIT
    ) {
      sim.bits.push(b)
    }
  }
}

export const speedOf = (b: Bit) => hypot(b.vx, b.vy)
