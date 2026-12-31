import type { GridRules } from './grid-rules'

export type StatusId =
  | 'ATK_UP'
  | 'DEF_UP'
  | 'SPD_UP'
  | 'ATK_DOWN'
  | 'DEF_DOWN'
  | 'SPD_DOWN'
  | 'MARK'
  | 'ANTI_HEAL'
  | 'STUN'
  | 'FREEZE'
  | 'SILENCE'
  | 'TAUNT'
  | 'IMMUNITY'
  | 'INVINCIBLE'
  | 'ENDURE'
  | 'REGEN'
  | 'COUNTER'
  | 'REFLECT'

/** Le bouclier et les dégâts sur la durée se journalisent comme des statuts. */
export type LoggedStatusId = StatusId | 'SHIELD' | 'DOT' | 'BOMB'

export type Shape =
  | {
      type:
        | 'TARGET'
        | 'TARGET_ADJACENT'
        | 'WEAKEST_ENEMY'
        | 'ALL_ENEMIES'
        | 'LOWEST_ALLY'
        | 'ALL_ALLIES'
        | 'SELF'
        /** L'allié mort le plus récemment : la forme des résurrections. */
        | 'DEAD_ALLY'
        /** L'allié marqué boss : la forme des totems. */
        | 'ALLY_BOSS'
    }
  /**
   * `finishBelowPct` : la cible en cours, à portée et sous cette part de ses PV
   * max, passe avant l'ennemi le plus loin.
   */
  | { type: 'FARTHEST_ENEMY'; finishBelowPct?: number }
  | { type: 'LINE'; length: number }
  | { type: 'CONE'; length: number }
  | { type: 'RING'; radius: number }

export type Condition =
  | { if: 'TARGET_HAS'; status: LoggedStatusId }
  | { if: 'TARGET_HAS_DEBUFF' | 'ALLY_DEAD' }
  | {
      if: 'TARGET_HP_BELOW' | 'TARGET_HP_ABOVE' | 'CASTER_HP_BELOW'
      pct: number
    }

/** Parts d'une stat du lanceur, en points de pourcentage ; elles s'additionnent. */
export type Scaling = { atkPct?: number; defPct?: number; casterHpPct?: number }

export type Effect = {
  /**
   * S'applique, une fois par destinataire, au lanceur ou à ses alliés au lieu
   * des unités touchées. `LOWEST_ALLY` et `ALL_ALLIES` comptent le lanceur.
   */
  to?: 'SELF' | 'LOWEST_ALLY' | 'ALL_ALLIES'
  when?: Condition
} & (
  | ({ type: 'DAMAGE'; hits?: number } & Scaling)
  | { type: 'DAMAGE_MAX_HP'; pct: number }
  | ({ type: 'DOT'; durationMs: number } & Scaling)
  | ({ type: 'HEAL'; maxHpPct?: number } & Scaling)
  | ({ type: 'SHIELD'; maxHpPct?: number; durationMs: number } & Scaling)
  | { type: 'STATUS'; status: StatusId; pct?: number; durationMs: number }
  | { type: 'CLEANSE' | 'DISPEL' | 'LEAP' | 'SWAP' }
  | { type: 'PUSH'; cells: number }
  | { type: 'PULL'; cells: number }
  /** Part de la jauge de la cible, en points de pourcentage. */
  | { type: 'ENERGY_GIVE'; pct: number }
  | { type: 'ENERGY_DRAIN'; pct: number }
  /** Tue la cible si ses PV sont sous `belowPct` % de ses PV max. */
  | { type: 'EXECUTE'; belowPct: number }
  /** Retire les statuts bonus de la cible et les pose sur le lanceur. */
  | { type: 'STEAL_BUFFS' }
  /** Explose après `delayMs` sur le porteur et ses voisins de camp. */
  | ({ type: 'BOMB'; delayMs: number } & Scaling)
  /** Une fois par lancement, quel que soit le nombre d'unités touchées. */
  | { type: 'SUMMON'; summon: SummonTemplate }
  /** Relève l'unité touchée avec `hpPct` % de ses PV max. */
  | { type: 'REVIVE'; hpPct: number }
)

/**
 * Gabarit d'une unité invoquée. PV et ATQ sont des parts de ceux du lanceur ;
 * défense, vitesse, critique, pénétration et élément en sont hérités.
 */
export type SummonTemplate = {
  hpPct: number
  atkPct: number
  range: number
  mobile: boolean
  basicAttack?: boolean
  energyPerSec?: number
  spell?: Spell
  name?: string
}

export type Spell = {
  id: string
  /** Énergie nécessaire pour lancer ; c'est aussi la taille de la jauge. */
  cost: number
  /** Élan : énergie au début du combat, entre 0 et `cost`. */
  startEnergy?: number
  shape: Shape
  /** De 1 à 4 lignes, appliquées dans l'ordre. */
  effects: Effect[]
}

export const STATUS_KIND: Record<LoggedStatusId, 'BUFF' | 'DEBUFF'> = {
  ATK_UP: 'BUFF',
  DEF_UP: 'BUFF',
  SPD_UP: 'BUFF',
  ATK_DOWN: 'DEBUFF',
  DEF_DOWN: 'DEBUFF',
  SPD_DOWN: 'DEBUFF',
  MARK: 'DEBUFF',
  ANTI_HEAL: 'DEBUFF',
  STUN: 'DEBUFF',
  FREEZE: 'DEBUFF',
  SILENCE: 'DEBUFF',
  TAUNT: 'DEBUFF',
  IMMUNITY: 'BUFF',
  INVINCIBLE: 'BUFF',
  ENDURE: 'BUFF',
  REGEN: 'BUFF',
  COUNTER: 'BUFF',
  REFLECT: 'BUFF',
  SHIELD: 'BUFF',
  DOT: 'DEBUFF',
  BOMB: 'DEBUFF',
}

export const STATUS_WITH_PCT: ReadonlySet<StatusId> = new Set<StatusId>([
  'ATK_UP',
  'DEF_UP',
  'SPD_UP',
  'ATK_DOWN',
  'DEF_DOWN',
  'SPD_DOWN',
  'MARK',
  'ANTI_HEAL',
  'REGEN',
  'REFLECT',
])

export const STAT_DOWN: ReadonlySet<StatusId> = new Set<StatusId>([
  'ATK_DOWN',
  'DEF_DOWN',
  'SPD_DOWN',
])

const ALLY_SHAPES: ReadonlySet<Shape['type']> = new Set<Shape['type']>([
  'LOWEST_ALLY',
  'ALL_ALLIES',
  'SELF',
  'DEAD_ALLY',
  'ALLY_BOSS',
])

export const isEnemyShape = (shape: Shape): boolean =>
  !ALLY_SHAPES.has(shape.type)

// ---------------------------------------------------------------------------
// Validation. Chaque fonction rend le problème trouvé, ou `null`.
// ---------------------------------------------------------------------------

const MAX_EFFECTS = 4
const MAX_REACH = 6
const MAX_HITS = 10
export const MAX_ENERGY_PCT = 50
const MAX_EXECUTE_PCT = 20
const BOMB_DELAY_MS = { min: 1500, max: 5000 }
export const MAX_REVIVE_PCT = 50

const positive = (value: number | undefined): boolean =>
  value !== undefined && Number.isFinite(value) && value > 0

const intIn = (value: number, min: number, max: number): boolean =>
  Number.isInteger(value) && value >= min && value <= max

// Les fiches peuvent venir de données non typées : tout discriminant inconnu
// est refusé ici plutôt que de planter ou de changer de sens en plein combat.
const SHAPE_TYPES: ReadonlySet<string> = new Set<Shape['type']>([
  'TARGET',
  'TARGET_ADJACENT',
  'LINE',
  'CONE',
  'RING',
  'FARTHEST_ENEMY',
  'WEAKEST_ENEMY',
  'ALL_ENEMIES',
  'LOWEST_ALLY',
  'ALL_ALLIES',
  'SELF',
  'DEAD_ALLY',
  'ALLY_BOSS',
])

const EFFECT_TYPES: ReadonlySet<string> = new Set<Effect['type']>([
  'DAMAGE',
  'DAMAGE_MAX_HP',
  'DOT',
  'HEAL',
  'SHIELD',
  'STATUS',
  'CLEANSE',
  'DISPEL',
  'PUSH',
  'PULL',
  'LEAP',
  'SWAP',
  'ENERGY_GIVE',
  'ENERGY_DRAIN',
  'EXECUTE',
  'STEAL_BUFFS',
  'BOMB',
  'SUMMON',
  'REVIVE',
])

const THRESHOLD_CONDITIONS: ReadonlySet<string> = new Set<Condition['if']>([
  'TARGET_HP_BELOW',
  'TARGET_HP_ABOVE',
  'CASTER_HP_BELOW',
])

const BARE_CONDITIONS: ReadonlySet<string> = new Set<Condition['if']>([
  'TARGET_HAS_DEBUFF',
  'ALLY_DEAD',
])

const isLoggedStatus = (status: string): boolean => status in STATUS_KIND

/** Un statut qu'une ligne `STATUS` peut poser. */
const isStatus = (status: string): boolean =>
  isLoggedStatus(status) && !['SHIELD', 'DOT', 'BOMB'].includes(status)

function shapeProblem(shape: Shape, range: number): string | null {
  if (!SHAPE_TYPES.has(shape.type)) {
    return 'forme inconnue'
  }
  if (shape.type === 'FARTHEST_ENEMY') {
    return shape.finishBelowPct === undefined ||
      intIn(shape.finishBelowPct, 1, 100)
      ? null
      : 'seuil d’achèvement invalide'
  }
  if (shape.type === 'RING') {
    return intIn(shape.radius, 1, MAX_REACH) ? null : 'rayon invalide'
  }
  if (shape.type === 'LINE' || shape.type === 'CONE') {
    if (!intIn(shape.length, 1, MAX_REACH)) {
      return 'longueur invalide'
    }
    // Sinon une cible à portée pourrait rester hors de la zone.
    return shape.length >= range ? null : 'zone plus courte que la portée'
  }
  return null
}

/** Au moins une part, toutes strictement positives. */
function partsProblem(parts: (number | undefined)[]): string | null {
  const given = parts.filter((part) => part !== undefined)
  if (given.length === 0) {
    return 'aucune part'
  }
  return given.every(positive) ? null : 'part invalide'
}

const scaling = (effect: Scaling): (number | undefined)[] => [
  effect.atkPct,
  effect.defPct,
  effect.casterHpPct,
]

function durationProblem(durationMs: number, min: number): string | null {
  return Number.isFinite(durationMs) && durationMs >= min
    ? null
    : 'durée trop courte'
}

function statusProblem(
  effect: Extract<Effect, { type: 'STATUS' }>,
  rules: GridRules,
): string | null {
  if (!isStatus(effect.status)) {
    return 'statut inconnu'
  }
  const min = effect.status === 'REGEN' ? rules.tickMs : rules.minStatusMs
  const duration = durationProblem(effect.durationMs, min)
  if (duration) {
    return duration
  }
  if (!STATUS_WITH_PCT.has(effect.status)) {
    return effect.pct === undefined ? null : 'pourcentage inattendu'
  }
  if (!positive(effect.pct)) {
    return 'pourcentage manquant ou invalide'
  }
  return STAT_DOWN.has(effect.status) && (effect.pct as number) >= 100
    ? 'malus de stat de 100 % ou plus'
    : null
}

function magnitudeProblem(effect: Effect, rules: GridRules): string | null {
  switch (effect.type) {
    case 'DAMAGE': {
      const hits = effect.hits ?? 1
      return intIn(hits, 1, MAX_HITS)
        ? partsProblem(scaling(effect))
        : 'nombre de coups invalide'
    }
    case 'DAMAGE_MAX_HP':
      return positive(effect.pct) ? null : 'pourcentage invalide'
    case 'DOT':
      return (
        partsProblem(scaling(effect)) ??
        durationProblem(effect.durationMs, rules.tickMs)
      )
    case 'HEAL':
      return partsProblem([...scaling(effect), effect.maxHpPct])
    case 'SHIELD':
      return (
        partsProblem([...scaling(effect), effect.maxHpPct]) ??
        durationProblem(effect.durationMs, rules.minStatusMs)
      )
    case 'STATUS':
      return statusProblem(effect, rules)
    case 'PUSH':
    case 'PULL':
      return intIn(effect.cells, 1, MAX_REACH) ? null : 'distance invalide'
    default:
      return extraMagnitudeProblem(effect)
  }
}

/** Suite de `magnitudeProblem` : énergie et briques rares. */
function extraMagnitudeProblem(effect: Effect): string | null {
  switch (effect.type) {
    case 'ENERGY_GIVE':
    case 'ENERGY_DRAIN':
      return positive(effect.pct) && effect.pct <= MAX_ENERGY_PCT
        ? null
        : 'part d’énergie invalide'
    case 'EXECUTE':
      return positive(effect.belowPct) && effect.belowPct <= MAX_EXECUTE_PCT
        ? null
        : 'seuil d’exécution invalide'
    case 'REVIVE':
      return positive(effect.hpPct) && effect.hpPct <= MAX_REVIVE_PCT
        ? null
        : 'part de résurrection invalide'
    case 'BOMB':
      return (
        partsProblem(scaling(effect)) ??
        (effect.delayMs >= BOMB_DELAY_MS.min &&
        effect.delayMs <= BOMB_DELAY_MS.max
          ? null
          : 'délai de bombe invalide')
      )
    default:
      return null
  }
}

const FRIENDLY: ReadonlySet<Effect['type']> = new Set<Effect['type']>([
  'HEAL',
  'SHIELD',
  'CLEANSE',
  'ENERGY_GIVE',
  'REVIVE',
])

export const isFriendly = (effect: Effect): boolean =>
  effect.type === 'STATUS'
    ? STATUS_KIND[effect.status] === 'BUFF'
    : FRIENDLY.has(effect.type)

const RECIPIENTS: ReadonlySet<string> = new Set<NonNullable<Effect['to']>>([
  'SELF',
  'LOWEST_ALLY',
  'ALL_ALLIES',
])

/** Un effet offensif ne vise que des ennemis, un effet amical que des alliés. */
function sideProblem(effect: Effect, shape: Shape): string | null {
  if (effect.to !== undefined && !RECIPIENTS.has(effect.to)) {
    return 'destinataire inconnu'
  }
  // Une invocation ne vise personne : elle va avec toutes les formes.
  if (effect.type === 'SUMMON') {
    return effect.to === undefined ? null : 'invocation avec destinataire'
  }
  // Sinon un sort se rechargerait tout seul.
  const onSelf = effect.to === 'SELF' || (!effect.to && shape.type === 'SELF')
  if (effect.type === 'ENERGY_GIVE' && onSelf) {
    return 'don d’énergie à soi-même'
  }
  const onAllies = effect.to !== undefined || !isEnemyShape(shape)
  if (isFriendly(effect)) {
    return onAllies ? null : 'effet amical sur des ennemis'
  }
  return onAllies ? 'effet offensif sur des alliés' : null
}

function conditionProblem(when: Condition | undefined): string | null {
  if (!when) {
    return null
  }
  if (when.if === 'TARGET_HAS') {
    return isLoggedStatus(when.status)
      ? null
      : 'condition sur un statut inconnu'
  }
  if (BARE_CONDITIONS.has(when.if)) {
    return null
  }
  if (!THRESHOLD_CONDITIONS.has(when.if)) {
    return 'condition inconnue'
  }
  const { pct } = when as { pct?: number }
  return positive(pct) && (pct as number) <= 100 ? null : 'seuil invalide'
}

const partOf = (value: number): boolean => positive(value) && value <= 100

function summonProblem(
  summon: SummonTemplate,
  rules: GridRules,
): string | null {
  if (
    !(
      partOf(summon.hpPct) &&
      partOf(summon.atkPct) &&
      intIn(summon.range, 1, MAX_REACH)
    )
  ) {
    return 'invocation invalide'
  }
  const perSec = summon.energyPerSec ?? 0
  if (!(perSec >= 0 && Number.isFinite(perSec))) {
    return 'invocation invalide'
  }
  if (summon.basicAttack === false && !(summon.spell && perSec > 0)) {
    return 'invocation sans attaque ni sort chargé au temps'
  }
  if (!summon.spell) {
    return null
  }
  if (
    summon.spell.effects?.some(
      (e) => e.type === 'SUMMON' || e.type === 'REVIVE',
    )
  ) {
    return 'invocation qui invoque ou relève'
  }
  const problem = spellProblem(summon.spell, summon, rules)
  return problem && `sort d’invocation : ${problem}`
}

function effectProblem(
  effect: Effect,
  spell: Spell,
  mobile: boolean,
  rules: GridRules,
): string | null {
  if (!EFFECT_TYPES.has(effect.type)) {
    return 'effet inconnu'
  }
  if (effect.type === 'LEAP' && !mobile) {
    return 'saut d’une unité immobile'
  }
  return (
    magnitudeProblem(effect, rules) ??
    (effect.type === 'SUMMON' ? summonProblem(effect.summon, rules) : null) ??
    sideProblem(effect, spell.shape) ??
    conditionProblem(effect.when)
  )
}

/** Une résurrection va avec sa forme, en première ligne, et coûte cher. */
function reviveProblem(spell: Spell, rules: GridRules): string | null {
  const lines = spell.effects.filter((e) => e.type === 'REVIVE')
  const onDead = spell.shape.type === 'DEAD_ALLY'
  if (lines.length === 0) {
    return onDead ? 'forme sans résurrection' : null
  }
  if (!onDead) {
    return 'résurrection sans sa forme'
  }
  const first = spell.effects[0] as Effect
  if (lines.length > 1 || first.type !== 'REVIVE') {
    return 'résurrection hors première ligne'
  }
  // Elle relève le mort désigné par la forme, sans condition.
  if (first.to !== undefined || first.when) {
    return 'résurrection détournée'
  }
  return spell.cost >= 2 * rules.spellCost
    ? null
    : 'résurrection trop peu chère'
}

function spellProblem(
  spell: Spell,
  caster: { range: number; mobile: boolean },
  rules: GridRules,
): string | null {
  if (!positive(spell.cost)) {
    return 'coût invalide'
  }
  const start = spell.startEnergy ?? 0
  if (!(start >= 0 && start <= spell.cost)) {
    return 'élan invalide'
  }
  if (!intIn(spell.effects.length, 1, MAX_EFFECTS)) {
    return 'nombre de lignes invalide'
  }
  const shape = shapeProblem(spell.shape, caster.range)
  if (shape) {
    return shape
  }
  for (const [index, effect] of spell.effects.entries()) {
    const problem = effectProblem(effect, spell, caster.mobile, rules)
    if (problem) {
      return `ligne ${index + 1}, ${problem}`
    }
  }
  return reviveProblem(spell, rules)
}

/** Lève une erreur si la fiche ne peut pas être exécutée par `caster`. */
export function validateSpell(
  spell: Spell,
  caster: { id: string; range: number; mobile: boolean },
  rules: GridRules,
): void {
  const problem = spellProblem(spell, caster, rules)
  if (problem) {
    throw new Error(`Unité ${caster.id}, sort ${spell.id} : ${problem}`)
  }
}
