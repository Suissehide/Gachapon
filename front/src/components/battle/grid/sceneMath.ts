/** Un point du plateau, au sol : [x, z]. */
export type Point = [number, number]

const SQ3 = Math.sqrt(3)
/** Le centre d'une case de l'écran, dans le monde. */
export const cellWorld = ({ c, r }: { c: number; r: number }): Point => [
  c * 1.5 - 4.5,
  (r + (c % 2 ? 0.5 : 0) - 3.5) * SQ3,
]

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

/** Zoom et décalage choisis à deux doigts, en pixels d'écran. */
export type PinchView = { scale: number; x: number; y: number }

export const MAX_PINCH = 3

/**
 * Vue après un pincement : le point du plateau sous le milieu des doigts au
 * départ reste sous leur milieu actuel (qui peut s'être déplacé, d'où le
 * glissement). `anchor` est le point de l'écran autour duquel la caméra zoome.
 * Bornée : jamais plus petit que la vue normale, ni décalée au point de
 * laisser un bord vide.
 */
export function pinchView(
  start: PinchView,
  from: { mid: Point; dist: number },
  to: { mid: Point; dist: number },
  anchor: Point,
  size: Point,
): PinchView {
  const scale = Math.min(
    MAX_PINCH,
    Math.max(1, (start.scale * to.dist) / from.dist),
  )
  const k = scale / start.scale
  const clamp = (v: number, half: number) =>
    Math.max(-(scale - 1) * half, Math.min((scale - 1) * half, v))
  return {
    scale,
    x: clamp(
      to.mid[0] - anchor[0] - k * (from.mid[0] - anchor[0] - start.x),
      size[0] / 2,
    ),
    y: clamp(
      to.mid[1] - anchor[1] - k * (from.mid[1] - anchor[1] - start.y),
      size[1] / 2,
    ),
  }
}

/**
 * Une barre de vie découpée en barres de `segment` PV : combien il en reste
 * (le multiplicateur) et le remplissage de celle qu'on entame, entre 0 et 1.
 */
export function stackedBars(
  hp: number,
  segment: number,
): { bars: number; fill: number } {
  if (hp <= 0 || segment <= 0) {
    return { bars: 0, fill: 0 }
  }
  const bars = Math.ceil(hp / segment)
  return { bars, fill: (hp - (bars - 1) * segment) / segment }
}
