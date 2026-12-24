// L'ascension d'une tour : où se tient chaque palier, et la caméra qui monte.
// Les étiquettes HTML se posent sur les paliers par le même calcul.
//
// Repère de la tour : x vers la droite de l'écran, y vers le haut, z vers la
// caméra. Le groupe qui la porte est tourné de `FACING`.
import { CAM_LOOK, TILT } from '../battle/grid/framing.ts'
import type { Spot } from '../battle/grid/scenery/terrain.ts'

/** Tourne la façade de la tour vers la caméra. */
export const FACING = -Math.PI / 4
/** Ce qu'une unité de hauteur prend à l'écran. */
const RISE = Math.sqrt(1 - TILT ** 2)

/** Rayon du corps de la tour, et celui du cercle des paliers. */
export const RADIUS = 2.6
export const LEDGE = 3.72
/** Écart de chaque palier avec l'axe de la façade. */
export const SWING = 0.84
/** Hauteur du premier palier, puis d'un étage. */
export const FIRST = 1.2
export const STEP = 1.75
/** Dessus d'une case, posée sur son palier. */
const TILE = 0.13
/** Ce que le toit ajoute au-dessus du dernier palier. */
export const CROWN = 6.2

/** Le parvis : l'hexagone de cases que la tour occupe au sol. */
export const YARD: Spot[] = (() => {
  const spots: Spot[] = []
  for (let q = -2; q <= 2; q++) {
    for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) {
      spots.push([1.5 * q, Math.sqrt(3) * (r + q / 2)])
    }
  }
  return spots
})()
export const YARD_REACH = 5.6

export type Landing = {
  /** Angle autour de la tour : négatif à gauche. */
  angle: number
  /** Hauteur du palier. */
  y: number
}

/** Les paliers, du premier au dernier : un coup à gauche, un coup à droite. */
export const landings = (count: number): Landing[] =>
  Array.from({ length: count }, (_, i) => ({
    angle: i % 2 ? SWING : -SWING,
    y: FIRST + i * STEP,
  }))

export type ClimbLayout = {
  /** Hauteur de tout le parcours, en pixels. */
  height: number
  zoom: number
  /** Le pied de la tour, compté depuis le haut du parcours. */
  ground: number
  /** Dessus de chaque palier, dans le parcours. */
  spots: { x: number; y: number }[]
}

export function climbLayout(
  width: number,
  height: number,
  count: number,
): ClimbLayout {
  const narrow = width < 640
  const zoom = narrow
    ? Math.max(36, width / 9.4)
    : Math.max(46, Math.min(width / 14, height / 11.6))
  const steps = landings(count)
  const top = steps[count - 1]?.y ?? FIRST
  // Un point de la tour à l'écran : sa hauteur, et son avancée vers la caméra.
  const up = (y: number, z: number) => (y * RISE - z * TILT) * zoom
  const above = up(top + CROWN, 0) + 70
  const below = Math.max(230, height * 0.32)
  const total = Math.max(height, above + below)
  const ground = total - below
  return {
    height: total,
    zoom,
    ground,
    spots: steps.map(({ angle, y }) => ({
      x: width / 2 + Math.sin(angle) * LEDGE * zoom,
      y: ground - up(y + TILE, Math.cos(angle) * LEDGE),
    })),
  }
}

/**
 * Décalage de la caméra, en unités, pour que le haut de la vue tombe à
 * `scroll` pixels du haut du parcours.
 */
export const cameraLift = (
  { ground, zoom }: ClimbLayout,
  scroll: number,
  height: number,
): number => (ground - scroll - height / 2) / zoom - CAM_LOOK[1] * RISE

/** Où se placer dans le parcours pour voir ce palier, sous le milieu. */
export const scrollTo = (
  { spots, height }: ClimbLayout,
  floor: number,
  view: number,
): number =>
  Math.min(
    height - view,
    Math.max(0, (spots[floor]?.y ?? height) - view * 0.58),
  )
