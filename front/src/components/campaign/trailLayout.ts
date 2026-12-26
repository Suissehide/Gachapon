// Le sentier d'un chapitre : dix cases dans le décor, et la caméra qui les
// cadre. Les étiquettes HTML se posent dessus par le même calcul.
import { CAM_LOOK, CAM_POS, TILT } from '../battle/grid/framing.ts'
import type { Spot } from '../battle/grid/scenery/terrain.ts'

/** Ce qu'une unité de hauteur prend à l'écran. */
const RISE = Math.sqrt(1 - TILT ** 2)
/** Dessus d'une case. */
const TOP = 0.13
/** En dessous de cette largeur, le sentier monte au lieu de traverser. */
const PORTRAIT = 900

type Trail = {
  /** Cases, de la première au boss : [travers, fond]. */
  steps: readonly (readonly [number, number])[]
  /** Les mêmes dans la scène. */
  land: Spot[]
  /** Rayon donné au décor : il se sème plus loin sur un écran haut. */
  reach: number
}

const trailOf = (steps: Trail['steps'], reach: number): Trail => ({
  steps,
  land: steps.map(([u, d]) => [(u + d) * Math.SQRT1_2, (u - d) * Math.SQRT1_2]),
  reach,
})
const ten = Array.from({ length: 10 }, (_, i) => i)
const ACROSS = trailOf(
  ten.map((i) => [
    -9.1 + i * 2.02,
    -3.6 + Math.sin(i * 0.95 + 0.3) * 2.1 + i * 0.18,
  ]),
  10,
)
const CLIMB_STEP = 2.6
const UPWARD = trailOf(
  ten.map((i) => [i % 2 ? 1.75 : -1.75, (i - 5) * CLIMB_STEP]),
  16,
)

export type TrailLayout = Trail & {
  portrait: boolean
  height: number
  /** Pixels par unité, et décalage de la caméra vers le haut, en pixels. */
  zoom: number
  lift: number
  /** Dessus de chaque case à l'écran. */
  spots: { x: number; y: number }[]
}

export function trailLayout(width: number, height: number): TrailLayout {
  const portrait = width < PORTRAIT
  const trail = portrait ? UPWARD : ACROSS
  const depth = 9 * CLIMB_STEP * TILT
  // Bandes gardées pour l'en-tête et la première étiquette, puis l'équipe.
  const [above, below] = [172, 128]
  const zoom = portrait
    ? Math.max(42, Math.min(width / 8.6, (height - above - below) / depth))
    : Math.max(44, Math.min(width / 21.5, height / 12.5))
  const tall = portrait
    ? Math.max(height, depth * zoom + above + below)
    : height
  // Sans décalage, le point que vise la caméra tombe au centre.
  const middle = (d: number) =>
    tall / 2 - (d * TILT + (TOP - CAM_LOOK[1]) * RISE) * zoom
  const [d, target] = portrait
    ? [trail.steps[0][1], tall - below]
    : [-2.8, tall * 0.62]
  const lift = target - middle(d)
  return {
    ...trail,
    portrait,
    height: tall,
    zoom,
    lift,
    spots: trail.steps.map(([u, at]) => ({
      x: width / 2 + u * zoom,
      y: middle(at) + lift,
    })),
  }
}

/** Reculée pour que le sol au bas d'un écran haut reste devant elle. */
export const TRAIL_BACK = 40
export const TRAIL_EYE = CAM_POS
