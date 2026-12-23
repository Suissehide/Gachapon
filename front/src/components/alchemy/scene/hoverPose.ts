/** Cartes montrées au-dessus du chaudron. */
export const SHOWN = 5

/** Éventail des ingrédients suspendus dans la vapeur, au-dessus du col. */
export function hoverPose(i: number, count: number) {
  const k = i - (count - 1) / 2
  return { x: k * 0.46, y: 2.72 - k * k * 0.05, r: -k * 0.11 }
}
