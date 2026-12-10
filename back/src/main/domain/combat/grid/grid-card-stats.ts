import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type { CardRarity } from '../../../types/domain/gacha/gacha.types'

export type GridBaseStats = {
  hp: number
  atk: number
  def: number
  spd: number
  range: number
}

/** Une commune Équilibrée. Les PV sont le levier de l'invariant de survie. */
export const GRID_STAT_REFERENCE = { hp: 560, atk: 66, def: 36 } as const

/**
 * La rareté ne touche ni la vitesse ni la portée.
 *
 * Écart élargi le 2026-12-10 (+16 % → +38 % de la commune à la légendaire) :
 * une commune coûte 12 fois moins cher à monter et trouve ses doublons
 * d'ascension en quelques tirages, si bien qu'une commune n70 p7 valait plus
 * qu'une légendaire n30 et portait seule la campagne 10+. +38 % est le plus
 * grand écart qui garde l'invariant de survie (un Mage commun encaisse 4
 * coups d'un Mage légendaire de même niveau) sans toucher aux PV de
 * référence, donc sans re-tarifer les sorts.
 */
export const GRID_RARITY_MULT: Record<CardRarity, number> = {
  COMMON: 1,
  UNCOMMON: 1.09,
  RARE: 1.18,
  EPIC: 1.28,
  LEGENDARY: 1.38,
}

/** Multiplicateurs de PV, ATQ, DEF, puis vitesse et portée de l'archétype. */
export const GRID_ARCHETYPE: Record<CardArchetype, GridBaseStats> = {
  TANK: { hp: 1.25, atk: 0.85, def: 1.75, spd: 90, range: 1 },
  SUPPORT: { hp: 1.08, atk: 0.88, def: 1.3, spd: 95, range: 3 },
  FIGHTER: { hp: 1.08, atk: 1, def: 1.2, spd: 100, range: 1 },
  BALANCED: { hp: 1, atk: 1, def: 1, spd: 100, range: 2 },
  RANGER: { hp: 0.83, atk: 1.02, def: 0.7, spd: 105, range: 4 },
  ASSASSIN: { hp: 1.2, atk: 1.17, def: 0.7, spd: 115, range: 1 },
  MAGE: { hp: 0.8, atk: 1.25, def: 0.6, spd: 100, range: 3 },
}

/** La stat que l'équipement en % doit finir par servir le mieux. */
export const ROLE_STAT: Record<CardArchetype, 'hp' | 'atk'> = {
  TANK: 'hp',
  SUPPORT: 'hp',
  FIGHTER: 'atk',
  BALANCED: 'atk',
  RANGER: 'atk',
  ASSASSIN: 'atk',
  MAGE: 'atk',
}

/** Stats de niveau 1 d'une carte sur la grille, avant palier et équipement. */
export function gridBaseStats(
  rarity: CardRarity,
  archetype: CardArchetype,
): GridBaseStats {
  const role = GRID_ARCHETYPE[archetype]
  const of = (key: 'hp' | 'atk' | 'def') =>
    Math.round(GRID_STAT_REFERENCE[key] * role[key] * GRID_RARITY_MULT[rarity])
  return {
    hp: of('hp'),
    atk: of('atk'),
    def: of('def'),
    spd: role.spd,
    range: role.range,
  }
}
