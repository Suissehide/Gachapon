import { Color, type PerspectiveCamera } from 'three'

import type { CardRarity } from '../../../constants/card.constant.ts'
import { getRarityTone } from '../../shared/tcg-card/config.ts'

/** État vivant du chaudron : écrit par la page ou par la transmutation, lu à
 *  chaque image par tous les éléments de la scène. Jamais dans React. */
export type BrewState = {
  time: number
  /** Niveau du breuvage, 0 → 1. */
  fill: number
  /** Bouillonnement : bulles, vapeur, remous. */
  boil: number
  /** Angle cumulé du remous. */
  swirl: number
  /** Creux du tourbillon au centre de la surface. */
  sink: number
  /** Feu sous la marmite ; `tint` le fait virer à la teinte de la rareté. */
  fire: number
  tint: number
  /** Runes gravées allumées, 0 → 1. */
  runes: number
  /** Fonte changée en or, de bas en haut. */
  gold: number
  /** Marmite soulevée du foyer, et tremblement. */
  lift: number
  shake: number
  /** Lumière de la pièce, 1 → 0 quand la carte prend toute la place. */
  room: number
  /** Dernière éclaboussure : position, instant, force. */
  splash: { x: number; z: number; at: number; power: number }
  hex: Color
  light: Color
  dark: Color
}

export function createBrewState(rarity: CardRarity): BrewState {
  const tone = getRarityTone(rarity)
  return {
    time: Math.random() * 20,
    fill: 0,
    boil: 0,
    swirl: 0,
    sink: 0,
    fire: 0.55,
    tint: 0,
    runes: 0,
    gold: 0,
    lift: 0,
    shake: 0,
    room: 1,
    splash: { x: 0, z: 0, at: -10, power: 0 },
    hex: new Color(tone.hex),
    light: new Color(tone.light),
    dark: new Color(tone.dark),
  }
}

const target = new Color()
/** Le breuvage glisse vers la teinte de la rareté visée. */
export function tintToward(s: BrewState, rarity: CardRarity, k: number) {
  const tone = getRarityTone(rarity)
  s.hex.lerp(target.set(tone.hex), k)
  s.light.lerp(target.set(tone.light), k)
  s.dark.lerp(target.set(tone.dark), k)
}

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** Progression 0 → 1 de `t` entre deux instants. */
export const span = (t: number, from: number, to: number) =>
  clamp01((t - from) / (to - from))
export const smooth = (v: number) => v * v * (3 - 2 * v)
export const easeOut = (v: number) => 1 - (1 - v) ** 3
export const mix = (a: number, b: number, k: number) => a + (b - a) * k
/** Lissage exponentiel, indépendant du nombre d'images par seconde. */
export const ease = (from: number, to: number, speed: number, dt: number) =>
  mix(from, to, 1 - Math.exp(-speed * dt))
/** Hasard reproductible : le même indice donne toujours la même valeur. */
export const hash = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

// ── Cadrage ────────────────────────────────────────────────────────────────

/** Rectangle de l'écran (px) où tient la vue du chaudron. */
export type Frame = { x: number; y: number; w: number; h: number }

export const FOV = 30
const EYE = [0, 3.75, 7.1] as const
const LOOK = [0, 1.42, 0] as const

/**
 * Cale la caméra pour que la vue du chaudron occupe `frame` dans un canvas de
 * `width` × `height`. Même décor dans l'encart de la page et en plein écran :
 * la transmutation part exactement de l'image que le joueur avait sous les
 * yeux.
 */
export function frameCamera(
  camera: PerspectiveCamera,
  frame: Frame,
  width: number,
  height: number,
  roll = 0,
) {
  camera.position.set(...EYE)
  camera.up.set(0, 1, 0)
  camera.lookAt(...LOOK)
  camera.rotateZ(roll)
  camera.fov = FOV
  camera.aspect = frame.w / frame.h
  camera.near = 0.1
  camera.far = 40
  camera.setViewOffset(frame.w, frame.h, -frame.x, -frame.y, width, height)
  camera.updateMatrixWorld()
}

/** Marmite : hauteur du fond au-dessus du sol, et niveau du breuvage. */
export const POT_Y = 0.36
export const brewLevel = (fill: number) => 0.84 + 0.34 * fill
/** Point d'où tout jaillit : le centre de la surface, en coordonnées monde. */
export const mouthY = (s: BrewState) => POT_Y + s.lift + brewLevel(s.fill)
