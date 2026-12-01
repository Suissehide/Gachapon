import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type { Element } from '../../combat/element'
import type { Spell } from '../../combat/grid/spell'
import type { FamilySlug } from '../bestiary.definitions'

/**
 * Un monstre : une famille à un élément donné. La famille donne le gabarit
 * (`FAMILY_BUILDS`), la variante donne le rôle. Rien ne distingue deux
 * variantes à l'image : c'est la pastille d'élément qui le fait.
 */
export type MonsterVariant = {
  family: FamilySlug
  element: Element
  archetype: CardArchetype
  /** Nom du sort, dans les deux langues. */
  nameFr: string
  nameEn: string
  spell: Spell
}
