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
  TARGET_ADJACENT: 1.95,
  LINE: 1.5,
  CONE: 2.4,
  RING: 1.8,
  FARTHEST_ENEMY: 0.9,
  WEAKEST_ENEMY: 1.2,
  ALL_ENEMIES: 5,
  LOWEST_ALLY: 1,
  ALL_ALLIES: 3,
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
  ATK_UP: (pct, s) => (pct / 10) * s * 0.045,
  DEF_UP: (pct, s) => (pct / 10) * s * 0.03,
  SPD_UP: (pct, s) => (pct / 10) * s * 0.055,
  ATK_DOWN: (pct, s) => (pct / 10) * s * 0.05,
  DEF_DOWN: (pct, s) => (pct / 10) * s * 0.03,
  SPD_DOWN: (pct, s) => (pct / 10) * s * 0.065,
  MARK: (pct, s) => (pct / 10) * s * 0.06,
  ANTI_HEAL: (pct, s) => (pct / 10) * s * 0.015,
  STUN: (_pct, s) => s * 0.7,
  FREEZE: (_pct, s) => s * 0.45,
  SILENCE: (_pct, s) => s * 0.4,
  TAUNT: (_pct, s) => s * 0.3,
  IMMUNITY: (_pct, s) => s * 0.1,
  INVINCIBLE: (_pct, s) => s * 0.8,
  ENDURE: (_pct, s) => s * 0.5,
  REGEN: (pct, s, c) => hpShare(pct, c) * (s / TICK_S) * 0.5,
  COUNTER: (_pct, s) => s * 0.2,
  REFLECT: (pct, s) => (pct / 10) * s * 0.05,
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
  DOT: (e, c) => power(e, c) * (e.durationMs / 1000 / TICK_S) * 0.6,
  HEAL: (e, c) => power(e, c),
  SHIELD: (e, c) => power(e, c) * 0.85,
  STATUS: (e, c) => STATUS_PRICES[e.status](e.pct ?? 0, e.durationMs / 1000, c),
  CLEANSE: () => 0.2,
  DISPEL: () => 0.35,
  PUSH: () => 0.15,
  PULL: () => 0.15,
  LEAP: () => 0.6,
  SWAP: () => 0.3,
  ENERGY_GIVE: (e) => (e.pct / 10) * 0.1,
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

/**
 * Un soin ou un bouclier d'équipe sert peu ceux qui n'ont rien : mesuré, un
 * soin de toute l'équipe vaut à peine plus que le même sur le plus blessé.
 */
const TEAM_CARE_TARGETS = 1.6

const isCare = (effect: Effect): boolean =>
  effect.type === 'HEAL' ||
  effect.type === 'SHIELD' ||
  effect.type === 'CLEANSE' ||
  (effect.type === 'STATUS' && effect.status === 'REGEN')

function targetsOf(effect: Effect, shape: Shape): number {
  if (effect.type === 'SUMMON') {
    return 1
  }
  const team = effect.to
    ? effect.to === 'ALL_ALLIES'
    : shape.type === 'ALL_ALLIES'
  if (team && isCare(effect)) {
    return TEAM_CARE_TARGETS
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

/**
 * Ce qu'un archétype reçoit par lancement, par rapport à la cible commune.
 * L'arrière lance trois fois plus souvent que l'avant, qui meurt tôt : à
 * budget égal par lancement, un Tireur vaudrait trois Combattants.
 */
export const ARCHETYPE_BUDGET: Record<CardArchetype, number> = {
  TANK: 0.78,
  FIGHTER: 1.22,
  BALANCED: 1.18,
  ASSASSIN: 1,
  MAGE: 0.9,
  RANGER: 0.97,
  SUPPORT: 1.24,
}

export const budgetTarget = (archetype: CardArchetype): number =>
  BUDGET_BAND.target * ARCHETYPE_BUDGET[archetype]

export const inBudget = (value: number, archetype: CardArchetype): boolean =>
  Math.abs(value / budgetTarget(archetype) - 1) <= BUDGET_BAND.tolerance + 1e-9

/**
 * Garde-fou du catalogue. Les prix ci-dessus placent un premier jet ; le
 * tournoi ajuste ensuite chaque sort, qui peut s'écarter de sa cible. Hors de
 * ces bornes, c'est un prix à revoir ou une fiche à relire.
 */
export const BUDGET_GUARD = { min: 0.4, max: 2.2 }

export function withinGuard(value: number, archetype: CardArchetype): boolean {
  const ratio = value / budgetTarget(archetype)
  return ratio >= BUDGET_GUARD.min && ratio <= BUDGET_GUARD.max
}
