// Calibration du contenu sur la grille : le joueur de référence du harnais
// historique (prisma/seed/balance-calibration.ts) joué avec de vraies cartes,
// la mesure d'un taux de victoire et la recherche d'une échelle de difficulté.
// Partagé par scripts/grid-fit-content.ts et les tests de garde.

import {
  BASE_STATS,
  campaignProfile,
  mulberry32,
  profileCards,
  type ReferenceProfile,
  referencePieces,
  SET_DEFS,
  towerFloorProfile,
} from '../../../prisma/seed/balance-calibration'
import {
  ELEMENTS,
  type Element,
  elementRelation,
} from '../../main/domain/combat/element'
import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import type { EquippedPiece } from '../../main/domain/combat/equipped-card-stats'
import { defaultFormation } from '../../main/domain/combat/grid/formation'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../main/domain/combat/grid/grid-unit-builder'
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

/** Étale trois valeurs sur `size` places : la place j prend la valeur j×3/size. */
export function spread<T>(three: readonly T[], size: number): T[] {
  return Array.from(
    { length: size },
    (_, j) => three[Math.floor((j * three.length) / size)] as T,
  )
}

/** La première carte du roster de ce rôle à cette rareté, ou à la suivante. */
function rosterCode(rarity: CardRarity, archetype: CardArchetype): string {
  for (const r of RARITIES.slice(RARITIES.indexOf(rarity))) {
    const found = Object.keys(CARD_ROSTER).find(
      (code) =>
        CARD_ROSTER[code]?.rarity === r &&
        CARD_ROSTER[code]?.archetype === archetype,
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
  opts: { size: 3 | 4 | 5; element: Element | null; seed: number },
): GridUnit[] {
  const rng = mulberry32(opts.seed)
  const cards = spread(profileCards(profile), opts.size)
  const roles = REFERENCE_ROLES.slice(0, opts.size)
  const cells = defaultFormation(roles)
  return cards.map((card, i) => {
    const code = rosterCode(card.rarity as CardRarity, roles[i] as CardArchetype)
    const unit = toGridUnit(
      {
        id: `A${i}`,
        cell: cells[i] as GridUnit['cell'],
        code,
        level: card.level,
        palier: Math.min(7, Math.max(1, Math.ceil(card.level / 10))),
        finishes: [],
        pieces: referencePieces(profile, rng) as EquippedPiece[],
        setDefs: SET_DEFS,
        baseStats: BASE_STATS,
        spell: cardSpell(code).spell,
      },
      DEFAULT_GRID_RULES,
    )
    return { ...unit, element: opts.element }
  })
}

// ---------------------------------------------------------------------------
// Mesure
// ---------------------------------------------------------------------------

/**
 * Part des combats que gagne le camp A. Un combat fini au temps compte comme
 * perdu : le joueur n'a pas vaincu.
 */
export function gridWinRate(opts: {
  player: (seed: number) => GridUnit[]
  enemies: GridUnit[]
  runs: number
  tag: string
}): number {
  let wins = 0
  for (let i = 0; i < opts.runs; i++) {
    const { won } = simulateGridBattle({
      board: DEFAULT_BOARD,
      teamA: opts.player(i),
      teamB: opts.enemies,
      seed: `${opts.tag}-${i}`,
    })
    wins += won === 'A' ? 1 : 0
  }
  return wins / opts.runs
}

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

/**
 * L'échelle qui donne le taux de victoire `target`, par dichotomie : plus
 * l'échelle monte, moins le joueur gagne. `reached: false` quand la cible est
 * hors de ce que les bornes permettent ; `scale` est alors la borne la plus
 * proche.
 */
export function fitScale(opts: {
  target: number
  winRateAt: (scale: number) => number
  lo?: number
  hi?: number
  steps?: number
}): Fit {
  // Niveaux et équipement multiplient les stats du joueur par plus de cent
  // entre le premier et le dernier chapitre : les bornes couvrent cet écart.
  let lo = opts.lo ?? 0.05
  let hi = opts.hi ?? 5000
  const atLo = opts.winRateAt(lo)
  if (atLo < opts.target) {
    return { scale: lo, winRate: atLo, reached: false }
  }
  const atHi = opts.winRateAt(hi)
  if (atHi > opts.target) {
    return { scale: hi, winRate: atHi, reached: false }
  }
  let best: Fit = { scale: lo, winRate: atLo, reached: true }
  for (let step = 0; step < (opts.steps ?? 14); step++) {
    // Les échelles se comparent en rapport, pas en écart : milieu géométrique.
    const mid = Math.sqrt(lo * hi)
    const winRate = opts.winRateAt(mid)
    if (
      Math.abs(winRate - opts.target) < Math.abs(best.winRate - opts.target)
    ) {
      best = { scale: mid, winRate, reached: true }
    }
    if (winRate > opts.target) {
      lo = mid
    } else {
      hi = mid
    }
  }
  return best
}

// ---------------------------------------------------------------------------
// Les combats du jeu, joués par le joueur de référence
// ---------------------------------------------------------------------------

const RUNS = 60

function rate(
  profile: ReferenceProfile,
  size: 3 | 4 | 5,
  enemies: GridUnit[],
  runs: number,
  tag: string,
): number {
  const element = counterElementOf(enemies)
  return gridWinRate({
    player: (seed) => gridReferenceTeam(profile, { size, element, seed }),
    enemies,
    runs,
    tag,
  })
}

export const campaignWinRateOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  runs = RUNS,
): number =>
  rate(
    campaignProfile(chapter, index),
    stageSize(chapter),
    campaignEncounter(chapter, index, scale),
    runs,
    `campagne-${chapter}-${index}`,
  )

export const wandererWinRateOnGrid = (
  chapter: number,
  index: number,
  scale?: number,
  runs = RUNS,
): number =>
  rate(
    campaignProfile(chapter, index),
    stageSize(chapter),
    wandererEncounter(chapter, index, scale),
    runs,
    `errant-${chapter}-${index}`,
  )

export const towerWinRateOnGrid = (
  element: TowerElement,
  floor: number,
  scale?: number,
  runs = RUNS,
): number =>
  rate(
    towerFloorProfile(floor),
    5,
    towerEncounter(element, floor, scale),
    runs,
    `tour-${element}-${floor}`,
  )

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
