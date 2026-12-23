// Valeurs mutées par la timeline gsap du tirage, lues par useFrame.
export type MachineAnim = {
  // Rotation cumulée de la molette (radians)
  knobRot: number
  // Tassement cartoon de toute la machine (0..1, négatif = étirement)
  squash: number
  // Bascule latérale et petit saut de la machine
  lean: number
  hop: number
  // Bosse qui descend du globe à la trappe quand la capsule est avalée :
  // 0 = globe, 1 = bas du corps (hors 0..1 = absente)
  gulp: number
  // Trappe (0 = fermée, 1 = ouverte)
  door: number
  // Vol de la pièce jusqu'à la fente (0..1)
  coin: number
  // Tourbillon des capsules dans le globe (0..1)
  swirl: number
  // Bandeau lumineux : 0 = veille, 1 = la lumière court autour du collier
  party: number
  // Éclat bref du bandeau et de la lampe du globe
  flash: number
}

export function createMachineAnim(): MachineAnim {
  return {
    knobRot: 0,
    squash: 0,
    lean: 0,
    hop: 0,
    gulp: -1,
    door: 0,
    coin: 0,
    swirl: 0,
    party: 0,
    flash: 0,
  }
}

// Pose de la capsule distribuée, animée à part (pas de physique : elle doit
// finir exactement devant la caméra).
export type DispensedPose = {
  visible: boolean
  x: number
  y: number
  z: number
  roll: number
  yaw: number
  scale: number
  // 0 = devant la trappe, 1 = au point d'arrivée devant la caméra
  leap: number
}

export const DISPENSED_REST = {
  visible: false,
  x: 0,
  y: -0.5,
  z: 0.3,
  roll: 0,
  yaw: 0,
  scale: 1,
  leap: 0,
} as const satisfies DispensedPose

// Centre du globe et rayon intérieur du verre
export const GLOBE_Y = 0.55
export const GLOBE_R = 0.52

// Renflement local (0..1) d'une partie de la machine au passage de la capsule
export function bulgeAt(gulp: number, at: number): number {
  return Math.exp(-(((gulp - at) / 0.2) ** 2))
}
