// Met en scène un pas de temps du combat : chaque coup du journal devient un
// geste, un trait, un impact, dans cet ordre et sans jamais retarder la suite.
import { ELEMENT_COLOR } from '../../../../constants/card.constant.ts'
import type {
  Affliction,
  Cell,
  Fighter,
  FxEvent,
  Hit,
  TickFx,
} from '../replay.ts'
import { hexDist } from '../replay.ts'
import { type Point, passesOver } from '../sceneMath.ts'
import { type Effect, HEART, lookOf } from './EffectView.tsx'
import { CONTACT, type Gesture, gestureOf, timingOf } from './motion.ts'
import type { Burst, LookId } from './particles.tsx'

/** Retard d'allumage d'une case de zone, par case de distance au lanceur. */
const ZONE_WAVE = 0.07
/** Durée de l'arc d'un bond, en secondes. */
export const LEAP_SEC = 0.7
/** Écart entre deux cartes au contact. */
const CLEARANCE = 1

const HEAL_COLOR = '#10b981'
export const SHIELD_COLOR = '#0ea5e9'
const HIT_COLOR = '#f43f5e'
const BLAST_COLOR = '#f97316'
const ARRIVAL_COLOR = '#a855f7'
const DUST_COLOR = '#d6c7a8'
/** Statuts : vert pour un bonus, violet pour un malus, gris pour un statut repoussé. */
export const BUFF_COLOR = '#059669'
export const DEBUFF_COLOR = '#7c3aed'
export const RESIST_COLOR = '#64748b'

/** Les statuts qui servent leur porteur ; les autres sont des malus. */
export const BUFFS = new Set([
  'ATK_UP',
  'DEF_UP',
  'SPD_UP',
  'IMMUNITY',
  'INVINCIBLE',
  'ENDURE',
  'REGEN',
  'COUNTER',
  'REFLECT',
  'SHIELD',
])
export const statusColor = (status: string) =>
  BUFFS.has(status) ? BUFF_COLOR : DEBUFF_COLOR
export const elementColor = (f: Fighter) =>
  f.element ? ELEMENT_COLOR[f.element] : '#f59e0b'

/** Ce que joue une carte : muté hors React, lu à chaque image. */
export type Anim = {
  gesture: Gesture
  attackAt: number
  attackDur: number
  dirX: number
  dirZ: number
  /** Chemin jusqu'au contact, en mêlée. */
  reach: number
  hitAt: number
  /** Force du recul, et sa direction. */
  hitForce: number
  hitX: number
  hitZ: number
  absorbAt: number
  /** Statut reçu : la carte prend brièvement sa teinte. */
  statusAt: number
  statusGood: boolean
  cast: number
  /** Début de l'incantation en cours. */
  castAt: number
  /** Instant où la carte éclate ; 0 tant qu'elle vit. */
  deadAt: number
  phase: number
  /** Bond : la carte décrit un grand arc jusqu'à sa case d'arrivée. */
  leapAt: number
  /** Poussée, attraction : la carte glisse au sol, sans saut de pion. */
  shoveAt: number
  /** Entrée en jeu d'une invocation : la carte grandit depuis le sol. */
  bornAt: number
}

const newAnim = (): Anim => ({
  gesture: 'cleave',
  attackAt: -10,
  attackDur: 0.4,
  dirX: 0,
  dirZ: 0,
  reach: 0,
  hitAt: -10,
  hitForce: 0,
  hitX: 0,
  hitZ: 0,
  absorbAt: -10,
  statusAt: -10,
  statusGood: false,
  cast: 0,
  castAt: -10,
  deadAt: 0,
  phase: Math.random() * 6,
  leapAt: -10,
  shoveAt: -10,
  bornAt: -10,
})

export function getAnim(anims: Map<string, Anim>, id: string): Anim {
  let anim = anims.get(id)
  if (!anim) {
    anim = newAnim()
    anims.set(id, anim)
  }
  return anim
}

export type FloatFx = FxEvent & { id: number; slot: number; delayMs: number }
/** Annonce d'un statut : `stack` range les annonces simultanées d'une unité. */
export type TagFx = Affliction & {
  id: number
  stack: number
  delayMs: number
  durMs: number
}

type Stage = {
  fx: TickFx
  now: number
  tickMs: number
  fighters: Fighter[]
  rocks: Point[]
  spotOf: (at: Cell) => Point
  animOf: (id: string) => Anim
  add: (effect: Omit<Effect, 'id'>) => void
  burst: (burst: Burst) => void
  shake: (at: number, force: number) => void
}

/**
 * Joue les effets d'un pas de temps. Rend, par unité, le retard en secondes
 * auquel le coup l'atteint : nombres, jauges et chute l'attendent.
 */
export function choreograph(stage: Stage): Record<string, number> {
  const { fx, now, tickMs, fighters, rocks, spotOf, animOf } = stage
  const { add, burst, shake } = stage
  const timing = timingOf(tickMs)
  const byId = (id: string) => fighters.find((f) => f.id === id)
  const delays: Record<string, number> = {}

  const impact = (
    to: Point,
    look: LookId,
    color: string,
    at: number,
    force: number,
    toward?: readonly [number, number],
  ) => {
    add({
      kind: 'flash',
      from: to,
      to,
      color,
      at,
      dur: 0.17,
      size: 0.55 + force * 0.5,
      roll: Math.random() * 6,
    })
    burst({
      look,
      at: [to[0], HEART, to[1]],
      n: Math.round(8 + force * 16),
      speed: 2.6 + force * 2.4,
      start: at,
      toward,
    })
  }

  const strike = (hit: Hit) => {
    const from = byId(hit.from)
    const to = byId(hit.to)
    if (!(from && to)) {
      return
    }
    const a = spotOf(from)
    const b = spotOf(to)
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const dir = [(b[0] - a[0]) / len, (b[1] - a[1]) / len] as const
    const look = lookOf(from.element)
    const color = elementColor(from)
    const victim = animOf(to.id)
    if (hit.ult) {
      const at = now + timing.chant + timing.fall
      delays[to.id] = timing.chant + timing.fall
      if (from.side === to.side) {
        // Un sort sur un allié le rejoint sans le frapper.
        add({
          kind: 'orb',
          from: a,
          to: b,
          color,
          look,
          at: now + timing.chant,
          dur: timing.fall,
          size: 0.17,
        })
        return
      }
      smite(from, b, now + timing.chant, timing.fall)
      Object.assign(victim, { hitForce: 1.5, hitX: dir[0], hitZ: dir[1] })
      impact(b, look, color, at, 1.1)
      shake(at, 1)
      return
    }
    const gesture = gestureOf(from.archetype, hit.ranged)
    const contact = timing.attack * CONTACT
    Object.assign(animOf(from.id), {
      gesture,
      attackAt: now,
      attackDur: timing.attack,
      dirX: dir[0],
      dirZ: dir[1],
      reach: hit.ranged ? 0 : Math.max(0.2, len - CLEARANCE),
    })
    const delay = contact + (hit.ranged ? timing.flight : 0)
    delays[to.id] = delay
    const at = now + delay
    Object.assign(victim, {
      hitForce: gesture === 'slam' ? 1.2 : 0.8,
      hitX: dir[0],
      hitZ: dir[1],
    })
    if (hit.ranged) {
      add({
        kind: gesture === 'shoot' ? 'arrow' : 'orb',
        from: a,
        to: b,
        color,
        look,
        at: now + contact,
        dur: timing.flight,
        size: 0.16,
        high: passesOver(a, b, rocks),
      })
      impact(b, look, color, at, 0.25, dir)
      return
    }
    // La lame balaie du côté d'où vient le coup, vu de la caméra.
    const facing = dir[0] + dir[1] >= 0 ? 0 : Math.PI
    if (gesture === 'slam') {
      add({
        kind: 'ring',
        from: b,
        to: b,
        color: DUST_COLOR,
        at,
        dur: 0.45,
        size: 1.25,
      })
      burst({
        look: 'EARTH',
        at: [b[0], 0.25, b[1]],
        n: 10,
        speed: 3,
        up: 0.45,
        spread: 0.7,
        start: at,
        size: 0.8,
      })
      impact(b, look, color, at, 0.5, dir)
      return
    }
    const cuts = gesture === 'flurry' ? [0.6, -0.7] : [0.25]
    cuts.forEach((roll, i) => {
      add({
        kind: 'slash',
        from: a,
        to: b,
        color,
        at: at - 0.05 + i * timing.attack * 0.16,
        dur: Math.max(0.2, timing.attack * 0.5),
        size: gesture === 'flurry' ? 1.05 : 1.3,
        roll: facing + roll,
      })
    })
    impact(b, look, color, at, gesture === 'flurry' ? 0.2 : 0.3, dir)
  }

  /** Ce qui s'abat sur la cible d'un sort : à chaque élément le sien. */
  const smite = (from: Fighter, to: Point, start: number, fall: number) => {
    const color = elementColor(from)
    const look = lookOf(from.element)
    const base = { from: spotOf(from), to, color, look }
    const at = start + fall
    if (from.element === 'FIRE' || from.element === 'EARTH') {
      add({ ...base, kind: 'meteor', at: start, dur: fall, size: 0.44 })
      add({ ...base, kind: 'ring', at, dur: 0.55, size: 1.9 })
      return
    }
    if (from.element === 'DARK') {
      // Le vide aspire, puis relâche.
      for (let i = 0; i < 3; i++) {
        add({
          ...base,
          kind: 'orb',
          from: [
            to[0] + Math.cos(i * 2.1) * 2.6,
            to[1] + Math.sin(i * 2.1) * 2.6,
          ],
          at: start,
          dur: fall,
          size: 0.2,
        })
      }
      add({ ...base, kind: 'column', at: at - 0.05, dur: 0.6, size: 1.05 })
      add({ ...base, kind: 'ring', at, dur: 0.5, size: 1.7 })
      return
    }
    if (!from.element) {
      add({ ...base, kind: 'orb', at: start, dur: fall, size: 0.3 })
      add({ ...base, kind: 'ring', at, dur: 0.5, size: 1.7 })
      return
    }
    // Eau, nature, lumière : une colonne jaillit ou descend sur la case.
    add({ ...base, kind: 'column', at: at - fall * 0.4, dur: 0.85, size: 1.1 })
    add({ ...base, kind: 'ring', at, dur: 0.55, size: 1.8 })
    burst({
      look,
      at: [to[0], 0.4, to[1]],
      n: 16,
      speed: 5,
      up: 1.5,
      spread: 0.6,
      start: at,
      life: 1.2,
    })
  }

  // L'incantation : un cercle au sol, l'énergie qui monte vers la carte.
  if (fx.ult) {
    const at = spotOf(fx.ult)
    const color = elementColor(fx.ult)
    const base = { from: at, to: at, color }
    const span = timing.chant + timing.fall
    animOf(fx.ult.id).castAt = now
    add({ ...base, kind: 'rune', at: now, dur: span * 1.25, size: 1.65 })
    add({ ...base, kind: 'ring', at: now + timing.chant, dur: 0.5, size: 2.3 })
    for (let i = 0; i < 4; i++) {
      burst({
        look: lookOf(fx.ult.element),
        at: [at[0], 0.3, at[1]],
        n: 5,
        speed: 2.4,
        up: 1.7,
        spread: 1.15,
        start: now + (i / 4) * timing.chant,
      })
    }
  }

  for (const hit of fx.hits) {
    strike(hit)
  }

  // Sorts de zone : les cases couvertes s'allument à la couleur du lanceur.
  for (const zone of fx.zones) {
    const caster = byId(zone.caster)
    for (const cell of zone.cells) {
      const to = spotOf(cell)
      add({
        kind: 'zone',
        from: to,
        to,
        color: caster ? elementColor(caster) : HIT_COLOR,
        // La zone part du lanceur : chaque case s'allume à son tour, de la
        // plus proche à la plus lointaine.
        at:
          now +
          timing.chant * 0.5 +
          (caster ? hexDist(caster, cell) * ZONE_WAVE : 0),
        dur: 0.95,
        size: 1,
      })
    }
  }

  // Un déplacement forcé attend le sort qui le cause.
  const after = fx.ult ? timing.chant + timing.fall : 0
  for (const shove of fx.shoves) {
    const moved = byId(shove.id)
    if (!moved) {
      continue
    }
    const to = spotOf(moved)
    const anim = animOf(moved.id)
    // Un échange de places n'a pas de trajet : en arc, comme un bond, pour
    // passer au-dessus d'un rocher plutôt qu'au travers.
    if (shove.kind === 'LEAP' || shove.kind === 'SWAP') {
      anim.leapAt = now
      // L'onde part quand la carte retombe.
      const at = now + LEAP_SEC * 0.8
      add({
        kind: 'ring',
        from: to,
        to,
        color: elementColor(moved),
        at,
        dur: 0.5,
        size: 1.5,
      })
      burst({
        look: 'EARTH',
        at: [to[0], 0.25, to[1]],
        n: 9,
        speed: 2.8,
        up: 0.4,
        spread: 0.6,
        start: at,
        size: 0.75,
      })
    } else {
      anim.shoveAt = now
      anim.hitAt = now + after
      add({
        kind: 'ring',
        from: to,
        to,
        color: DUST_COLOR,
        at: now + 0.15,
        dur: 0.5,
        size: 1.1,
      })
      burst({
        look: 'EARTH',
        at: [to[0], 0.25, to[1]],
        n: 8,
        speed: 2,
        up: 0.35,
        spread: 0.5,
        start: now + 0.1,
        size: 0.7,
      })
    }
  }
  for (const id of fx.arrivals) {
    const arrived = byId(id)
    if (!arrived) {
      continue
    }
    const to = spotOf(arrived)
    const anim = animOf(id)
    anim.bornAt = now
    anim.deadAt = 0
    const base = { from: to, to, color: ARRIVAL_COLOR, at: now }
    add({ ...base, kind: 'rune', dur: 0.95, size: 1.25 })
    add({ ...base, kind: 'column', dur: 0.8, size: 0.95 })
    add({ ...base, kind: 'ring', dur: 0.7, size: 1.6 })
  }
  for (const id of fx.blasts) {
    const target = byId(id)
    if (!target) {
      continue
    }
    const to = spotOf(target)
    add({
      kind: 'ring',
      from: to,
      to,
      color: BLAST_COLOR,
      at: now,
      dur: 0.6,
      size: 2.4,
    })
    impact(to, 'FIRE', BLAST_COLOR, now, 1.2)
    shake(now, 0.8)
  }

  for (const ev of fx.events) {
    const target = byId(ev.target)
    if (!target) {
      continue
    }
    const at = now + (delays[ev.target] ?? 0.1)
    const spot = spotOf(target)
    const base = { from: spot, to: spot, at }
    if (ev.kind === 'damage') {
      const anim = animOf(ev.target)
      anim.hitAt = at
      // Un dégât sans coup, poison ou brûlure : la carte tressaille à peine.
      if (delays[ev.target] === undefined) {
        anim.hitForce = 0.25
        burst({
          look: 'DARK',
          at: [spot[0], HEART, spot[1]],
          n: 5,
          speed: 1.2,
          start: at,
          size: 0.8,
        })
      }
      if (ev.crit) {
        anim.hitForce *= 1.35
        add({ ...base, kind: 'ring', color: HIT_COLOR, dur: 0.4, size: 1.3 })
        shake(at, 0.35)
      }
    } else if (ev.kind === 'absorb') {
      animOf(ev.target).absorbAt = at
      burst({
        look: 'WARD',
        at: [spot[0], HEART, spot[1]],
        n: target.shield > 0 ? 6 : 26,
        speed: target.shield > 0 ? 2 : 4,
        spread: 0.8,
        start: at,
      })
    } else if (ev.kind === 'heal') {
      burst({
        look: 'HEAL',
        at: [spot[0], 0.6, spot[1]],
        n: ev.big ? 14 : 5,
        speed: 1.1,
        up: 1.2,
        spread: 0.75,
        start: at,
      })
      if (ev.big) {
        add({
          ...base,
          kind: 'column',
          color: HEAL_COLOR,
          dur: 0.8,
          size: 0.95,
        })
      }
      add({
        ...base,
        kind: 'rise',
        color: HEAL_COLOR,
        dur: 0.8,
        size: ev.big ? 1.4 : 0.9,
      })
    } else {
      animOf(ev.target).absorbAt = at
      add({ ...base, kind: 'rise', color: SHIELD_COLOR, dur: 0.8, size: 1.5 })
    }
  }

  // Une carte ne se brise qu'une fois le coup reçu.
  for (const f of fighters) {
    const anim = animOf(f.id)
    if (!f.alive && !anim.deadAt) {
      const at = now + (delays[f.id] ?? 0.1) + 0.1
      anim.deadAt = at
      const spot = spotOf(f)
      burst({
        look: lookOf(f.element),
        at: [spot[0], HEART, spot[1]],
        n: 18,
        speed: 3,
        up: 0.9,
        spread: 0.5,
        start: at,
      })
    }
    if (f.alive) {
      anim.deadAt = 0
    }
  }
  return delays
}

/**
 * Ce que le sol montre d'un statut : un bonus monte en colonne, un malus
 * s'étale en onde, un statut repoussé ne laisse qu'une petite onde grise.
 */
export function statusGround(
  af: Affliction,
  at: Point,
  start: number,
): Omit<Effect, 'id'> {
  const lands = !af.resisted
  return {
    kind: lands && BUFFS.has(af.status) ? 'rise' : 'ring',
    from: at,
    to: at,
    color: lands ? statusColor(af.status) : RESIST_COLOR,
    at: start,
    dur: 0.7,
    size: lands ? 1.35 : 0.9,
  }
}
