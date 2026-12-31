// Calibration du contenu sur la grille : le joueur de référence du harnais
// historique (prisma/seed/balance-calibration.ts) joué avec de vraies cartes,
// la mesure d'un taux de victoire et la recherche d'une échelle de difficulté.
// Partagé par scripts/grid-fit-content.ts et les tests de garde.

import {
  campaignBoard,
  towerBoard,
  WANDERER_BOARD_ID,
} from '../../main/domain/content/monsters/encounter-boards'
import {
  BASE_STATS,
  campaignProfile,
  mulberry32,
  profileCards,
  type ReferenceProfile,
  referencePieces,
  SET_DEFS,
  TOWER_COUNTER_CARDS,
  ENDGAME_TOWER_FLOORS,
  towerFloorProfile,
} from '../../../prisma/seed/balance-calibration'
import {
  ELEMENTS,
  type Element,
  elementRelation,
  isAstralElement,
} from '../../main/domain/combat/element'
import {
  BOARDS,
  type Board,
  DEFAULT_BOARD,
} from '../../main/domain/combat/grid/board'
import {
  computeEquippedCardStats,
  type EquippedPiece,
} from '../../main/domain/combat/equipped-card-stats'
import {
  defaultFormation,
  seatUnits,
} from '../../main/domain/combat/grid/formation'
import {
  GRID_ARCHETYPE,
  GRID_STAT_REFERENCE,
} from '../../main/domain/combat/grid/grid-card-stats'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../main/domain/combat/grid/grid-unit-builder'
import {
  LEGACY_CHAPTERS,
  PRESTIGE_CHAPTER,
  STAGES_PER_CHAPTER,
} from '../../main/domain/content/campaign.definitions'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import {
  campaignEncounter,
  raidEncounter,
  stageSize,
  towerEncounter,
  wandererEncounter,
} from '../../main/domain/content/monsters/encounters'
import { cardSpell } from '../../main/domain/content/spells/catalog'
import type { TowerElement } from '../../main/domain/tower/tower-slots'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'
import type { CardRarity } from '../../main/types/domain/gacha/gacha.types'
import { CALIBRATION_SPELLS } from './calibration-spells'

/** Les rôles du joueur de référence, dans l'ordre où son équipe grandit. */
const REFERENCE_ROLES: readonly CardArchetype[] = [
  'FIGHTER',
  'MAGE',
  'SUPPORT',
  'TANK',
  'RANGER',
]

const RARITIES: readonly CardRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
]

/**
 * Les multiplicateurs de rareté sur lesquels les ennemis ont été réglés. Le
 * jeu a renforcé épique et légendaire ensuite (`GRID_RARITY_MULT`), sans
 * nouveau réglage : le joueur de référence garde ceux-ci, sinon les ennemis
 * suivraient et le gain des cartes s'annulerait.
 */
const CALIBRATION_RARITY_MULT: Record<CardRarity, number> = {
  COMMON: 1,
  UNCOMMON: 1.09,
  RARE: 1.18,
  EPIC: 1.28,
  LEGENDARY: 1.38,
}

function calibrationBase(code: string) {
  const { rarity, archetype } = CARD_ROSTER[code]!
  const role = GRID_ARCHETYPE[archetype]
  const of = (key: 'hp' | 'atk' | 'def') =>
    Math.round(
      GRID_STAT_REFERENCE[key] * role[key] * CALIBRATION_RARITY_MULT[rarity],
    )
  return {
    baseHp: of('hp'),
    baseAtk: of('atk'),
    baseDef: of('def'),
    baseSpd: role.spd,
  }
}

/** Étale trois valeurs sur `size` places : la place j prend la valeur j×3/size. */
export function spread<T>(three: readonly T[], size: number): T[] {
  return Array.from(
    { length: size },
    (_, j) => three[Math.floor((j * three.length) / size)] as T,
  )
}

/**
 * La première carte du roster de ce rôle à cette rareté, ou à la suivante.
 * Jamais une carte Lumière ou Ténèbres : leur sort renforcé rendrait le
 * joueur de référence plus fort que celui qui n'en a pas.
 */
function rosterCode(rarity: CardRarity, archetype: CardArchetype): string {
  for (const r of RARITIES.slice(RARITIES.indexOf(rarity))) {
    const found = Object.keys(CARD_ROSTER).find(
      (code) =>
        CARD_ROSTER[code]?.rarity === r &&
        CARD_ROSTER[code]?.archetype === archetype &&
        !isAstralElement(CARD_ROSTER[code]?.element),
    )
    if (found) {
      return found
    }
  }
  throw new Error(`Aucune carte ${archetype} à partir de ${rarity}`)
}

/**
 * L'équipe du joueur de référence, prête à combattre côté A. Ses cartes
 * prennent `element` quel que soit le leur : le harnais suppose un joueur qui
 * contre l'élément d'en face.
 */
export function gridReferenceTeam(
  profile: ReferenceProfile,
  opts: {
    size: 3 | 4 | 5
    element: Element | null
    seed: number
    /** Cartes qui prennent `element`, dans l'ordre des rôles ; toutes sinon. */
    counterCards?: number
  },
): GridUnit[] {
  const rng = mulberry32(opts.seed)
  const cards = spread(profileCards(profile), opts.size)
  const roles = REFERENCE_ROLES.slice(0, opts.size)
  const cells = defaultFormation(roles)
  return cards.map((card, i) => {
    const code = rosterCode(card.rarity as CardRarity, roles[i] as CardArchetype)
    const build = {
      level: card.level,
      palier: Math.min(7, Math.max(1, Math.ceil(card.level / 10))),
      finishes: [],
      pieces: referencePieces(profile, rng) as EquippedPiece[],
      setDefs: SET_DEFS,
      baseStats: BASE_STATS,
    }
    const unit = toGridUnit(
      {
        ...build,
        id: `A${i}`,
        cell: cells[i] as GridUnit['cell'],
        code,
        spell:
          (profile.reinforced ? undefined : CALIBRATION_SPELLS[code]) ??
          cardSpell(code).spell,
      },
      DEFAULT_GRID_RULES,
    )
    const counters = i < (opts.counterCards ?? opts.size)
    const element = counters ? opts.element : null
    if (profile.reinforced) {
      return { ...unit, element }
    }
    const stats = computeEquippedCardStats({
      ...build,
      ...calibrationBase(code),
    })
    return {
      ...unit,
      hp: Math.round(stats.hp),
      atk: Math.round(stats.atk),
      def: Math.round(stats.def),
      element,
    }
  })
}

// ---------------------------------------------------------------------------
// Mesure
// ---------------------------------------------------------------------------

export type Outcome = { win: number; loss: number; timeout: number }

/**
 * Parts de victoires, de défaites et de combats finis au temps du camp A.
 * `fresh` décale toutes les graines : des combats que le réglage n'a pas vus.
 */
export function gridOutcome(opts: {
  player: (seed: number) => GridUnit[]
  enemies: GridUnit[]
  runs: number
  tag: string
  fresh?: boolean
  /** Le plateau du combat ; la plaine si rien n'est dit. */
  board?: Board
}): Outcome {
  const offset = opts.fresh ? 1_000_000 : 0
  let win = 0
  let timeout = 0
  for (let i = 0; i < opts.runs; i++) {
    const board = opts.board ?? DEFAULT_BOARD
    const { won } = simulateGridBattle({
      board,
      teamA: seatUnits(opts.player(i + offset), board.deployA),
      teamB: seatUnits(opts.enemies, board.deployB),
      seed: `${opts.tag}-${i + offset}`,
    })
    win += won === 'A' ? 1 : 0
    timeout += won === null ? 1 : 0
  }
  return {
    win: win / opts.runs,
    loss: (opts.runs - win - timeout) / opts.runs,
    timeout: timeout / opts.runs,
  }
}

/** Part des combats gagnés : un combat fini au temps n'est pas une victoire. */
export const gridWinRate = (
  opts: Parameters<typeof gridOutcome>[0],
): number => gridOutcome(opts).win

/** L'élément qui contre l'élément le plus présent en face, s'il y en a un. */
export function counterElementOf(units: readonly GridUnit[]): Element | null {
  const counts = new Map<string, number>()
  for (const u of units) {
    if (u.element) {
      counts.set(u.element, (counts.get(u.element) ?? 0) + 1)
    }
  }
  const dominant = ELEMENTS.reduce<Element | null>(
    (best, el) =>
      (counts.get(el) ?? 0) > (best ? (counts.get(best) ?? 0) : 0) ? el : best,
    null,
  )
  return dominant
    ? (ELEMENTS.find((el) => elementRelation(el, dominant) === 'ADVANTAGE') ??
        null)
    : null
}

export type Fit = { scale: number; winRate: number; reached: boolean }

/** Écart au-delà duquel une cible n'est pas tenue pour atteinte. */
export const FIT_TOLERANCE = 0.05

/**
 * L'échelle qui donne le taux de victoire `target`, par dichotomie : plus
 * l'échelle monte, moins le joueur gagne. `round` fait chercher sur les
 * valeurs qui seront écrites : le taux rendu est celui de l'échelle rendue.
 * `reached: false` quand aucune échelle essayée n'approche la cible — hors
 * des bornes, ou parce que le taux saute par-dessus.
 */
export function fitScale(opts: {
  target: number
  winRateAt: (scale: number) => number
  lo?: number
  hi?: number
  steps?: number
  round?: (scale: number) => number
  tolerance?: number
}): Fit {
  const round = opts.round ?? ((scale: number) => scale)
  const at = (scale: number): Fit => {
    const rounded = round(scale)
    return { scale: rounded, winRate: opts.winRateAt(rounded), reached: false }
  }
  // Niveaux et équipement multiplient les stats du joueur par plus de cent
  // entre le premier et le dernier chapitre : les bornes couvrent cet écart.
  let lo = opts.lo ?? 0.05
  let hi = opts.hi ?? 5000
  const atLo = at(lo)
  if (atLo.winRate < opts.target) {
    return atLo
  }
  const atHi = at(hi)
  if (atHi.winRate > opts.target) {
    return atHi
  }
  let best: Fit | null = null
  for (let step = 0; step < (opts.steps ?? 14); step++) {
    // Les échelles se comparent en rapport, pas en écart : milieu géométrique.
    const mid = at(Math.sqrt(lo * hi))
    if (
      !best ||
      Math.abs(mid.winRate - opts.target) <=
        Math.abs(best.winRate - opts.target)
    ) {
      best = mid
    }
    if (mid.winRate > opts.target) {
      lo = mid.scale
    } else {
      hi = mid.scale
    }
  }
  const found = best ?? atLo
  return {
    ...found,
    reached:
      Math.abs(found.winRate - opts.target) <=
      (opts.tolerance ?? FIT_TOLERANCE) + 1e-9,
  }
}

// ---------------------------------------------------------------------------
// Les combats du jeu, joués par le joueur de référence
// ---------------------------------------------------------------------------

const RUNS = 200

export type MeasureOptions = { runs?: number; fresh?: boolean }

/**
 * Le meilleur résultat du joueur de référence parmi ses équipes possibles.
 * Sur la grille, une carte plus rare mais de palier inférieur est parfois
 * moins forte que celle qu'elle remplace dans le profil : le joueur garde
 * alors l'équipe qui gagne le plus.
 */
function outcome(
  profiles: readonly ReferenceProfile[],
  size: 3 | 4 | 5,
  enemies: GridUnit[],
  tag: string,
  opts: MeasureOptions,
  board: Board,
  counterCards?: number,
): Outcome {
  const element = counterElementOf(enemies)
  const results = profiles.map((profile) =>
    gridOutcome({
      player: (seed) =>
        gridReferenceTeam(profile, {
          size,
          element,
          seed,
          ...(counterCards !== undefined && { counterCards }),
        }),
      enemies,
      runs: opts.runs ?? RUNS,
      tag,
      board,
      ...(opts.fresh && { fresh: true }),
    }),
  )
  return results.reduce((best, r) => (r.win > best.win ? r : best))
}

/** Le joueur d'un niveau, et celui de la fin du contenu d'origine au-delà. */
const campaignProfiles = (chapter: number, index: number) =>
  chapter > PRESTIGE_CHAPTER
    ? [campaignProfile(chapter, index)]
    : chapter > LEGACY_CHAPTERS
    ? [
        campaignProfile(LEGACY_CHAPTERS, STAGES_PER_CHAPTER),
        campaignProfile(chapter, index),
      ]
    : [campaignProfile(chapter, index)]

const ORIGINAL_TOWER_FLOORS = 10
const towerProfiles = (floor: number) =>
  floor > ENDGAME_TOWER_FLOORS
    ? [towerFloorProfile(floor)]
    : floor > ORIGINAL_TOWER_FLOORS
    ? [towerFloorProfile(ORIGINAL_TOWER_FLOORS), towerFloorProfile(floor)]
    : [towerFloorProfile(floor)]

export const campaignOutcomeOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  opts: MeasureOptions = {},
): Outcome =>
  outcome(
    campaignProfiles(chapter, index),
    stageSize(chapter),
    campaignEncounter(chapter, index, scale),
    `campagne-${chapter}-${index}`,
    opts,
    campaignBoard(chapter, index),
  )

export const wandererOutcomeOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  opts: MeasureOptions = {},
): Outcome =>
  outcome(
    campaignProfiles(chapter, index),
    stageSize(chapter),
    wandererEncounter(chapter, index, scale),
    `errant-${chapter}-${index}`,
    opts,
    BOARDS[WANDERER_BOARD_ID],
  )

export const towerOutcomeOnGrid = (
  element: TowerElement,
  floor: number,
  scale?: number,
  opts: MeasureOptions = {},
): Outcome =>
  outcome(
    towerProfiles(floor),
    5,
    towerEncounter(element, floor, scale),
    `tour-${element}-${floor}`,
    opts,
    towerBoard(element, floor),
    TOWER_COUNTER_CARDS,
  )

export const campaignWinRateOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  runs?: number,
): number =>
  campaignOutcomeOnGrid(chapter, index, scale, { ...(runs && { runs }) }).win

export const wandererWinRateOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  runs?: number,
): number =>
  wandererOutcomeOnGrid(chapter, index, scale, { ...(runs && { runs }) }).win

export const towerWinRateOnGrid = (
  element: TowerElement,
  floor: number,
  scale?: number,
  runs?: number,
): number =>
  towerOutcomeOnGrid(element, floor, scale, { ...(runs && { runs }) }).win

// ---------------------------------------------------------------------------
// Raid
// ---------------------------------------------------------------------------

/** PV du boss pendant une attaque : assez pour qu'il ne tombe jamais. */
const RAID_SIM_HP = 1_000_000_000

/**
 * Le joueur de référence du raid : épiques de niveau 50 à l'équipement
 * épique, dont une seule carte contre l'élément du boss.
 */
function raidTeam(element: TowerElement, seed: number): GridUnit[] {
  const counter = counterElementOf(raidEncounter(element, RAID_SIM_HP))
  return gridReferenceTeam(towerFloorProfile(5), {
    size: 5,
    element: null,
    seed,
  }).map((unit, i) => (i === 0 ? { ...unit, element: counter } : unit))
}

/** Dégâts infligés au boss et durée d'une attaque de raid, en moyenne. */
export function raidAttackOnGrid(
  element: TowerElement,
  scale: number,
  runs = 40,
): { damage: number; durationMs: number } {
  let damage = 0
  let durationMs = 0
  for (let i = 0; i < runs; i++) {
    const result = simulateGridBattle({
      board: DEFAULT_BOARD,
      teamA: raidTeam(element, i),
      teamB: raidEncounter(element, RAID_SIM_HP, scale),
      seed: `raid-${element}-${i}`,
    })
    durationMs += result.durationMs
    for (const entry of result.log) {
      if (
        (entry.type === 'ATTACK' || entry.type === 'DAMAGE') &&
        entry.targetId === 'B0'
      ) {
        damage += entry.damage
      }
    }
  }
  return { damage: damage / runs, durationMs: durationMs / runs }
}
