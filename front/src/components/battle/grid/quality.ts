// Ce que la machine peut dessiner. Un téléphone montre le même décor, taillé
// pour un petit écran ; puis la finesse suit la cadence réellement tenue.

/** Un écran tactile ou étroit : modèles simples, ombres et relief allégés. */
export const isLite = (): boolean =>
  typeof window !== 'undefined' &&
  !!window.matchMedia?.('(pointer: coarse), (max-width: 767px)').matches

/** Finesses de rendu, de la plus nette à la plus légère. */
export const SHARPNESS = [2, 1.5, 1.15, 0.9] as const

/** Images observées avant de juger, et cadence sous laquelle on allège. */
const SAMPLE = 45
const TOO_SLOW = 1 / 42
/** Au-delà, ce n'est pas une image lente : l'onglet était caché. */
const PAUSE = 0.4

/**
 * Suit la durée des images et dit quand descendre d'un cran. Il ne remonte
 * jamais : une finesse qui oscille se verrait plus qu'une image moins nette.
 */
export function createPace() {
  // Les premières images compilent les matériaux : elles ne comptent pas.
  let skip = 20
  let count = 0
  let total = 0
  return (dt: number): boolean => {
    if (dt > PAUSE) {
      return false
    }
    if (skip > 0) {
      skip--
      return false
    }
    count++
    total += dt
    if (count < SAMPLE) {
      return false
    }
    const slow = total / count > TOO_SLOW
    count = total = 0
    skip = slow ? 10 : 0
    return slow
  }
}
