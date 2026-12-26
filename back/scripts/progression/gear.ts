/** Équipement et équipe : ce que le joueur porte et qui il aligne. */

import { BASE_STATS } from '../../prisma/seed/balance-calibration'
import type { CombatStats } from '../../src/main/domain/combat/combat-stats.domain'
import { gridCardStats } from '../../src/main/domain/combat/grid/grid-card-power'
import { DEFAULT_GRID_RULES } from '../../src/main/domain/combat/grid/grid-rules'
import {
  EQUIP_MAX_LEVEL,
  type EquipmentRarity,
  INITIAL_SUBSTATS_BY_RARITY,
  rollInitialSubstats,
  type Substat,
  type SubstatRanges,
} from '../../src/main/domain/equipment/equipment-progression'
import {
  SET_KEYS,
  type SetDefinition,
  type SetKey,
} from '../../src/main/domain/equipment/set-bonuses'
import type { CardVariant } from '../../src/main/types/domain/gacha/gacha.types'
import { type CatalogPiece, RARITIES } from './catalog'

export const SLOT_NAMES = [
  'WEAPON',
  'ARMOR',
  'RING',
  'AMULET',
  'GLOVES',
  'BOOTS',
  'BELT',
] as const

export type Piece = {
  row: CatalogPiece
  level: number
  substats: Substat[]
}

export type Owned = {
  id: string
  /** Exemplaires, le premier compris. */
  quantity: number
  level: number
  palier: number
  finishes: CardVariant[]
  gear: Piece[]
}

export const newPiece = (row: CatalogPiece, ranges: SubstatRanges): Piece => ({
  row,
  level: 0,
  substats: rollInitialSubstats(
    INITIAL_SUBSTATS_BY_RARITY[row.rarity as EquipmentRarity],
    ranges,
    Math.random,
  ),
})

const rank = (p: Piece) => RARITIES.indexOf(p.row.rarity as never)

/** Note d'une pièce hors set : rareté d'abord, puis niveau et sous-stats. */
export const pieceScore = (p: Piece): number =>
  (1 + 0.6 * rank(p)) * (1 + 0.1 * p.level) +
  0.25 * p.substats.length +
  (p.row.mainStat === 'defPct' || p.row.mainStat === 'defFlat' ? -0.5 : 0)

export const equipped = (gear: readonly Piece[]) =>
  gear.map((p) => ({
    bonuses: p.row.bonuses as Record<string, number>,
    level: p.level,
    substats: p.substats,
    baseBoost: 0,
    setKey: p.row.setKey as string,
  }))

export type SetDefs = Record<SetKey, SetDefinition>

export function cardStats(
  card: Owned,
  gear: readonly Piece[],
  setDefs: SetDefs,
): CombatStats {
  const stats = gridCardStats({
    code: card.id,
    level: card.level,
    palier: card.palier,
    finishes: card.finishes,
    pieces: equipped(gear),
    setDefs,
    baseStats: BASE_STATS,
  })
  if (!stats) {
    throw new Error(`Carte hors roster : ${card.id}`)
  }
  return stats
}

/** Dégâts par seconde × vie effective : ce qu'un joueur appliqué maximise. */
export function fightValue(s: CombatStats): number {
  const crit = 1 + (s.critRate / 100) * (s.critDmg / 100 - 1)
  const offence =
    s.atk * s.spd * crit * (1 + s.armorPen / 400) * (1 + s.lifesteal / 60)
  return offence * s.hp * (1 + s.def / DEFAULT_GRID_RULES.defenseK)
}

const bestBySlot = (pieces: readonly Piece[], setKey?: string) => {
  const best = new Map<string, Piece>()
  for (const p of pieces) {
    if (setKey !== undefined && p.row.setKey !== setKey) {
      continue
    }
    const held = best.get(p.row.slot)
    if (!held || pieceScore(p) > pieceScore(held)) {
      best.set(p.row.slot, p)
    }
  }
  return best
}

/** Habille une carte : meilleures pièces, puis le set qui fait mieux qu'elles. */
export function dress(
  card: Owned,
  pieces: readonly Piece[],
  setDefs: SetDefs,
  withSets: boolean,
): Piece[] {
  const plain = bestBySlot(pieces)
  let best = [...plain.values()]
  if (!withSets || best.length === 0) {
    return best
  }
  let bestValue = fightValue(cardStats(card, best, setDefs))
  for (const key of SET_KEYS) {
    const inSet = [...bestBySlot(pieces, key).values()]
    const need = setDefs[key].pieces
    if (inSet.length < need) {
      continue
    }
    const loss = (p: Piece) =>
      pieceScore(plain.get(p.row.slot) ?? p) - pieceScore(p)
    const chosen = inSet.sort((a, b) => loss(a) - loss(b)).slice(0, need)
    const outfit = new Map(plain)
    for (const p of chosen) {
      outfit.set(p.row.slot, p)
    }
    const candidate = [...outfit.values()]
    const value = fightValue(cardStats(card, candidate, setDefs))
    if (value > bestValue) {
      best = candidate
      bestValue = value
    }
  }
  return best
}

/** Niveau qu'un joueur raisonnable vise selon la rareté de la pièce. */
export const gearLevelGoal = (p: Piece): number =>
  Math.min(EQUIP_MAX_LEVEL, 3 + 3 * rank(p))
