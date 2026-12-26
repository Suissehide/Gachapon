import { RIG_REST, type RigAnim } from '../shared/machineRun'

export type MachineAnim = RigAnim & {
  // Rotation cumulée de la molette (radians)
  knobRot: number
  // Bosse qui descend du globe à la trappe quand la capsule est avalée :
  // 0 = globe, 1 = bas du corps (hors 0..1 = absente)
  gulp: number
  // Vol de la pièce jusqu'à la fente (0..1)
  coin: number
  // Tourbillon des capsules dans le globe (0..1)
  swirl: number
}

export function createMachineAnim(): MachineAnim {
  return { ...RIG_REST, knobRot: 0, gulp: -1, coin: 0, swirl: 0 }
}

// Centre du globe et rayon intérieur du verre
export const GLOBE_Y = 0.55
export const GLOBE_R = 0.52

/** Volume où dorment les capsules, centré en `y` : une boule, ou avec
 *  `height` un cylindre, une boîte carrée si `square`. */
export type Tank = {
  y: number
  r: number
  height?: number
  square?: boolean
  count?: number
}

// Renflement local (0..1) d'une partie de la machine au passage de la capsule
export function bulgeAt(gulp: number, at: number): number {
  return Math.exp(-(((gulp - at) / 0.2) ** 2))
}
