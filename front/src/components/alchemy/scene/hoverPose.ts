/** Cartes montrées au-dessus du chaudron. */
export const SHOWN = 5

/** Taille des cartes suspendues : l'écart de `hoverPose` les garde disjointes. */
export const HOVER_SCALE = 0.8
/** Devant la lueur du col, dont le plan couperait les cartes en biais. */
export const HOVER_Z = 0.5

/** Éventail des ingrédients suspendus dans la vapeur, au-dessus du col. */
export function hoverPose(i: number, count: number) {
  const k = i - (count - 1) / 2
  return { x: k * 0.66, y: 2.72 - k * k * 0.04, r: -k * 0.06 }
}
