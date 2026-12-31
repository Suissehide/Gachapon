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
 * Épique et légendaire se détachent de la rare depuis le 2026-12-31 (1,28 →
 * 1,45 et 1,38 → 1,75) : elles coûtent 3 à 4 fois plus cher à monter, et rien
 * ne justifiait ce prix. Les ennemis n'ont pas été réglés à nouveau, exprès :
 * le joueur de référence du réglage garde les anciennes valeurs
 * (`CALIBRATION_RARITY_MULT`, `test/helpers/grid-calibration.ts`).
 * Aucun combat n'oppose deux cartes de joueurs : un Mage commun qui n'encaisse
 * plus que 3 coups d'un Mage légendaire ne se voit pas en jeu.
 */
export const GRID_RARITY_MULT: Record<CardRarity, number> = {
  COMMON: 1,
  UNCOMMON: 1.09,
  RARE: 1.18,
  EPIC: 1.45,
  LEGENDARY: 1.75,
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
