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
