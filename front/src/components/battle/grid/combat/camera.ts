import type { Side } from '../replay.ts'

/** Les cartes font face à la caméra, à un quart de tour près. */
const FACING = -Math.PI / 4
/** Les deux camps se tournent un peu l'un vers l'autre. */
const TURN = 0.2

/** L'angle d'une carte au repos, autour de la verticale. */
export const cardTurn = (side: Side) => FACING + (side === 'A' ? TURN : -TURN)

export type Shake = { at: number; force: number }
