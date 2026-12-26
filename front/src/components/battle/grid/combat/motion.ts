// Les gestes d'une carte : des fonctions pures de l'avancement, sans état.
import type { CardArchetype } from '../../../../constants/card.constant.ts'

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Une bosse : 0 aux deux bouts, 1 au milieu. */
const bump = (a: number, b: number, v: number) =>
  v <= a || v >= b ? 0 : Math.sin(((v - a) / (b - a)) * Math.PI)

export type Gesture = 'cleave' | 'slam' | 'flurry' | 'shoot' | 'cast' | 'bless'

export type GesturePose = {
  /** Part du chemin parcourue vers la cible : 1 au contact. */
  along: number
  /** Recul ou avancée, en unités du plateau, en plus du chemin. */
  push: number
  lift: number
  /** Penchée vers la cible (positif) ou en arrière. */
  lean: number
  /** Tour sur elle-même, en radians. */
  spin: number
  /** Écrasement : positif, plus large et plus basse. */
  squash: number
}

/** Part du geste écoulée quand le coup porte, ou quand le tir part. */
export const CONTACT = 0.4

/** Le geste d'une attaque, selon l'archétype et la distance. */
export function gestureOf(archetype: CardArchetype, ranged: boolean): Gesture {
  if (ranged) {
    if (archetype === 'SUPPORT') {
      return 'bless'
    }
    return archetype === 'MAGE' ? 'cast' : 'shoot'
  }
  if (archetype === 'TANK') {
    return 'slam'
  }
  return archetype === 'ASSASSIN' ? 'flurry' : 'cleave'
}

/** L'élan, le coup, le retour : la même phrase pour tous, à chacun son accent. */
export function gesturePose(gesture: Gesture, u: number): GesturePose {
  const wind = smooth(0, CONTACT * 0.55, u) * (1 - smooth(0.22, CONTACT, u))
  const hit = smooth(0.24, CONTACT, u)
  const back = smooth(0.56, 1, u)
  const out = hit * (1 - back)
  switch (gesture) {
    case 'slam':
      return {
        along: smooth(0.05, CONTACT, u) * (1 - back),
        push: -0.12 * wind,
        // Elle monte haut, puis s'abat de tout son poids.
        lift:
          0.95 * smooth(0, 0.24, u) * (1 - smooth(0.29, CONTACT, u)) +
          0.3 * bump(0.58, 1, u),
        lean: -0.45 * wind + 0.5 * out,
        spin: 0,
        squash: 0.24 * bump(CONTACT - 0.02, 0.6, u),
      }
    case 'flurry':
      return {
        along: smooth(0.16, CONTACT - 0.06, u) * (1 - back),
        push: -0.3 * wind,
        lift: 0.5 * bump(0.56, 1, u),
        lean: -0.2 * wind + 0.4 * out,
        spin: Math.PI * 2 * smooth(0.28, 0.66, u),
        squash: -0.08 * bump(0.16, 0.5, u),
      }
    case 'shoot':
      return {
        along: 0,
        push: -0.3 * wind + 0.14 * bump(0.34, 0.75, u),
        lift: 0,
        lean: -0.3 * wind + 0.2 * bump(0.34, 0.8, u),
        spin: 0,
        squash: 0,
      }
    case 'cast':
      return {
        along: 0,
        push: 0,
        lift: 0.42 * smooth(0, 0.3, u) * (1 - smooth(0.45, 1, u)),
        lean: -0.32 * wind + 0.34 * bump(0.32, 0.8, u),
        spin: 0,
        squash: 0,
      }
    case 'bless':
      return {
        along: 0,
        push: 0,
        lift: 0.3 * bump(0, 0.95, u),
        lean: 0,
        spin: Math.PI * 2 * smooth(0.08, 0.72, u),
        squash: 0,
      }
    default:
      return {
        along: out,
        push: -0.28 * wind,
        lift: 0.22 * bump(0.56, 1, u),
        lean: -0.38 * wind + 0.46 * out,
        spin: 0,
        squash: 0,
      }
  }
}

/** Le coup encaissé : un recul sec, puis un retour amorti. 0 à 1. */
export const recoil = (u: number) =>
  u < 0 || u > 1 ? 0 : smooth(0, 0.12, u) * (1 - smooth(0.2, 1, u))

export type Timing = {
  /** Durée du geste d'une attaque, en secondes. */
  attack: number
  /** Vol d'un tir. */
  flight: number
  /** Incantation d'un sort, avant qu'il parte. */
  chant: number
  /** Chute d'un sort sur sa cible. */
  fall: number
}

/** Les durées, pour un pas de temps donné : tout accélère avec la lecture. */
export function timingOf(tickMs: number): Timing {
  const pace = tickMs / 250
  // L'annonce d'un sort arrête la lecture : le sort tient dedans.
  const hold = Math.max(0.45, 0.9 * pace)
  return {
    attack: Math.max(0.26, 0.56 * pace),
    flight: Math.max(0.12, 0.24 * pace),
    chant: hold * 0.6,
    fall: hold * 0.28,
  }
}
