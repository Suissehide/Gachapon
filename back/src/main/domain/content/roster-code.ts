import type { CardArchetype } from '../../types/domain/combat/archetype.types'
import type {
  CardElement,
  CardRarity,
} from '../../types/domain/gacha/gacha.types'
import { imageCodeOf } from '../i18n/content-translations.bootstrap'
import { CARD_ROSTER } from './card-roster'

/**
 * Le code de roster d'une carte, lu dans le nom de fichier de son
 * illustration. `null` pour une image au nom libre ou absente : une telle
 * carte n'a ni stats de grille ni sort.
 */
export function rosterCodeOf(imageUrl: string | null): string | null {
  const code = imageCodeOf(imageUrl)
  return code !== null && code in CARD_ROSTER ? code : null
}

/**
 * L'élément, l'archétype et la rareté que le roster donne à une carte ;
 * `null` hors roster. Le roster fait foi : la base ne s'en écarte pas.
 */
export function rosterIdentity(code: string | null): {
  element: CardElement
  archetype: CardArchetype
  rarity: CardRarity
} | null {
  const card = code ? CARD_ROSTER[code] : undefined
  return card
    ? {
        element: card.element as CardElement,
        archetype: card.archetype,
        rarity: card.rarity,
      }
    : null
}
