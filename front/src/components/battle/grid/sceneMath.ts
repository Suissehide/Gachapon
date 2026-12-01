/** Un point du plateau, au sol : [x, z]. */
export type Point = [number, number]

/** En deçà, une étape du trajet est tenue pour atteinte. */
const REACHED = 0.3
/** Demi-largeur d'un rocher, vue par un tir. */
const ROCK_RADIUS = 0.8

const same = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]

/**
 * Étapes qu'une unité doit encore rejoindre, la prochaine en tête. Une unité
 * en retard sur le journal finit chaque case avant de tourner : en coupant
 * droit vers la dernière, elle traverserait le rocher qu'elle contourne.
 * `direct` : un bond ou un échange, qui va droit au but par les airs.
 */
export function followPath(
  path: Point[],
  pos: Point,
  target: Point,
  direct: boolean,
): Point[] {
  if (direct) {
    return [target]
  }
  const next = path.slice()
  const last = next[next.length - 1]
  if (!(last && same(last, target))) {
    next.push(target)
  }
  while (
    next.length > 1 &&
    Math.hypot(next[0][0] - pos[0], next[0][1] - pos[1]) < REACHED
  ) {
    next.shift()
  }
  return next
}

/** Vrai si un rocher se trouve sur la ligne de tir : le tir doit monter. */
export function passesOver(from: Point, to: Point, rocks: Point[]): boolean {
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const len2 = dx * dx + dz * dz
  if (len2 === 0) {
    return false
  }
  return rocks.some(([x, z]) => {
    const t = ((x - from[0]) * dx + (z - from[1]) * dz) / len2
    return (
      t > 0 &&
      t < 1 &&
      Math.hypot(from[0] + dx * t - x, from[1] + dz * t - z) < ROCK_RADIUS
    )
  })
}
