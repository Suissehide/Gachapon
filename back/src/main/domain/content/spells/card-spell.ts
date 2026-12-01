import type { Spell } from '../../combat/grid/spell'

/** Le sort d'une carte : sa fiche au palier 1 et son nom dans les deux langues. */
export type CardSpell = { nameFr: string; nameEn: string; spell: Spell }
