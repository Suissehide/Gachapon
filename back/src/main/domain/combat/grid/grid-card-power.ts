import { CARD_ROSTER } from '../../content/card-roster'
import type { CombatStats } from '../combat-stats.domain'
import {
  computeEquippedCardStats,
  type EquippedCardStatsInput,
} from '../equipped-card-stats'
import { gridBaseStats } from './grid-card-stats'
import { gridUnitPower } from './grid-power'

/** Stats de base de grille d'une carte du roster ; `null` hors roster. */
export function gridCardBase(code: string | null) {
  const card = code ? CARD_ROSTER[code] : undefined
  return card ? gridBaseStats(card.rarity, card.archetype) : null
}

/**
 * Les stats de base d'une carte telles que l'API les sert : celles du roster,
 * zéro pour une carte qui n'y est pas (elle ne combat pas).
 */
export function cardBaseStats(code: string | null): {
  baseHp: number
  baseAtk: number
  baseDef: number
  baseSpd: number
} {
  const base = gridCardBase(code)
  return {
    baseHp: base?.hp ?? 0,
    baseAtk: base?.atk ?? 0,
    baseDef: base?.def ?? 0,
    baseSpd: base?.spd ?? 0,
  }
}

export type GridCardStatsInput = Omit<
  EquippedCardStatsInput,
  'baseHp' | 'baseAtk' | 'baseDef' | 'baseSpd'
> & { code: string | null }

/**
 * Stats de combat d'une carte possédée : celles de l'unité qui entre sur la
 * grille, avant arrondi. `null` pour une carte hors roster, qui ne combat pas.
 */
export function gridCardStats(input: GridCardStatsInput): CombatStats | null {
  const { code, ...rest } = input
  const base = gridCardBase(code)
  return (
    base &&
    computeEquippedCardStats({
      ...rest,
      baseHp: base.hp,
      baseAtk: base.atk,
      baseDef: base.def,
      baseSpd: base.spd,
    })
  )
}

/** Puissance affichée d'une carte ; une carte qui ne combat pas vaut zéro. */
export function gridCardPower(
  stats: Pick<CombatStats, 'hp' | 'atk' | 'def' | 'spd'> | null,
): number {
  return stats
    ? gridUnitPower({
        hp: Math.round(stats.hp),
        atk: Math.round(stats.atk),
        def: Math.round(stats.def),
        spd: Math.round(stats.spd),
      })
    : 0
}
