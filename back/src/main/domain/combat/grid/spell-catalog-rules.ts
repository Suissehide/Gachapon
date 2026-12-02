import { MAX_PALIER } from '../../card-leveling/card-leveling.domain'
import type { RosterCard } from '../../content/card-roster'
import { isAstralElement } from '../element'
import { gridBaseStats } from './grid-card-stats'
import type { GridRules } from './grid-rules'
import { type Effect, isFriendly, type Spell, validateSpell } from './spell'
import { scaleSpell } from './spell-scale'

const SCALES = [
  ['atkPct', 'atk'],
  ['defPct', 'def'],
  ['casterHpPct', 'hp'],
  ['maxHpPct', 'maxHp'],
] as const

/** La stat sur laquelle une ligne prend sa puissance, s'il y en a une. */
export function scaleOf(effect: Effect): string {
  const given = effect as Partial<Record<string, unknown>>
  return SCALES.filter(([key]) => given[key] !== undefined)
    .map(([, name]) => name)
    .join('+')
}

function summonTag(effect: Effect): string {
  if (effect.type !== 'SUMMON') {
    return ''
  }
  const turret = effect.summon.basicAttack === false ? ':tourelle' : ''
  return `${turret}${effect.summon.spell ? ':sort' : ''}`
}

function lineSignature(effect: Effect): string {
  const scale = scaleOf(effect)
  const when = effect.when
  return [
    effect.type,
    effect.type === 'STATUS' ? `:${effect.status}` : '',
    scale && `:${scale}`,
    effect.type === 'DAMAGE' && (effect.hits ?? 1) > 1 ? ':multi' : '',
    summonTag(effect),
    when
      ? `?${when.if}${when.if === 'TARGET_HAS' ? `=${when.status}` : ''}`
      : '',
    effect.to ? `>${effect.to}` : '',
  ].join('')
}

/**
 * Ce qui fait l'identité d'un sort : sa forme et l'ensemble de ses lignes,
 * sans leur ordre ni leurs chiffres. Deux cartes n'ont jamais la même.
 */
export function spellSignature(spell: Spell): string {
  const lines = spell.effects.map(lineSignature).sort()
  return `${spell.shape.type}|${lines.join(';')}`
}

/** Les briques réservées aux légendaires. */
export const RARE_BRICKS = [
  'SUMMON',
  'REVIVE',
  'EXECUTE',
  'STEAL_BUFFS',
  'BOMB',
  'ENDURE',
] as const

export function rareBricksOf(spell: Spell): string[] {
  const used = spell.effects.map((e) =>
    e.type === 'STATUS' ? e.status : e.type,
  )
  return RARE_BRICKS.filter((brick) => used.includes(brick))
}

const CONTROL_MAX_MS = 2000
const PROTECTION_MAX_MS = 3000
const DURATION_STEP_MS = 500

function validity(
  spell: Spell,
  range: number,
  rules: GridRules,
): string | null {
  const caster = { id: spell.id, range, mobile: true }
  try {
    validateSpell(spell, caster, rules)
    validateSpell(scaleSpell(spell, MAX_PALIER, rules), caster, rules)
    return null
  } catch (error) {
    return (error as Error).message
  }
}

/** Un dégât direct sur les unités touchées, après un gel posé plus haut. */
function breaksOwnFreeze(spell: Spell): boolean {
  const frozen = spell.effects.findIndex(
    (e) => e.type === 'STATUS' && e.status === 'FREEZE' && !e.to,
  )
  return (
    frozen !== -1 &&
    spell.effects
      .slice(frozen + 1)
      .some(
        (e) =>
          (e.type === 'DAMAGE' ||
            e.type === 'DAMAGE_MAX_HP' ||
            e.type === 'EXECUTE') &&
          !e.to,
      )
  )
}

function durationProblem(spell: Spell): string | null {
  for (const effect of spell.effects) {
    if (effect.type !== 'STATUS') {
      continue
    }
    const { status, durationMs } = effect
    if (
      (status === 'STUN' || status === 'FREEZE') &&
      durationMs > CONTROL_MAX_MS
    ) {
      return 'durée de contrôle trop longue'
    }
    if (
      (status === 'ENDURE' || status === 'INVINCIBLE') &&
      durationMs > PROTECTION_MAX_MS
    ) {
      return 'durée de protection trop longue'
    }
  }
  return null
}

function costProblem(spell: Spell, rules: GridRules): string | null {
  const ratio = spell.cost / rules.spellCost
  const [min, max] = spell.shape.type === 'DEAD_ALLY' ? [2, 3] : [0.8, 1.4]
  return ratio >= min && ratio <= max ? null : 'coût hors bornes'
}

/** Tous les nombres d'un objet de fiche, avec leur clé. */
function numbersOf(value: object): [string, number][] {
  return Object.entries(value).flatMap(([key, v]): [string, number][] => {
    if (typeof v === 'number') {
      return [[key, v]]
    }
    // Le sort d'un gabarit d'invocation n'est pas mis à l'échelle : hors sujet.
    return v && typeof v === 'object' && key !== 'spell' ? numbersOf(v) : []
  })
}

function isRound(spell: Spell): boolean {
  return numbersOf(spell).every(([key, value]) =>
    key.endsWith('Ms')
      ? value % DURATION_STEP_MS === 0
      : Number.isInteger(value),
  )
}

// ---------------------------------------------------------------------------
// Règles de bon sens : une fiche valide peut encore ne servir à rien.
// ---------------------------------------------------------------------------

type Fit = { spell: Spell; card: RosterCard; range: number }

const SINGLE_TARGET = new Set(['TARGET', 'TARGET_ADJACENT'])
const ALLY_SHAPES = new Set([
  'LOWEST_ALLY',
  'ALL_ALLIES',
  'DEAD_ALLY',
  'ALLY_BOSS',
])

/** Attirer une cible déjà au contact ne la déplace pas. */
const deadPull = ({ spell, range }: Fit): boolean =>
  range <= 2 &&
  SINGLE_TARGET.has(spell.shape.type) &&
  spell.effects.some((e) => e.type === 'PULL')

/** Le lanceur briserait son propre gel à l'attaque suivante. */
const wastedFreeze = ({ spell, range }: Fit): boolean =>
  range <= 2 &&
  spell.shape.type === 'TARGET' &&
  spell.effects.some(
    (e) => e.type === 'STATUS' && e.status === 'FREEZE' && !e.to,
  )

/** « Le plus blessé » peut être le lanceur, qui ne se donne pas d'énergie. */
const energyToOne = ({ spell }: Fit): boolean =>
  spell.effects.some(
    (e) =>
      e.type === 'ENERGY_GIVE' &&
      (e.to === 'LOWEST_ALLY' || (!e.to && spell.shape.type === 'LOWEST_ALLY')),
  )

/** Une ligne qui sert un autre que le lanceur. */
const helpsAllies = (spell: Spell): boolean =>
  spell.effects.some(
    (e) =>
      isFriendly(e) &&
      (e.to === 'LOWEST_ALLY' ||
        e.to === 'ALL_ALLIES' ||
        (!e.to && ALLY_SHAPES.has(spell.shape.type))),
  )

const idleSupport = ({ spell, card }: Fit): boolean =>
  card.archetype === 'SUPPORT' && !helpsAllies(spell)

/** Planchers d'un montant : en dessous, la ligne ne se voit pas en combat. */
const FLOORS = { atkPct: 30, defPct: 30, casterHpPct: 4, maxHpPct: 4 } as const

const tinyAmount = ({ spell }: Fit): boolean =>
  spell.effects.some((effect) => {
    if (!['DAMAGE', 'HEAL', 'SHIELD'].includes(effect.type)) {
      return false
    }
    const hits = effect.type === 'DAMAGE' ? (effect.hits ?? 1) : 1
    const given: Partial<Record<string, unknown>> = effect
    const parts = Object.entries(FLOORS).filter(
      ([key]) => typeof given[key] === 'number',
    )
    return !parts.some(([key, floor]) => (given[key] as number) * hits >= floor)
  })

/** Un lanceur à distance s'arrête à sa portée : l'anneau resterait vide. */
const shortRing = ({ spell, range }: Fit): boolean =>
  spell.shape.type === 'RING' && spell.shape.radius < range

/** Le plus blessé des ennemis a rarement presque tous ses PV. */
const contrary = ({ spell }: Fit): boolean =>
  spell.shape.type === 'WEAKEST_ENEMY' &&
  spell.effects.some((e) => e.when?.if === 'TARGET_HP_ABOVE')

const FIT_RULES: [(fit: Fit) => boolean, string][] = [
  [deadPull, 'attraction sans effet à cette portée'],
  [wastedFreeze, 'gel que le lanceur briserait aussitôt'],
  [energyToOne, 'don d’énergie à un seul allié'],
  [idleSupport, 'soutien qui ne soutient personne'],
  [tinyAmount, 'montant dérisoire'],
  [contrary, 'condition contraire à la forme'],
  [shortRing, 'anneau plus court que la portée'],
]

const fitProblem = (fit: Fit): string | null =>
  FIT_RULES.find(([broken]) => broken(fit))?.[1] ?? null

/**
 * La première règle du catalogue que cette fiche enfreint pour cette carte,
 * ou `null`. S'ajoute à `validateSpell`, qui ne connaît ni rareté ni palier.
 */
/**
 * Les règles communes à toute fiche du jeu, à la portée de son lanceur. Sans
 * les règles de bon sens, qui dépendent de l'archétype d'une carte.
 */
export function baseSpellProblem(
  spell: Spell,
  range: number,
  rules: GridRules,
  options: { rareBricks: boolean },
): string | null {
  const invalid = validity(spell, range, rules)
  if (invalid) {
    return invalid
  }
  if (!options.rareBricks && rareBricksOf(spell).length > 0) {
    return 'brique rare sur une carte non légendaire'
  }
  if (spell.effects.every((e) => e.when)) {
    return 'aucune ligne sans condition'
  }
  if (breaksOwnFreeze(spell)) {
    return 'dégât qui briserait son propre gel'
  }
  return (
    durationProblem(spell) ??
    costProblem(spell, rules) ??
    (isRound(spell) ? null : 'chiffre non rond')
  )
}

/** Le sort d'une carte Lumière ou Ténèbres doit rester valide, bonus compris. */
function astralProblem(
  spell: Spell,
  card: RosterCard,
  range: number,
  rules: GridRules,
): string | null {
  if (!isAstralElement(card.element)) {
    return null
  }
  try {
    validateSpell(
      scaleSpell(spell, MAX_PALIER, rules, card.element),
      { id: spell.id, range, mobile: true },
      rules,
    )
    return null
  } catch (error) {
    return (error as Error).message
  }
}

export function catalogProblem(
  spell: Spell,
  card: RosterCard,
  rules: GridRules,
): string | null {
  const { range } = gridBaseStats(card.rarity, card.archetype)
  return (
    baseSpellProblem(spell, range, rules, {
      rareBricks: card.rarity === 'LEGENDARY',
    }) ??
    astralProblem(spell, card, range, rules) ??
    fitProblem({ spell, card, range })
  )
}
