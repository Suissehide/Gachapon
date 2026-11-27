import type { CardVariant } from '../../../types/domain/gacha/gacha.types'
import { CARD_ROSTER } from '../../content/card-roster'
import type { SetDefinition, SetKey } from '../../equipment/set-bonuses'
import type { CombatStatsBaseline } from '../combat-stats.domain'
import {
  computeEquippedCardStats,
  type EquippedPiece,
} from '../equipped-card-stats'
import { gridBaseStats } from './grid-card-stats'
import type { GridRules } from './grid-rules'
import type { GridUnit } from './grid-simulator'
import type { Cell } from './hex'
import type { Spell } from './spell'
import { scaleSpell } from './spell-scale'

export type GridUnitInput = {
  /** Identifiant de l'unité dans le combat, ex. "A0". */
  id: string
  cell: Cell
  /** Code de la carte, ex. "HUM-037". */
  code: string
  level: number
  palier: number
  finishes: readonly CardVariant[]
  pieces: EquippedPiece[]
  setDefs: Record<SetKey, SetDefinition>
  baseStats: CombatStatsBaseline
  /** La fiche de sort de la carte, au palier 1. */
  spell: Spell
  name?: string
  imageUrl?: string | null
}

/** Une carte possédée, telle qu'elle entre sur la grille. */
export function toGridUnit(input: GridUnitInput, rules: GridRules): GridUnit {
  const card = CARD_ROSTER[input.code]
  if (!card) {
    throw new Error(`Carte inconnue : ${input.code}`)
  }
  const base = gridBaseStats(card.rarity, card.archetype)
  const stats = computeEquippedCardStats({
    baseHp: base.hp,
    baseAtk: base.atk,
    baseDef: base.def,
    baseSpd: base.spd,
    level: input.level,
    // L'Assassin commence dans la ligne arrière adverse.
    ...(card.archetype === 'ASSASSIN' && { openingLeap: true }),
    palier: input.palier,
    finishes: input.finishes,
    pieces: input.pieces,
    setDefs: input.setDefs,
    baseStats: input.baseStats,
  })
  return {
    ...stats,
    id: input.id,
    cell: input.cell,
    hp: Math.round(stats.hp),
    atk: Math.round(stats.atk),
    def: Math.round(stats.def),
    range: base.range,
    mobile: true,
    element: card.element,
    spell: scaleSpell(input.spell, input.palier, rules),
    rarity: card.rarity,
    archetype: card.archetype,
    level: input.level,
    // L'Assassin commence dans la ligne arrière adverse.
    ...(card.archetype === 'ASSASSIN' && { openingLeap: true }),
    ...(input.name !== undefined && { name: input.name }),
    ...(input.imageUrl !== undefined && { imageUrl: input.imageUrl }),
  }
}
