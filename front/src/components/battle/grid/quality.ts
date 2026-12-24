// Ce que la machine peut dessiner. Un téléphone montre le même décor, taillé
// pour un petit écran ; puis la finesse suit la cadence réellement tenue. Un
// petit appareil passe au mode léger : un décor plus sobre, et immobile.

/**
 * - `full` : tout, sur un ordinateur ;
 * - `simple` : modèles simples, ombres et relief allégés, sur un téléphone ;
 * - `light` : décor clairsemé, sans animaux ni ombres en mouvement.
 */
export type Tier = 'full' | 'simple' | 'light'

/** Le réglage du joueur, propre à l'appareil. */
export type GraphicsChoice = 'auto' | 'high' | 'light'

export type Device = {
  /** Écran tactile ou étroit. */
  small: boolean
  /** Mémoire en Go, quand le navigateur la donne. */
  memory?: number
  cores?: number
}

export function tierOf(
  choice: GraphicsChoice,
  /** Vrai si cet appareil n'a pas tenu la cadence, même au plus flou. */
  struggled: boolean,
  { small, memory = 8, cores = 8 }: Device,
): Tier {
  // Un iPhone récent n'annonce que 4 cœurs et tait sa mémoire : on n'écarte
  // d'office que les plus modestes, la cadence mesurée décide pour les autres.
  const weak = memory <= 2 || cores <= 2
  if (choice === 'light' || (choice === 'auto' && (struggled || weak))) {
    return 'light'
  }
  return small ? 'simple' : 'full'
}

export const thisDevice = (): Device => ({
  small: !!window.matchMedia?.('(pointer: coarse), (max-width: 767px)').matches,
  memory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
  cores: navigator.hardwareConcurrency,
})

/** Finesses de rendu, de la plus nette à la plus légère. */
export const SHARPNESS = [2, 1.5, 1.15, 0.9] as const
export const LIGHT_SHARPNESS = [1.25, 1, 0.8] as const

/** Images observées avant de juger, et cadence sous laquelle on allège. */
const SAMPLE = 45
const TOO_SLOW = 1 / 52
/**
 * Durée d'image au-delà de laquelle l'appareil est dépassé. Sous 30 images par
 * seconde : c'est ce qu'impose l'économie d'énergie, sans que rien ne peine.
 */
export const OVERWHELMED = 1 / 24
/** Très lent, on n'attend pas d'avoir vu toutes ces images (en secondes). */
const PATIENCE = 2
/** Une seule image plus longue n'est pas lente : l'onglet était caché. */
const PAUSE = 0.4

/**
 * Suit la durée des images et la rend quand il faut descendre d'un cran (0
 * sinon). Il ne remonte
 * jamais : une finesse qui oscille se verrait plus qu'une image moins nette.
 */
export function createPace() {
  // Les premières images compilent les matériaux : elles ne comptent pas.
  let skip = 20
  let count = 0
  let total = 0
  let last = 0
  return (dt: number): number => {
    const alone = last <= PAUSE
    last = dt
    if (dt > PAUSE && alone) {
      return 0
    }
    total += dt
    if (skip > 0) {
      skip = total > PATIENCE ? 0 : skip - 1
      total = skip > 0 ? total : 0
      return 0
    }
    count++
    if (count < SAMPLE && total < PATIENCE) {
      return 0
    }
    const mean = total / count
    const slow = mean > TOO_SLOW
    count = total = 0
    skip = slow ? 10 : 0
    return slow ? mean : 0
  }
}
