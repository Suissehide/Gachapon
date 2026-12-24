import classicBack from '../assets/data/card-back/star.png'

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
  /** `null` : dos classique. */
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

/** Image d'un dos ; le classique pour `null` ou un code inconnu. */
export const cardBackImage = (code: string | null | undefined): string =>
  (code && IMAGES[`../assets/data/card-back/${code}.webp`]) || classicBack
