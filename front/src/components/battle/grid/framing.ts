// Le cadrage du plateau : la caméra s'y règle, et le décor sait ce qu'il montre.

/** Étendue de la scène à l'écran, en unités monde : la caméra s'y ajuste.
    La largeur ne compte que sur un écran étroit (téléphone debout) : le plus
    large des plateaux en occupe 14, et chaque pixel de marge y coûte cher. */
export const VIEW_W = 15.2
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

/** Ce que montre une caméra, en unités autour du point visé. */
export type View = { side: number; bottom: number; top: number }

/** La vue d'une caméra remontée de `lift` pixels, à `zoom` pixels par unité. */
export const viewOf = (
  width: number,
  height: number,
  zoom: number,
  lift: number,
): View => ({
  side: width / 2 / zoom,
  bottom: (lift - height / 2) / zoom,
  top: (lift + height / 2) / zoom,
})

/** La vue du plateau : le terrain y tient en entier. */
export function boardView(width: number, height: number, reach: number): View {
  const { base, lift } = frameOf(width, height, fitOf(reach))
  return viewOf(width, height, base, -lift)
}

/** Où un objet posé en (x, z) a son sommet à l'écran, en unités. */
export const crestOf = (x: number, z: number, tall: number) =>
  (x - z) * Math.SQRT1_2 * RISE + (tall - CAM_LOOK[1]) * RUN

/** Dit si un objet posé en (x, z), de cette hauteur, entre dans cette vue. */
export function framing(view: View) {
  const side = view.side + MARGIN
  const top = view.top + MARGIN
  const bottom = view.bottom - MARGIN
  return (x: number, z: number, tall: number) => {
    const across = (x + z) * Math.SQRT1_2
    return (
      Math.abs(across) < side &&
      crestOf(x, z, 0) < top &&
      crestOf(x, z, tall) > bottom
    )
  }
}
