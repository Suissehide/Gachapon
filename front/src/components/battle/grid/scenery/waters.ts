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

type Reach = { x: number; z: number; half: number; run: number }

/** Relevés entre deux points d'un cours. */
const SAMPLES = 9

export const traceOf = (course: readonly CoursePoint[], reach: number) =>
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

/** Où l'on est par rapport au cours le plus proche. */
export type Current = {
  /** Distance à la rive : négative dans l'eau. */
  bank: number
  /** Chemin parcouru depuis la source. */
  along: number
  /** Écart au fil de l'eau, d'un côté ou de l'autre. */
  across: number
}

export function currentOf(
  courses: Waters['courses'],
  reach: number,
): (x: number, z: number) => Current {
  const traces = courses.map((course) => {
    let run = 0
    let last: Reach | null = null
    return traceOf(course, reach)
      .getPoints((course.length - 1) * SAMPLES)
      .map((p) => {
        run += last ? Math.hypot(p.x - last.x, p.z - last.z) : 0
        last = { x: p.x, z: p.z, half: p.y, run }
        return last
      })
  })
  return (x, z) => {
    const best: Current = { bank: 99, along: 0, across: 0 }
    for (const trace of traces) {
      for (let i = 1; i < trace.length; i++) {
        const [a, b] = [trace[i - 1], trace[i]]
        const [dx, dz] = [b.x - a.x, b.z - a.z]
        const along = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)
        const t = Math.min(1, Math.max(0, along))
        const off = Math.hypot(x - a.x - dx * t, z - a.z - dz * t)
        const bank = off - a.half - (b.half - a.half) * t
        if (bank < best.bank) {
          best.bank = bank
          best.along = a.run + (b.run - a.run) * t
          best.across = off * Math.sign((x - a.x) * dz - (z - a.z) * dx)
        }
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
