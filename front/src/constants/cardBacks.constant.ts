import baseBack from '../assets/data/card-back/trefle.webp'

export const CARD_BACK_ROUTES = {
  list: '/card-backs',
  selected: '/card-backs/selected',
  seen: '/card-backs/seen',
}

export type CardBackSource = 'SHOP' | 'UNLOCK' | 'RESERVE'

export type CardBack = {
  code: string
  name: string
  hint: string
  source: CardBackSource
  owned: boolean
  isNew: boolean
  progress: { current: number; target: number } | null
}

export type CardBacksState = {
  /** `null` : dos de base. */
  selected: string | null
  backs: CardBack[]
}

// Une image par code du catalogue serveur (card-backs.definitions.ts) ; un
// test unitaire du back vérifie qu'aucune ne manque.
const IMAGES = import.meta.glob<string>('../assets/data/card-back/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

/** Dos de tout le monde, celui d'un joueur qui n'a rien choisi. */
const BASE_CARD_BACK = 'trefle'

/** Image d'un dos ; celui de base pour `null` ou un code inconnu. */
export const cardBackImage = (code: string | null | undefined): string =>
  (code && IMAGES[`../assets/data/card-back/${code}.webp`]) || baseBack

// Même dessin en 360 px de large, pour les vignettes : la page des dos les
// affiche tous à la fois.
const THUMBS = import.meta.glob<string>(
  '../assets/data/card-back/thumb/*.webp',
  {
    eager: true,
    import: 'default',
    query: '?url',
  },
)

/** Vignette d'un dos ; mêmes replis que `cardBackImage`. */
export const cardBackThumb = (code: string | null | undefined): string =>
  (code && THUMBS[`../assets/data/card-back/thumb/${code}.webp`]) ||
  THUMBS[`../assets/data/card-back/thumb/${BASE_CARD_BACK}.webp`] ||
  baseBack
