import { CatmullRomCurve3, Vector3 } from 'three'

import type { Spot } from './terrain.ts'

/**
 * Un point du cours, vu de l'écran : l'angle autour du plateau (0° à droite,
 * 90° au fond), la distance au-delà de son bord, et la demi-largeur de l'eau.
 */
export type CoursePoint = readonly [
  angle: number,
  beyond: number,
  halfWidth: number,
]

export type Waters = {
  /** Rivières et lacs : un lac est un cours bref et très large. */
  courses: readonly (readonly CoursePoint[])[]
  /** Où un pont franchit le premier cours, de 0 (source) à 1. */
  bridge?: number
}

type Reach = { x: number; z: number; half: number }

/** Relevés entre deux points d'un cours. */
const SAMPLES = 9

const traceOf = (course: readonly CoursePoint[], reach: number) =>
  new CatmullRomCurve3(
    course.map(([angle, beyond, half]) => {
      const a = (angle * Math.PI) / 180
      const side = Math.cos(a) * (reach + beyond)
      const away = Math.sin(a) * (reach + beyond)
      // La caméra regarde vers (+x, -z) ; la demi-largeur voyage en hauteur.
      return new Vector3(
        (side + away) * Math.SQRT1_2,
        half,
        (side - away) * Math.SQRT1_2,
      )
    }),
    false,
    'centripetal',
  )

/** Distance à la rive la plus proche : négative dans l'eau. */
export function bankOf(
  { courses }: Waters,
  reach: number,
): (x: number, z: number) => number {
  const traces = courses.map((course) =>
    traceOf(course, reach)
      .getPoints((course.length - 1) * SAMPLES)
      .map((p): Reach => ({ x: p.x, z: p.z, half: p.y })),
  )
  return (x, z) => {
    let best = 99
    for (const trace of traces) {
      for (let i = 1; i < trace.length; i++) {
        const [a, b] = [trace[i - 1], trace[i]]
        const [dx, dz] = [b.x - a.x, b.z - a.z]
        const along = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)
        const t = Math.min(1, Math.max(0, along))
        const off = Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
        best = Math.min(best, off - a.half - (b.half - a.half) * t)
      }
    }
    return best
  }
}

/** Où poser le pont : sa place, son cap en travers du cours, sa longueur. */
export function bridgeOf(
  { courses, bridge }: Waters,
  reach: number,
): { at: Spot; turn: number; span: number } | null {
  if (bridge === undefined) {
    return null
  }
  const trace = traceOf(courses[0], reach)
  const p = trace.getPoint(bridge)
  const flow = trace.getTangent(bridge)
  // Le modèle s'étend le long de x : on le tourne en travers du courant.
  return { at: [p.x, p.z], turn: Math.atan2(flow.x, flow.z), span: p.y * 2 }
}
