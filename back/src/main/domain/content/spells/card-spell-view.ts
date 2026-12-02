import { DEFAULT_GRID_RULES } from '../../combat/grid/grid-rules'
import { scaleSpell } from '../../combat/grid/spell-scale'
import { CARD_ROSTER } from '../card-roster'
import { CARD_SPELLS } from './catalog'
import { describeSpell, describeSpellKinds } from './describe-spell'

/** Le sort d'une carte tel que l'écran le montre, aux chiffres d'un palier. */
export type CardSpellView = {
  nameFr: string
  nameEn: string
  cost: number
  startEnergy: number
  linesFr: string[]
  linesEn: string[]
  /** Nature de chaque ligne, pour son icône. */
  kinds: string[]
}

export function cardSpellView(
  code: string,
  palier: number,
): CardSpellView | null {
  const found = CARD_SPELLS[code]
  if (!found) {
    return null
  }
  const spell = scaleSpell(
    found.spell,
    palier,
    DEFAULT_GRID_RULES,
    CARD_ROSTER[code]?.element,
  )
  return {
    nameFr: found.nameFr,
    nameEn: found.nameEn,
    cost: spell.cost,
    startEnergy: spell.startEnergy ?? 0,
    linesFr: describeSpell(spell, 'fr'),
    linesEn: describeSpell(spell, 'en'),
    kinds: describeSpellKinds(spell),
  }
}
