import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import { gridBaseStats } from './grid-card-stats'
import { DEFAULT_GRID_RULES } from './grid-rules'
import type {
  Condition,
  Effect,
  Scaling,
  Shape,
  Spell,
  StatusId,
} from './spell'

// Un budget se compte en « attaques de base du lanceur » : un dégât de 100 %
// de son ATQ sur une cible vaut 1. Les valeurs ci-dessous sont réglées par le
// tournoi (scripts/grid-tournament.ts), pas à l'œil.

/** PV max d'une cible type, pour les effets en % de PV max. */
const TARGET_HP = gridBaseStats('RARE', 'BALANCED').hp
const TICK_S = DEFAULT_GRID_RULES.tickMs / 1000

type Ctx = { atk: number; def: number; hp: number }

/** Unités touchées en moyenne par une forme. */
export const SHAPE_TARGETS: Record<Shape['type'], number> = {
  TARGET: 1,
  TARGET_ADJACENT: 2,
  LINE: 1.6,
  CONE: 2.4,
  RING: 2,
  FARTHEST_ENEMY: 1,
  WEAKEST_ENEMY: 1,
  ALL_ENEMIES: 5,
  LOWEST_ALLY: 1,
  ALL_ALLIES: 5,
  SELF: 1,
  DEAD_ALLY: 1,
}

/** Part des lancements où la condition est vraie. */
export const CONDITION_RELIABILITY: Record<Condition['if'], number> = {
  TARGET_HAS: 0.5,
  TARGET_HAS_DEBUFF: 0.6,
  TARGET_HP_BELOW: 0.5,
  TARGET_HP_ABOVE: 0.7,
  CASTER_HP_BELOW: 0.5,
  ALLY_DEAD: 0.5,
}

/** Puissance d'une ligne à parts de stat, en attaques du lanceur. */
function power(effect: Scaling & { maxHpPct?: number }, c: Ctx): number {
  return (
    ((effect.atkPct ?? 0) * c.atk +
      (effect.defPct ?? 0) * c.def +
      (effect.casterHpPct ?? 0) * c.hp +
      (effect.maxHpPct ?? 0) * TARGET_HP) /
    100 /
    c.atk
  )
}

const hpShare = (pct: number, c: Ctx): number => (pct * TARGET_HP) / 100 / c.atk

/** Prix d'un statut pour `pct` points et `s` secondes. */
export const STATUS_PRICES: Record<
  StatusId,
  (pct: number, s: number, c: Ctx) => number
> = {
  ATK_UP: (pct, s) => (pct / 10) * s * 0.04,
  DEF_UP: (pct, s) => (pct / 10) * s * 0.03,
  SPD_UP: (pct, s) => (pct / 10) * s * 0.05,
  ATK_DOWN: (pct, s) => (pct / 10) * s * 0.04,
  DEF_DOWN: (pct, s) => (pct / 10) * s * 0.04,
  SPD_DOWN: (pct, s) => (pct / 10) * s * 0.05,
  MARK: (pct, s) => (pct / 10) * s * 0.05,
  ANTI_HEAL: (pct, s) => (pct / 10) * s * 0.015,
  STUN: (_pct, s) => s * 0.7,
  FREEZE: (_pct, s) => s * 0.5,
  SILENCE: (_pct, s) => s * 0.3,
  TAUNT: (_pct, s) => s * 0.3,
  IMMUNITY: (_pct, s) => s * 0.15,
  INVINCIBLE: (_pct, s) => s * 0.8,
  ENDURE: (_pct, s) => s * 0.5,
  REGEN: (pct, s, c) => hpShare(pct, c) * (s / TICK_S) * 0.8,
  COUNTER: (_pct, s) => s * 0.2,
  REFLECT: (pct, s) => (pct / 10) * s * 0.03,
}

/** Prix d'une ligne sur une cible, hors forme, condition et coût. */
export const SPELL_PRICES: {
  [T in Effect['type']]: (
    effect: Extract<Effect, { type: T }>,
    c: Ctx,
  ) => number
} = {
  DAMAGE: (e, c) => power(e, c) * (e.hits ?? 1),
  DAMAGE_MAX_HP: (e, c) =>
    Math.min(hpShare(e.pct, c), DEFAULT_GRID_RULES.maxHpDamageCapAtkPct / 100),
  DOT: (e, c) => power(e, c) * (e.durationMs / 1000 / TICK_S) * 0.8,
  HEAL: (e, c) => power(e, c) * 0.8,
  SHIELD: (e, c) => power(e, c) * 0.8,
  STATUS: (e, c) => STATUS_PRICES[e.status](e.pct ?? 0, e.durationMs / 1000, c),
  CLEANSE: () => 0.5,
  DISPEL: () => 0.5,
  PUSH: () => 0.3,
  PULL: () => 0.3,
  LEAP: () => 0.3,
  SWAP: () => 0.3,
  ENERGY_GIVE: (e) => (e.pct / 10) * 0.15,
  ENERGY_DRAIN: (e) => (e.pct / 10) * 0.15,
  EXECUTE: (e) => (e.belowPct / 10) * 0.6,
  STEAL_BUFFS: () => 0.8,
  // Le porteur et, souvent, un voisin.
  BOMB: (e, c) => power(e, c) * 1.4,
  SUMMON: (e) =>
    (e.summon.hpPct / 100) * 1.5 +
    (e.summon.atkPct / 100) * 3 +
    (e.summon.spell ? 1 : 0),
  REVIVE: (e) => (e.hpPct / 10) * 0.8,
}

const LINE_TARGETS: Record<NonNullable<Effect['to']>, number> = {
  SELF: 1,
  LOWEST_ALLY: 1,
  ALL_ALLIES: SHAPE_TARGETS.ALL_ALLIES,
}

function targetsOf(effect: Effect, shape: Shape): number {
  if (effect.type === 'SUMMON') {
    return 1
  }
  return effect.to ? LINE_TARGETS[effect.to] : SHAPE_TARGETS[shape.type]
}

/** Lancements d'un sort au coût standard dans un combat type. */
const CASTS_PER_FIGHT = 2

/**
 * Ce que vaut un sort pour une carte de cet archétype, ramené à un coût
 * standard. La même bande vaut pour toutes les raretés.
 */
export function spellBudget(spell: Spell, archetype: CardArchetype): number {
  const c: Ctx = gridBaseStats('RARE', archetype)
  const lines = spell.effects.map((effect) => {
    const price = SPELL_PRICES[effect.type] as (e: Effect, c: Ctx) => number
    const reliability = effect.when ? CONDITION_RELIABILITY[effect.when.if] : 1
    return price(effect, c) * targetsOf(effect, spell.shape) * reliability
  })
  const total = lines.reduce((sum, line) => sum + line, 0)
  // L'élan vaut la part de lancement qu'il offre sur le combat.
  const headStart = (spell.startEnergy ?? 0) / spell.cost / CASTS_PER_FIGHT
  return (total * (1 + headStart)) / (spell.cost / DEFAULT_GRID_RULES.spellCost)
}

export const BUDGET_BAND = { target: 2.5, tolerance: 0.15 }

export const inBudget = (value: number): boolean =>
  Math.abs(value / BUDGET_BAND.target - 1) <= BUDGET_BAND.tolerance + 1e-9
