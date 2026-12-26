import type {
  EquipmentInstance,
  EquipmentSetDefinition,
} from '../api/equipment.api'
import type {
  Card,
  CardArchetype,
  CardVariant,
} from '../constants/card.constant'
import {
  aggregateEquipmentBonuses,
  cardStuffStats,
  computePower,
  displayStatBases,
  displayStats,
  palierMultiplier,
  type StatCurve,
  type StuffStatBonuses,
  statAtLevel,
} from './cardStats'

/**
 * Logique de l'atelier « Équiper » : stats d'une carte pour un équipement
 * SIMULÉ (aperçu avant d'équiper), valeur en combat de ces stats selon le
 * build choisi, et équipement conseillé. Pur — tout ce qui vient du serveur (sets,
 * baseline, échelle de niveau) est passé en argument.
 */

export type LabStat =
  | 'hp'
  | 'atk'
  | 'def'
  | 'spd'
  | 'critRate'
  | 'critDmg'
  | 'armorPen'
  | 'lifesteal'

export const LAB_STATS: LabStat[] = [
  'hp',
  'atk',
  'def',
  'spd',
  'critRate',
  'critDmg',
  'armorPen',
  'lifesteal',
]

/** PV/ATQ/DEF/VIT sont des valeurs brutes, le reste des points de %. */
export const PCT_STATS = new Set<LabStat>([
  'critRate',
  'critDmg',
  'armorPen',
  'lifesteal',
])

export type LabTotals = Record<LabStat, number> & { power: number }

export type LabContext = {
  card: Card
  level: number
  finishes: CardVariant[]
  palier: number
  userCardId: string
  levelScale: number
  curve: StatCurve
  setDefs: EquipmentSetDefinition[]
  baseline: StuffStatBonuses
  /** Seuil K de la réduction de dégâts `DEF / (K + DEF)`. */
  defenseK: number
}

/** Stats finales de la carte pour l'inventaire donné — même chemin que `CombatPanel`. */
export function labTotals(
  items: EquipmentInstance[],
  ctx: LabContext,
): LabTotals {
  const bonuses = aggregateEquipmentBonuses(
    items,
    ctx.userCardId,
    ctx.levelScale,
    ctx.setDefs,
  )
  const s = displayStats(
    ctx.card,
    ctx.level,
    ctx.finishes,
    ctx.palier,
    bonuses,
    ctx.curve,
  )
  const stuff = cardStuffStats(
    items,
    ctx.userCardId,
    ctx.levelScale,
    ctx.setDefs,
    ctx.baseline,
  )
  const classic = { hp: s.pv, atk: s.atq, def: s.def, spd: s.vit }
  return { ...classic, ...stuff, power: computePower(classic) }
}

/** Stats de la carte sans aucun équipement (colonne « Base »). */
export function labBase(ctx: LabContext): LabTotals {
  const b = displayStatBases(
    ctx.card,
    ctx.level,
    ctx.finishes,
    ctx.palier,
    ctx.curve,
  )
  const classic = { hp: b.pv, atk: b.atq, def: b.def, spd: b.vit }
  return { ...classic, ...ctx.baseline, power: computePower(classic) }
}

/**
 * Inventaire tel qu'il serait si `piece` passait sur la carte : l'occupant
 * actuel de son emplacement est retiré, la pièce quitte la carte qui la
 * portait (le serveur fait de même à l'équipement).
 */
export function withPiece(
  items: EquipmentInstance[],
  piece: EquipmentInstance,
  userCardId: string,
): EquipmentInstance[] {
  return items.map((i) => {
    if (i.id === piece.id) {
      return { ...i, equippedOnId: userCardId }
    }
    if (i.slot === piece.slot && i.equippedOnId === userCardId) {
      return { ...i, equippedOnId: null }
    }
    return i
  })
}

export type BuildId =
  | 'advised'
  | 'damage'
  | 'crit'
  | 'survival'
  | 'speed'
  | 'custom'

export const BUILD_IDS: BuildId[] = [
  'advised',
  'damage',
  'crit',
  'survival',
  'speed',
  'custom',
]

/**
 * Ce qu'un build cherche : la part des dégâts et celle de la survie dans la
 * valeur d'une carte, plus un accent facultatif sur certaines stats.
 */
export type BuildWeights = {
  offense: number
  survival: number
  accent: Partial<Record<LabStat, number>>
}

/**
 * Part des dégâts dans la valeur de chaque archétype, le reste allant à la
 * survie. Mesuré en simulant des combats 5 contre 5 sur la grille : ce qu'un
 * même tirage d'ATQ % et de PV % ajoute au taux de victoire de la carte.
 */
const OFFENSE_SHARE: Record<CardArchetype, number> = {
  TANK: 0.25,
  FIGHTER: 0.35,
  ASSASSIN: 0.43,
  BALANCED: 0.51,
  RANGER: 0.58,
  SUPPORT: 0.61,
  MAGE: 0.74,
}

/** Accent des stats visées à la main, de la première à la troisième. */
const CUSTOM_ACCENTS = [1, 0.65, 0.4]
export const MAX_TARGETS = CUSTOM_ACCENTS.length

export function buildWeights(
  build: BuildId,
  archetype: CardArchetype,
  targets: LabStat[],
): BuildWeights {
  const offense = OFFENSE_SHARE[archetype]
  const advised = { offense, survival: 1 - offense, accent: {} }
  switch (build) {
    case 'damage':
      return { offense: 0.8, survival: 0.2, accent: {} }
    case 'crit':
      return {
        offense: 0.7,
        survival: 0.3,
        accent: { critRate: 0.4, critDmg: 0.4 },
      }
    case 'survival':
      return { offense: 0.2, survival: 0.8, accent: {} }
    case 'speed':
      return { ...advised, accent: { spd: 0.6 } }
    case 'custom':
      return {
        ...advised,
        accent: Object.fromEntries(
          targets.map((k, i) => [k, CUSTOM_ACCENTS[i] ?? 0]),
        ),
      }
    default:
      return advised
  }
}

/** Tirage moyen d'une sous-stat, en points de % (en % de gain pour PV à VIT). */
const TYPICAL_ROLL: Record<LabStat, number> = {
  hp: 5.5,
  atk: 5.5,
  def: 5.5,
  spd: 5.5,
  critRate: 3.5,
  critDmg: 7,
  armorPen: 4,
  lifesteal: 1.5,
}

/** DEF de niveau 1 d'un adversaire moyen, équipement compris. */
const TYPICAL_ENEMY_DEF = 55

/** DEF d'un adversaire moyen du niveau et du palier de la carte. */
function enemyDef(ctx: LabContext): number {
  return (
    statAtLevel(TYPICAL_ENEMY_DEF, ctx.level, ctx.curve) *
    palierMultiplier(ctx.palier, ctx.curve)
  )
}

/**
 * Valeur en combat d'une carte pour un build, en échelle logarithmique : un
 * écart de 0,1 vaut environ 10 % de mieux, quelles que soient les stats. Suit
 * les formules du moteur (`grid-damage.ts`) : dégâts par seconde, critique et
 * pénétration compris, et PV effectifs. Un point de taux crit vaut donc plus
 * quand les dégâts crit sont déjà hauts, et inversement.
 */
export function combatValue(
  totals: LabTotals,
  weights: BuildWeights,
  ctx: LabContext,
): number {
  const critChance = Math.min(100, totals.critRate) / 100
  const crit = 1 + critChance * (totals.critDmg / 100 - 1)
  const pierced = enemyDef(ctx) * (1 - totals.armorPen / 100)
  const dps =
    totals.atk *
    totals.spd *
    crit *
    (ctx.defenseK / (ctx.defenseK + pierced)) *
    // Le vol de vie prolonge la carte à hauteur des dégâts qu'elle inflige.
    (1 + totals.lifesteal / 300)
  const bulk = totals.hp * (1 + totals.def / ctx.defenseK)
  const accent = LAB_STATS.reduce((sum, k) => {
    const weight = weights.accent[k] ?? 0
    return sum + weight * statProgress(k, totals[k])
  }, 0)
  const total =
    weights.offense +
    weights.survival +
    Object.values(weights.accent).reduce((sum, w) => sum + w, 0)
  return (
    (weights.offense * Math.log(Math.max(dps, 1)) +
      weights.survival * Math.log(Math.max(bulk, 1)) +
      accent) /
    total
  )
}

/**
 * Niveau d'une stat isolée, sur une échelle commune où un tirage moyen de
 * n'importe quelle stat ajoute à peu près autant (≈ 0,055).
 */
function statProgress(k: LabStat, value: number): number {
  return PCT_STATS.has(k)
    ? (value / TYPICAL_ROLL[k]) * (TYPICAL_ROLL.atk / 100)
    : Math.log(Math.max(value, 1))
}

/** Gain d'un changement pour le build, en % (négatif si la carte y perd). */
export function buildGain(
  next: LabTotals,
  cur: LabTotals,
  weights: BuildWeights,
  ctx: LabContext,
): number {
  const d = combatValue(next, weights, ctx) - combatValue(cur, weights, ctx)
  return (Math.exp(d) - 1) * 100
}

/**
 * Stats qui servent vraiment le build, de la plus utile à la moins utile :
 * celles dont un tirage moyen rapporte au moins la moitié du meilleur.
 */
export function usefulStats(
  totals: LabTotals,
  weights: BuildWeights,
  ctx: LabContext,
): LabStat[] {
  const gains = LAB_STATS.map((k) => {
    const roll = TYPICAL_ROLL[k]
    const raised = PCT_STATS.has(k)
      ? totals[k] + roll
      : totals[k] * (1 + roll / 100)
    return {
      k,
      gain: buildGain({ ...totals, [k]: raised }, totals, weights, ctx),
    }
  }).sort((a, b) => b.gain - a.gain)
  const floor = (gains[0]?.gain ?? 0) / 2
  return gains.filter((g) => g.gain > 0 && g.gain >= floor).map((g) => g.k)
}

/** Ajoute ou retire une stat visée ; au-delà du maximum, la dernière cède. */
export function toggleTarget(targets: LabStat[], k: LabStat): LabStat[] {
  if (targets.includes(k)) {
    return targets.filter((x) => x !== k)
  }
  return targets.length >= MAX_TARGETS
    ? [...targets.slice(0, MAX_TARGETS - 1), k]
    : [...targets, k]
}

/**
 * « Équipement conseillé » : pour chaque emplacement, la pièce LIBRE (ou déjà
 * portée par la carte) qui rapporte le plus au build. Un glouton seul reste bloqué avant un set (aucune
 * pièce de set ne gagne seule) : on le relance donc depuis l'équipement
 * actuel ET depuis chaque set posé d'office, et on garde le meilleur.
 * Renvoie les seules pièces à poser (celles déjà portées sont omises).
 */
export function adviseLoadout(
  items: EquipmentInstance[],
  ctx: LabContext,
  weights: BuildWeights,
  slots: readonly string[],
): EquipmentInstance[] {
  const ucId = ctx.userCardId
  const score = (sim: EquipmentInstance[]) =>
    combatValue(labTotals(sim, ctx), weights, ctx)
  // Libres seulement : on ne déshabille jamais une autre carte.
  const usable = (piece: EquipmentInstance) => {
    const orig = items.find((i) => i.id === piece.id)?.equippedOnId
    return orig === null || orig === ucId
  }
  // Meilleur inventaire en ne changeant que `slot` (ou `sim` tel quel).
  const bestInSlot = (sim: EquipmentInstance[], slot: string) => {
    let best = sim
    let bestScore = score(sim)
    const options = sim.filter(
      (p) => p.slot === slot && p.equippedOnId !== ucId && usable(p),
    )
    for (const piece of options) {
      const next = withPiece(sim, piece, ucId)
      const s = score(next)
      if (s > bestScore + 1e-6) {
        best = next
        bestScore = s
      }
    }
    return best
  }
  const greedy = (start: EquipmentInstance[]) => {
    let sim = start
    for (let pass = 0; pass < 3; pass++) {
      for (const slot of slots) {
        sim = bestInSlot(sim, slot)
      }
    }
    return sim
  }
  // Départ « set posé d'office » : la meilleure pièce libre du set à chaque
  // emplacement où il en existe une.
  const seeded = (setKey: string) =>
    slots.reduce((sim, slot) => {
      const piece = sim
        .filter((i) => i.slot === slot && i.setKey === setKey && usable(i))
        .sort(
          (a, b) =>
            score(withPiece(sim, b, ucId)) - score(withPiece(sim, a, ucId)),
        )[0]
      return piece ? withPiece(sim, piece, ucId) : sim
    }, items)

  const candidates = [
    greedy(items),
    ...ctx.setDefs.map((def) => greedy(seeded(def.key))),
  ]
  const best = candidates.reduce((a, b) => (score(b) > score(a) + 1e-6 ? b : a))
  if (score(best) <= score(items) + 1e-6) {
    return []
  }
  return best.filter(
    (i) =>
      i.equippedOnId === ucId &&
      items.find((o) => o.id === i.id)?.equippedOnId !== ucId,
  )
}
