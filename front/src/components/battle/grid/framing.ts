// Le cadrage du plateau : la caméra s'y règle, et le décor sait ce qu'il montre.

/** Étendue de la scène à l'écran, en unités monde : la caméra s'y ajuste. */
export const VIEW_W = 18.5
export const VIEW_H = 13
/** Rayon du socle de l'hexagone de rayon 3 : la vue de référence. */
const BASE_REACH = 8
/** Un petit plateau ne grossit pas au-delà : les cartes resteraient lisibles. */
const MAX_FIT = 1.2
/** Part de la hauteur dont le plateau remonte, pour dégager le bas de l'écran. */
const LIFT = 0.06

/** Où la caméra se tient et regarde. */
export const CAM_POS = [-20, 18, 20] as const
export const CAM_LOOK = [0, 1, 0] as const

/** Facteur de cadrage : sous 1 pour un grand plateau, au-dessus pour un petit. */
export const fitOf = (reach: number) => Math.min(MAX_FIT, BASE_REACH / reach)

/** Pixels par unité monde, et de combien de pixels le plateau remonte. */
export function frameOf(width: number, height: number, fit: number) {
  const base = Math.min(width / VIEW_W, height / VIEW_H) * fit
  // Un écran plus haut que le plateau ne laisse pas de vide en haut.
  const spare = Math.max(0, height - (VIEW_H / fit) * base)
  return { base, lift: height * LIFT + spare * 0.3 }
}

const [RISE, RUN] = (() => {
  const [x, y, z] = CAM_POS.map((v, i) => v - CAM_LOOK[i])
  const far = Math.hypot(x, y, z)
  return [y / far, Math.hypot(x, z) / far]
})()
/** Écrasement du sol vu par cette caméra plongeante. */
export const TILT = RISE
/** Ce qu'on garde hors champ : les ombres portées, et la secousse. */
const MARGIN = 3

/** Dit si un objet posé en (x, z), de cette hauteur, entre dans le cadre. */
export function framing(width: number, height: number, reach: number) {
  const { base, lift } = frameOf(width, height, fitOf(reach))
  const side = width / 2 / base + MARGIN
  const top = (height / 2 - lift) / base + MARGIN
  const bottom = (-height / 2 - lift) / base - MARGIN
  return (x: number, z: number, tall: number) => {
    const across = (x + z) * Math.SQRT1_2
    const up = (x - z) * Math.SQRT1_2 * RISE - CAM_LOOK[1] * RUN
    return Math.abs(across) < side && up < top && up + tall * RUN > bottom
  }
}
