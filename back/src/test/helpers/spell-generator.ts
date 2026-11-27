// Premier jet d'un sort par carte, tiré de son archétype, de son élément et
// de sa famille, dans la bande de budget. Sert une fois par famille
// (scripts/generate-spells.ts) : les fichiers produits deviennent la source et
// se retouchent à la main. Déterministe par code de carte.

import { _internals } from '../../main/domain/combat/battle-simulator.domain'
import type { GridRules } from '../../main/domain/combat/grid/grid-rules'
import {
  type Condition,
  type Effect,
  isEnemyShape,
  type Shape,
  type Spell,
} from '../../main/domain/combat/grid/spell'
import {
  BUDGET_BAND,
  budgetTarget,
  inBudget,
  spellBudget,
} from '../../main/domain/combat/grid/spell-budget'
import {
  catalogProblem,
  spellSignature,
} from '../../main/domain/combat/grid/spell-catalog-rules'
import {
  CARD_ROSTER,
  type RosterCard,
} from '../../main/domain/content/card-roster'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'

type Rng = () => number
type Weighted<T> = [T, number][]

function pickWeighted<T>(pool: Weighted<T>, rng: Rng): T {
  const total = pool.reduce((sum, [, w]) => sum + w, 0)
  let roll = rng() * total
  for (const [item, weight] of pool) {
    roll -= weight
    if (roll < 0) {
      return item
    }
  }
  return (pool.at(-1) as [T, number])[0]
}

const pickOne = <T>(pool: readonly T[], rng: Rng): T =>
  pool[Math.floor(rng() * pool.length)] as T

// ---------------------------------------------------------------------------
// Rôle : formes et échelles par archétype
// ---------------------------------------------------------------------------

const line = (length: number): Shape => ({ type: 'LINE', length })
const cone = (length: number): Shape => ({ type: 'CONE', length })
const ring = (radius: number): Shape => ({ type: 'RING', radius })
const simple = (type: Exclude<Shape['type'], 'LINE' | 'CONE' | 'RING'>) =>
  ({ type }) as Shape

export const ARCHETYPE_SHAPES: Record<CardArchetype, Weighted<Shape>> = {
  TANK: [
    [ring(1), 3],
    [ring(2), 1],
    [simple('TARGET_ADJACENT'), 2],
    [simple('TARGET'), 1],
    [simple('SELF'), 1],
    [simple('ALL_ALLIES'), 1],
  ],
  FIGHTER: [
    [simple('TARGET_ADJACENT'), 3],
    [ring(1), 2],
    [simple('TARGET'), 3],
    [line(2), 1],
    [simple('SELF'), 1],
  ],
  BALANCED: [
    [simple('TARGET'), 3],
    [line(3), 2],
    [simple('TARGET_ADJACENT'), 2],
    [simple('WEAKEST_ENEMY'), 1],
    [simple('SELF'), 1],
  ],
  ASSASSIN: [
    [simple('FARTHEST_ENEMY'), 3],
    [simple('WEAKEST_ENEMY'), 3],
    [simple('TARGET'), 2],
  ],
  MAGE: [
    [cone(3), 3],
    [cone(4), 1],
    [simple('TARGET_ADJACENT'), 3],
    [simple('ALL_ENEMIES'), 2],
    [line(4), 1],
    [simple('WEAKEST_ENEMY'), 1],
  ],
  RANGER: [
    [line(4), 3],
    [line(5), 1],
    [simple('TARGET'), 3],
    [simple('FARTHEST_ENEMY'), 2],
    [simple('WEAKEST_ENEMY'), 1],
    [simple('TARGET_ADJACENT'), 1],
  ],
  SUPPORT: [
    [simple('LOWEST_ALLY'), 4],
    [simple('ALL_ALLIES'), 4],
    [simple('TARGET'), 2],
    [simple('WEAKEST_ENEMY'), 1],
  ],
}

type Scale = 'atkPct' | 'defPct' | 'casterHpPct' | 'maxHpPct'

/** Valeur de départ d'une part, avant l'ajustement au budget. */
const SCALE_BASE: Record<Scale, number> = {
  atkPct: 100,
  defPct: 100,
  casterHpPct: 10,
  maxHpPct: 10,
}

const DAMAGE_SCALES: Record<CardArchetype, Weighted<Scale>> = {
  TANK: [
    ['defPct', 5],
    ['casterHpPct', 2],
    ['atkPct', 3],
  ],
  FIGHTER: [
    ['atkPct', 6],
    ['casterHpPct', 3],
    ['defPct', 1],
  ],
  BALANCED: [
    ['atkPct', 8],
    ['defPct', 1],
    ['casterHpPct', 1],
  ],
  ASSASSIN: [['atkPct', 1]],
  MAGE: [['atkPct', 1]],
  RANGER: [['atkPct', 1]],
  SUPPORT: [['atkPct', 1]],
}

/** Soins et boucliers : l'échelle varie avec le rôle. */
const CARE_SCALES: Record<CardArchetype, Weighted<Scale>> = {
  TANK: [
    ['defPct', 5],
    ['casterHpPct', 4],
    ['maxHpPct', 1],
  ],
  FIGHTER: [
    ['casterHpPct', 5],
    ['atkPct', 3],
    ['defPct', 2],
  ],
  BALANCED: [
    ['atkPct', 4],
    ['maxHpPct', 3],
    ['casterHpPct', 2],
    ['defPct', 1],
  ],
  ASSASSIN: [
    ['atkPct', 7],
    ['maxHpPct', 3],
  ],
  MAGE: [
    ['atkPct', 6],
    ['maxHpPct', 4],
  ],
  RANGER: [
    ['atkPct', 6],
    ['maxHpPct', 4],
  ],
  SUPPORT: [
    ['maxHpPct', 4],
    ['atkPct', 3],
    ['casterHpPct', 2],
    ['defPct', 1],
  ],
}

// ---------------------------------------------------------------------------
// Briques secondaires
// ---------------------------------------------------------------------------

type Ctx = { rng: Rng; card: RosterCard; shape: Shape }
type Brick = {
  /** Le camp que la brique sert : décide si elle prend un destinataire. */
  side: 'enemy' | 'ally'
  /** Ne va que sur soi (riposte, renvoi). */
  selfOnly?: true
  build: (ctx: Ctx) => Effect
}

const ms = (rng: Rng, ...choices: number[]): number => pickOne(choices, rng)
const status = (
  id: Extract<Effect, { type: 'STATUS' }>['status'],
  durationMs: number,
  pct?: number,
): Effect => ({
  type: 'STATUS',
  status: id,
  ...(pct !== undefined && { pct }),
  durationMs,
})

/** Soin ou bouclier à l'échelle du rôle ; son montant est ajusté ensuite. */
function care(type: 'HEAL' | 'SHIELD', { rng, card }: Ctx): Effect {
  const scale = pickWeighted(CARE_SCALES[card.archetype], rng)
  const part = { [scale]: SCALE_BASE[scale] }
  return type === 'HEAL'
    ? { type, ...part }
    : { type, ...part, durationMs: ms(rng, 3000, 4000, 5000) }
}

export const BRICKS = {
  burn: {
    side: 'enemy',
    build: ({ rng }) => ({
      type: 'DOT',
      atkPct: ms(rng, 20, 25, 30),
      durationMs: ms(rng, 3000, 4000),
    }),
  },
  poison: {
    side: 'enemy',
    build: ({ rng }) => ({
      type: 'DOT',
      casterHpPct: ms(rng, 2, 3),
      durationMs: ms(rng, 4000, 5000),
    }),
  },
  atkDown: {
    side: 'enemy',
    build: ({ rng }) =>
      status('ATK_DOWN', ms(rng, 3000, 4000), ms(rng, 15, 20, 25)),
  },
  defDown: {
    side: 'enemy',
    build: ({ rng }) =>
      status('DEF_DOWN', ms(rng, 3000, 4000), ms(rng, 20, 30, 40)),
  },
  spdDown: {
    side: 'enemy',
    build: ({ rng }) =>
      status('SPD_DOWN', ms(rng, 3000, 4000), ms(rng, 15, 20, 25)),
  },
  mark: {
    side: 'enemy',
    build: ({ rng }) => status('MARK', ms(rng, 3000, 4000), ms(rng, 15, 20)),
  },
  antiHeal: {
    side: 'enemy',
    build: ({ rng }) => status('ANTI_HEAL', 4000, ms(rng, 40, 50, 60)),
  },
  stun: {
    side: 'enemy',
    build: ({ rng }) => status('STUN', ms(rng, 1000, 1500)),
  },
  freeze: {
    side: 'enemy',
    build: ({ rng }) => status('FREEZE', ms(rng, 1500, 2000)),
  },
  silence: {
    side: 'enemy',
    build: ({ rng }) => status('SILENCE', ms(rng, 2000, 3000)),
  },
  taunt: {
    side: 'enemy',
    build: ({ rng }) => status('TAUNT', ms(rng, 2000, 3000)),
  },
  dispel: { side: 'enemy', build: () => ({ type: 'DISPEL' }) },
  push: {
    side: 'enemy',
    build: ({ rng }) => ({ type: 'PUSH', cells: ms(rng, 1, 2) }),
  },
  pull: {
    side: 'enemy',
    build: ({ rng }) => ({ type: 'PULL', cells: ms(rng, 1, 2) }),
  },
  energyDrain: {
    side: 'enemy',
    build: ({ rng }) => ({ type: 'ENERGY_DRAIN', pct: ms(rng, 15, 20, 30) }),
  },
  maxHpDamage: {
    side: 'enemy',
    build: ({ rng }) => ({ type: 'DAMAGE_MAX_HP', pct: ms(rng, 4, 6, 8) }),
  },
  heal: { side: 'ally', build: (ctx) => care('HEAL', ctx) },
  shield: { side: 'ally', build: (ctx) => care('SHIELD', ctx) },
  regen: {
    side: 'ally',
    build: ({ rng }) => status('REGEN', ms(rng, 3000, 4000), ms(rng, 2, 3)),
  },
  atkUp: {
    side: 'ally',
    build: ({ rng }) =>
      status('ATK_UP', ms(rng, 3000, 4000, 5000), ms(rng, 15, 20, 30)),
  },
  defUp: {
    side: 'ally',
    build: ({ rng }) =>
      status('DEF_UP', ms(rng, 3000, 4000, 5000), ms(rng, 20, 30, 40)),
  },
  spdUp: {
    side: 'ally',
    build: ({ rng }) =>
      status('SPD_UP', ms(rng, 3000, 4000), ms(rng, 15, 20, 25)),
  },
  cleanse: { side: 'ally', build: () => ({ type: 'CLEANSE' }) },
  immunity: {
    side: 'ally',
    build: ({ rng }) => status('IMMUNITY', ms(rng, 2000, 3000)),
  },
  energyGive: {
    side: 'ally',
    build: ({ rng }) => ({ type: 'ENERGY_GIVE', pct: ms(rng, 15, 20, 25) }),
  },
  counter: {
    side: 'ally',
    selfOnly: true,
    build: ({ rng }) => status('COUNTER', ms(rng, 3000, 4000)),
  },
  reflect: {
    side: 'ally',
    selfOnly: true,
    build: ({ rng }) => status('REFLECT', 3000, ms(rng, 20, 30, 40)),
  },
} satisfies Record<string, Brick>

type BrickId = keyof typeof BRICKS

/** Ce que l'élément apporte le plus souvent. */
export const ELEMENT_FLAVORS: Record<string, BrickId[]> = {
  FIRE: ['burn', 'atkUp', 'defDown'],
  WATER: ['freeze', 'heal', 'spdDown'],
  EARTH: ['shield', 'defUp', 'stun'],
  NATURE: ['regen', 'poison', 'antiHeal'],
  LIGHT: ['cleanse', 'immunity', 'energyGive'],
  DARK: ['silence', 'dispel', 'energyDrain', 'mark'],
}

/** La variation de chaque famille, tirée de sa description. */
export const FAMILY_TWISTS: Record<string, { fr: string; bricks: BrickId[] }> = {
  humans: { fr: 'la discipline : bonus d’équipe', bricks: ['atkUp', 'defUp'] },
  goblins: { fr: 'le nombre : énergie et harcèlement', bricks: ['energyGive', 'energyDrain'] },
  elves: { fr: 'la distance : marquer de loin', bricks: ['mark', 'spdUp'] },
  orcs: { fr: 'le contact : riposter, ne pas reculer', bricks: ['counter', 'atkUp'] },
  demons: { fr: 'le prix à payer : rogner les PV max', bricks: ['maxHpDamage', 'antiHeal'] },
  angels: { fr: 'relever les siens, brûler le reste', bricks: ['heal', 'burn'] },
  dragons: { fr: 'le souffle : brûler et faire reculer', bricks: ['burn', 'push'] },
  dwarfs: { fr: 'la roche : encaisser', bricks: ['shield', 'reflect'] },
  undeads: { fr: 'ce qui tombe se relève : se régénérer, empêcher de soigner', bricks: ['regen', 'antiHeal'] },
  puazis: { fr: 'les lances rituelles : percer la défense', bricks: ['defDown', 'push'] },
  mermaids: { fr: 'le chant : faire taire et attirer', bricks: ['silence', 'pull'] },
  tabaxis: { fr: 'la vivacité : frapper avant les autres', bricks: ['spdUp', 'spdDown'] },
  fairies: { fr: 'les tours joués aux géants : affaiblir', bricks: ['atkDown', 'spdDown'] },
  centaurs: { fr: 'la charge : bousculer', bricks: ['push', 'stun'] },
  dryads: { fr: 'soigner la forêt, étrangler l’intrus', bricks: ['regen', 'freeze'] },
  kitsunes: { fr: 'l’illusion : marquer et dissiper', bricks: ['mark', 'dispel'] },
  draenei: { fr: 'la foi pour armure', bricks: ['shield', 'immunity'] },
  lamias: { fr: 'l’enlacement : attirer puis immobiliser', bricks: ['pull', 'stun'] },
}

const ALL_BRICKS = Object.keys(BRICKS) as BrickId[]

// ---------------------------------------------------------------------------
// Assemblage
// ---------------------------------------------------------------------------

const CONDITIONS: Condition[] = [
  { if: 'TARGET_HP_BELOW', pct: 50 },
  { if: 'TARGET_HP_BELOW', pct: 30 },
  { if: 'TARGET_HP_ABOVE', pct: 70 },
  { if: 'TARGET_HAS_DEBUFF' },
  { if: 'CASTER_HP_BELOW', pct: 50 },
  { if: 'ALLY_DEAD' },
]

type Draft = { effects: Effect[]; /** Lignes dont le montant s'ajuste. */ tuned: number[] }

function mainDamage({ rng, card }: Ctx): Effect {
  const scale = pickWeighted(DAMAGE_SCALES[card.archetype], rng)
  const base = SCALE_BASE[scale]
  const hits = rng() < 0.2 ? ms(rng, 2, 3) : 1
  return {
    type: 'DAMAGE',
    [scale]: hits > 1 ? Math.round(base / 2) : base,
    ...(hits > 1 && { hits }),
  }
}

const isTunable = (effect: Effect): boolean =>
  effect.type === 'DAMAGE' || effect.type === 'HEAL' || effect.type === 'SHIELD'

const ALLY_RECIPIENTS: Record<CardArchetype, Weighted<NonNullable<Effect['to']>>> =
  {
    TANK: [
      ['SELF', 5],
      ['ALL_ALLIES', 3],
      ['LOWEST_ALLY', 1],
    ],
    FIGHTER: [
      ['SELF', 7],
      ['ALL_ALLIES', 1],
      ['LOWEST_ALLY', 1],
    ],
    BALANCED: [
      ['SELF', 4],
      ['ALL_ALLIES', 2],
      ['LOWEST_ALLY', 2],
    ],
    ASSASSIN: [['SELF', 1]],
    MAGE: [
      ['SELF', 4],
      ['ALL_ALLIES', 2],
      ['LOWEST_ALLY', 2],
    ],
    RANGER: [
      ['SELF', 5],
      ['ALL_ALLIES', 2],
      ['LOWEST_ALLY', 2],
    ],
    SUPPORT: [
      ['LOWEST_ALLY', 4],
      ['ALL_ALLIES', 5],
      ['SELF', 1],
    ],
  }

/** La brique peut-elle servir sur cette forme, pour cette carte ? */
function usable(id: BrickId, ctx: Ctx): boolean {
  const brick: Brick = BRICKS[id]
  const enemyShape = isEnemyShape(ctx.shape)
  if (brick.side === 'enemy') {
    if (!enemyShape) {
      return false
    }
    // Attirer ou repousser n'a de sens que depuis une forme qui part du lanceur.
    const aimed = ['TARGET', 'TARGET_ADJACENT', 'LINE', 'CONE'].includes(
      ctx.shape.type,
    )
    if ((id === 'push' || id === 'pull') && !aimed) {
      return false
    }
    return id !== 'taunt' || ctx.card.archetype === 'TANK'
  }
  if (brick.selfOnly) {
    return enemyShape || ctx.shape.type === 'SELF'
  }
  // Un don d'énergie à soi seul est refusé par la validation.
  return !(id === 'energyGive' && ctx.shape.type === 'SELF')
}

/** Pose la brique, avec un destinataire quand elle sert l'autre camp. */
function place(id: BrickId, ctx: Ctx): Effect {
  const brick: Brick = BRICKS[id]
  const effect = brick.build(ctx)
  if (brick.side === 'enemy' || !isEnemyShape(ctx.shape)) {
    return effect
  }
  if (brick.selfOnly) {
    return { ...effect, to: 'SELF' }
  }
  let to = pickWeighted(ALLY_RECIPIENTS[ctx.card.archetype], ctx.rng)
  if (id === 'energyGive' && to === 'SELF') {
    to = 'ALL_ALLIES'
  }
  return { ...effect, to }
}

function pickBricks(ctx: Ctx, count: number): BrickId[] {
  const { rng, card } = ctx
  const flavors = (ELEMENT_FLAVORS[card.element] ?? []).filter((id) =>
    usable(id, ctx),
  )
  const twist = (FAMILY_TWISTS[card.family]?.bricks ?? []).filter((id) =>
    usable(id, ctx),
  )
  const any = ALL_BRICKS.filter((id) => usable(id, ctx))
  const chosen: BrickId[] = []
  for (let i = 0; i < count; i++) {
    const roll = rng()
    // La première brique suit l'élément quatre fois sur cinq.
    const pool =
      i === 0 && roll < 0.8 && flavors.length > 0
        ? flavors
        : roll < 0.5 && twist.length > 0
          ? twist
          : any
    const id = pickOne(pool, rng)
    if (!chosen.includes(id)) {
      chosen.push(id)
    }
  }
  return chosen
}

/**
 * Deux lignes qui font la même chose au même destinataire : deux boucliers
 * d'échelles différentes ne se cumulent pas, le second serait perdu.
 */
const sameLine = (a: Effect, b: Effect): boolean =>
  a.type === b.type &&
  a.to === b.to &&
  (a.type !== 'STATUS' || (b.type === 'STATUS' && a.status === b.status)) &&
  (a.type !== 'DAMAGE' || Boolean(a.when) === Boolean(b.when))

function draft(ctx: Ctx): Draft {
  const { rng, card, shape } = ctx
  const enemy = isEnemyShape(shape)
  const effects: Effect[] = []
  const leap =
    card.archetype === 'ASSASSIN' &&
    (shape.type === 'FARTHEST_ENEMY' ||
      (shape.type === 'WEAKEST_ENEMY' && rng() < 0.5))
  if (leap) {
    effects.push({ type: 'LEAP' })
  }
  effects.push(
    enemy ? mainDamage(ctx) : care(rng() < 0.5 ? 'HEAL' : 'SHIELD', ctx),
  )
  // Un second dégât, sous condition, une fois sur dix.
  if (enemy && rng() < 0.1) {
    effects.push({
      type: 'DAMAGE',
      atkPct: 50,
      when: pickOne(CONDITIONS.slice(0, 4), rng),
    })
  }
  // Trois lignes au plus, hors saut : un sort se lit d'un coup d'œil.
  const room = (leap ? 4 : 3) - effects.length
  const count = Math.min(room, rng() < 0.35 ? 2 : 1)
  for (const id of pickBricks(ctx, count)) {
    const placed = place(id, ctx)
    // Une brique sur dix ne vaut que sous condition.
    const effect: Effect =
      enemy && rng() < 0.1
        ? { ...placed, when: pickOne(CONDITIONS, rng) }
        : placed
    // Jamais deux fois la même ligne dans un sort.
    if (!effects.some((e) => sameLine(e, effect))) {
      effects.push(effect)
    }
  }
  // Un gel se pose après tout dégât direct, sinon il se briserait aussitôt.
  effects.sort(
    (a, b) =>
      Number(a.type === 'STATUS' && a.status === 'FREEZE') -
      Number(b.type === 'STATUS' && b.status === 'FREEZE'),
  )
  return {
    effects,
    tuned: effects.flatMap((effect, i) => (isTunable(effect) ? [i] : [])),
  }
}

const PART_KEYS: Scale[] = ['atkPct', 'defPct', 'casterHpPct', 'maxHpPct']

/** Multiplie les montants ajustables par `k`, arrondis au pas de la part. */
function scaleDraft(d: Draft, k: number): Effect[] {
  return d.effects.map((effect, i) => {
    if (!d.tuned.includes(i)) {
      return effect
    }
    const out: Record<string, unknown> = { ...effect }
    for (const key of PART_KEYS) {
      const value = out[key]
      if (typeof value === 'number') {
        const step = SCALE_BASE[key] >= 100 ? 5 : 1
        out[key] = Math.max(step, Math.round((value * k) / step) * step)
      }
    }
    return out as Effect
  })
}

const COSTS: Weighted<number> = [
  [100, 8],
  [80, 1],
  [90, 1],
  [110, 1],
  [120, 1],
]

/** Les corps-à-corps meurent tôt : un élan leur garantit un lancement. */
const HEAD_START: Record<CardArchetype, number> = {
  TANK: 0.6,
  FIGHTER: 0.5,
  ASSASSIN: 0.7,
  BALANCED: 0.3,
  MAGE: 0.1,
  RANGER: 0.1,
  SUPPORT: 0.15,
}

function attempt(code: string, card: RosterCard, n: number): Spell | null {
  const rng = _internals.mulberry32(_internals.hashSeed(`${code}#${n}`))
  const shape = pickWeighted(ARCHETYPE_SHAPES[card.archetype], rng)
  const d = draft({ rng, card, shape })
  const cost = pickWeighted(COSTS, rng)
  const startEnergy =
    rng() < HEAD_START[card.archetype] ? ms(rng, 40, 50, 60) : 0
  const sheet = (k: number): Spell => ({
    id: code.toLowerCase(),
    cost,
    ...(startEnergy > 0 && { startEnergy }),
    shape,
    effects: scaleDraft(d, k),
  })
  // Le budget est linéaire dans les montants : deux mesures donnent la pente.
  const exact = (k: number) =>
    spellBudget(
      { ...sheet(1), effects: scaleExact(d, k) },
      card.archetype,
    )
  const slope = exact(2) - exact(1)
  const fixed = exact(1) - slope
  if (slope <= 0) {
    return null
  }
  const target = budgetTarget(card.archetype) * (0.93 + rng() * 0.14)
  const k = (target - fixed) / slope
  if (k < 0.3 || k > 4) {
    return null
  }
  return sheet(k)
}

/** Comme `scaleDraft`, sans arrondi : pour mesurer la pente du budget. */
function scaleExact(d: Draft, k: number): Effect[] {
  return d.effects.map((effect, i) => {
    if (!d.tuned.includes(i)) {
      return effect
    }
    const out: Record<string, unknown> = { ...effect }
    for (const key of PART_KEYS) {
      if (typeof out[key] === 'number') {
        out[key] = (out[key] as number) * k
      }
    }
    return out as Effect
  })
}

/**
 * Recale les montants d'un sort sur la cible de budget de son archétype, sans
 * toucher à sa structure, à ses durées ni à ses statuts. `null` si rien n'y
 * est ajustable ou si le reste du sort dépasse déjà la cible.
 */
export function refitSpell(
  spell: Spell,
  archetype: CardArchetype,
  /** Part de la cible visée : moins de 1 pour un rôle à contre-emploi. */
  share = 1,
): Spell | null {
  const all: Draft = {
    effects: spell.effects,
    tuned: spell.effects.map((_effect, index) => index),
  }
  const target = budgetTarget(archetype) * share
  const fits = (value: number) =>
    Math.abs(value / target - 1) <= BUDGET_BAND.tolerance + 1e-9
  const exact = (k: number) =>
    spellBudget({ ...spell, effects: scaleExact(all, k) }, archetype)
  const slope = exact(2) - exact(1)
  if (slope <= 1e-9) {
    return fits(exact(1)) ? spell : null
  }
  const k = (target - (exact(1) - slope)) / slope
  if (k <= 0) {
    return null
  }
  const fitted = { ...spell, effects: scaleDraft(all, k) }
  return fits(spellBudget(fitted, archetype)) ? fitted : null
}

// ---------------------------------------------------------------------------
// Noms provisoires
// ---------------------------------------------------------------------------

type Word = [fr: string, en: string]

const HEADS: Record<'strike' | 'zone' | 'care' | 'guard' | 'leap', Word[]> = {
  strike: [
    ['Frappe', 'Strike'],
    ['Lame', 'Blade'],
    ['Coup', 'Blow'],
    ['Assaut', 'Assault'],
    ['Morsure', 'Bite'],
    ['Griffe', 'Claw'],
    ['Estoc', 'Thrust'],
    ['Percée', 'Breach'],
  ],
  zone: [
    ['Souffle', 'Breath'],
    ['Vague', 'Wave'],
    ['Tempête', 'Storm'],
    ['Nuée', 'Swarm'],
    ['Déferlante', 'Surge'],
    ['Onde', 'Pulse'],
    ['Salve', 'Volley'],
    ['Tourbillon', 'Whirl'],
  ],
  care: [
    ['Baume', 'Balm'],
    ['Prière', 'Prayer'],
    ['Rosée', 'Dew'],
    ['Chant', 'Song'],
    ['Étreinte', 'Embrace'],
    ['Source', 'Spring'],
    ['Grâce', 'Grace'],
    ['Veille', 'Vigil'],
  ],
  guard: [
    ['Rempart', 'Rampart'],
    ['Égide', 'Aegis'],
    ['Bastion', 'Bastion'],
    ['Carapace', 'Shell'],
    ['Voile', 'Veil'],
    ['Serment', 'Oath'],
    ['Garde', 'Guard'],
    ['Écorce', 'Bark'],
  ],
  leap: [
    ['Bond', 'Leap'],
    ['Embuscade', 'Ambush'],
    ['Traque', 'Hunt'],
    ['Ruée', 'Rush'],
    ['Fondu', 'Fade'],
    ['Plongeon', 'Dive'],
  ],
}

const COMPLEMENTS: Record<string, Word[]> = {
  FIRE: [
    ['de braise', 'Ember'],
    ['de cendre', 'Ash'],
    ['du brasier', 'Blaze'],
    ['de lave', 'Lava'],
    ['d’étincelles', 'Spark'],
    ['du foyer', 'Hearth'],
    ['de suie', 'Soot'],
    ['de fournaise', 'Furnace'],
  ],
  WATER: [
    ['des marées', 'Tide'],
    ['de givre', 'Frost'],
    ['d’écume', 'Foam'],
    ['de brume', 'Mist'],
    ['du torrent', 'Torrent'],
    ['de grêle', 'Hail'],
    ['des abysses', 'Abyss'],
    ['d’averse', 'Downpour'],
  ],
  EARTH: [
    ['de granit', 'Granite'],
    ['de roche', 'Rock'],
    ['de poussière', 'Dust'],
    ['d’argile', 'Clay'],
    ['de fer', 'Iron'],
    ['du séisme', 'Quake'],
    ['de silex', 'Flint'],
    ['d’ardoise', 'Slate'],
  ],
  NATURE: [
    ['d’épines', 'Thorn'],
    ['de ronces', 'Bramble'],
    ['de sève', 'Sap'],
    ['de mousse', 'Moss'],
    ['de lierre', 'Ivy'],
    ['de pollen', 'Pollen'],
    ['de racines', 'Root'],
    ['de venin', 'Venom'],
  ],
  LIGHT: [
    ['d’aube', 'Dawn'],
    ['de l’aurore', 'Aurora'],
    ['de clarté', 'Radiance'],
    ['du zénith', 'Zenith'],
    ['de halo', 'Halo'],
    ['de lumière', 'Light'],
    ['d’étoile', 'Star'],
    ['de ferveur', 'Fervor'],
  ],
  DARK: [
    ['d’ombre', 'Shadow'],
    ['de minuit', 'Midnight'],
    ['du crépuscule', 'Dusk'],
    ['du néant', 'Void'],
    ['de nuit', 'Night'],
    ['de l’abîme', 'Chasm'],
    ['de tourment', 'Torment'],
    ['de pénombre', 'Gloom'],
  ],
}

function headKind(spell: Spell): keyof typeof HEADS {
  if (spell.effects.some((e) => e.type === 'LEAP')) {
    return 'leap'
  }
  if (isEnemyShape(spell.shape)) {
    return ['TARGET', 'FARTHEST_ENEMY', 'WEAKEST_ENEMY'].includes(
      spell.shape.type,
    )
      ? 'strike'
      : 'zone'
  }
  return spell.effects[0]?.type === 'HEAL' ? 'care' : 'guard'
}

export type Taken = {
  signatures: Set<string>
  namesFr: Set<string>
  namesEn: Set<string>
}

export const emptyTaken = (): Taken => ({
  signatures: new Set(),
  namesFr: new Set(),
  namesEn: new Set(),
})

/** Un nom libre : la famille de mots du sort d'abord, les autres ensuite. */
function nameOf(spell: Spell, card: RosterCard, taken: Taken, rng: Rng): Word {
  const kind = headKind(spell)
  const heads = [
    ...HEADS[kind],
    ...Object.entries(HEADS).flatMap(([k, words]) => (k === kind ? [] : words)),
  ]
  const complements = COMPLEMENTS[card.element] ?? []
  const offset = Math.floor(rng() * complements.length)
  const first = Math.floor(rng() * HEADS[kind].length)
  for (let h = 0; h < heads.length; h++) {
    // On épuise la famille de mots du sort avant d'emprunter aux autres.
    const index =
      h < HEADS[kind].length ? (first + h) % HEADS[kind].length : h
    const head = heads[index] as Word
    for (let c = 0; c < complements.length; c++) {
      const complement = complements[(offset + c) % complements.length] as Word
      const name: Word = [
        `${head[0]} ${complement[0]}`,
        `${complement[1]} ${head[1]}`,
      ]
      if (!(taken.namesFr.has(name[0]) || taken.namesEn.has(name[1]))) {
        return name
      }
    }
  }
  throw new Error(`Plus de nom libre pour l’élément ${card.element}`)
}

export type GeneratedSpell = { nameFr: string; nameEn: string; spell: Spell }

const MAX_ATTEMPTS = 400

/**
 * Le premier jet du sort d'une carte. `taken` reçoit sa signature et ses
 * noms : passer le même objet d'une carte à l'autre garantit l'unicité.
 */
export function generateSpell(
  code: string,
  taken: Taken,
  rules: GridRules,
): GeneratedSpell {
  const card = CARD_ROSTER[code]
  if (!card) {
    throw new Error(`Carte inconnue : ${code}`)
  }
  for (let n = 0; n < MAX_ATTEMPTS; n++) {
    const spell = attempt(code, card, n)
    if (
      !spell ||
      taken.signatures.has(spellSignature(spell)) ||
      !inBudget(spellBudget(spell, card.archetype), card.archetype) ||
      catalogProblem(spell, card, rules)
    ) {
      continue
    }
    const rng = _internals.mulberry32(_internals.hashSeed(`${code}#nom`))
    const [nameFr, nameEn] = nameOf(spell, card, taken, rng)
    taken.signatures.add(spellSignature(spell))
    taken.namesFr.add(nameFr)
    taken.namesEn.add(nameEn)
    return { nameFr, nameEn, spell }
  }
  throw new Error(`Aucun sort trouvé pour ${code} en ${MAX_ATTEMPTS} essais`)
}
