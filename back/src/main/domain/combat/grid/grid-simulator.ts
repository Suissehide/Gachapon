import type { CardArchetype } from '../../../types/domain/combat/archetype.types'
import type { Board } from './board'
import { runGridBattle } from './grid-loop'
import { DEFAULT_GRID_RULES, type GridRules } from './grid-rules'
import { type Cell, cellKey } from './hex'
import { type LoggedStatusId, type Spell, validateSpell } from './spell'

export type GridSide = 'A' | 'B'

export type GridUnit = {
  /** Unique dans le combat, ex. "A0", "B3". */
  id: string
  cell: Cell
  /** PV de départ, qui sont aussi les PV max. */
  hp: number
  atk: number
  def: number
  spd: number
  /** Chance de coup critique, en points de pourcentage. */
  critRate: number
  /** Multiplicateur de critique, en points de pourcentage (150 = ×1,5). */
  critDmg: number
  /** Part de la DEF de la cible ignorée, en points de pourcentage. */
  armorPen: number
  /** Part des dégâts infligés rendue en soin, en points de pourcentage. */
  lifesteal: number
  /** Portée d'attaque en cases, au moins 1. */
  range: number
  /** `false` : ne se déplace jamais (tourelle). */
  mobile: boolean
  element: string | null
  spell?: Spell
  /** `false` : ne frappe jamais (tourelle) ; son ATQ ne sert qu'à son sort. */
  basicAttack?: boolean
  /** Énergie gagnée avec le temps, en plus des attaques et des coups reçus. */
  energyPerSec?: number
  /** Bondit au contact de l'ennemi le plus loin dès le début du combat. */
  openingLeap?: boolean
  /** Un boss ne peut pas être exécuté ; l'écran l'affiche en carte géante. */
  boss?: boolean
  // Affichage seulement : recopiés par les appelants pour l'écran.
  name?: string
  /** Nom anglais d'une unité de contenu ; retiré avant la réponse. */
  nameEn?: string
  /** Nom du sort, pour l'annonce et le journal. */
  spellName?: string
  /** Nom anglais du sort d'une unité de contenu ; retiré avant la réponse. */
  spellNameEn?: string
  imageUrl?: string | null
  rarity?: string | null
  /** Vernis affiché de la carte. */
  variant?: string | null
  level?: number | null
  archetype?: CardArchetype | null
}

export type GridBattleInput = {
  board: Board
  teamA: GridUnit[]
  teamB: GridUnit[]
  seed: string
  rules?: Partial<GridRules>
}

export type GridLogEntry =
  | {
      t: number
      type: 'MOVE'
      unitId: string
      from: Cell
      to: Cell
      durationMs: number
    }
  | {
      t: number
      type: 'ATTACK'
      attackerId: string
      targetId: string
      damage: number
      crit: boolean
      /** Présent seulement s'il diffère de 1. */
      elementMult?: number
      /** Soin du vol de vie réellement reçu, présent seulement s'il est non nul. */
      healed?: number
      /** Part du coup prise par un bouclier, présente seulement si non nulle. */
      absorbed?: number
      /** Riposte : hors de l'horloge d'attaque de l'attaquant. */
      counter?: true
      /** PV de la cible après le coup. */
      targetHp: number
      /** Jauges après le coup, pour les unités qui ont un sort. */
      attackerEnergy?: number
      targetEnergy?: number
    }
  | {
      t: number
      type: 'CAST'
      casterId: string
      spellId: string
      /** Unités touchées par la forme, de la plus proche à la plus lointaine. */
      targetIds: string[]
      /** Cible visée, pour les formes qui partent d'elle. */
      targetId?: string
      /** Cases couvertes, pour les formes de zone. */
      cells?: Cell[]
      /** Temps pendant lequel le lanceur n'agit plus. */
      durationMs: number
    }
  | {
      t: number
      type: 'DAMAGE'
      sourceId: string
      targetId: string
      kind: 'SPELL' | 'DOT' | 'REFLECT' | 'EXECUTE' | 'BOMB'
      damage: number
      crit?: true
      elementMult?: number
      absorbed?: number
      healed?: number
      targetHp: number
      targetEnergy?: number
    }
  | {
      t: number
      type: 'ENERGY'
      sourceId: string
      targetId: string
      /** Variation réelle de la jauge, jamais nulle. */
      delta: number
      targetEnergy: number
    }
  | {
      t: number
      type: 'HEAL'
      sourceId: string
      targetId: string
      healed: number
      targetHp: number
    }
  | {
      t: number
      type: 'STATUS'
      sourceId: string
      targetId: string
      status: LoggedStatusId
      pct?: number
      /** Montant du bouclier, ou dégât par tick. */
      amount?: number
      durationMs: number
      /** Cette pose de dégâts sur la durée a remplacé la plus ancienne. */
      replacedOldest?: true
      /** La pose a été refusée par une immunité. */
      resisted?: 'IMMUNITY' | 'CONTROL'
    }
  /** Fin anticipée ; une fin à l'échéance se déduit de `durationMs`. */
  | { t: number; type: 'STATUS_END'; targetId: string; status: LoggedStatusId }
  | {
      t: number
      type: 'DISPLACE'
      unitId: string
      from: Cell
      to: Cell
      kind: 'PUSH' | 'PULL' | 'LEAP' | 'SWAP'
      /** Indicatif : la case change à l'instant de l'entrée. */
      durationMs: number
    }
  | {
      t: number
      type: 'SUMMON'
      casterId: string
      /** L'unité posée, telle que le moteur la joue. */
      unit: GridUnit
      cell: Cell
    }
  | {
      t: number
      type: 'REVIVE'
      casterId: string
      targetId: string
      cell: Cell
      /** PV de l'unité à son retour. */
      hp: number
    }
  | { t: number; type: 'DEATH'; unitId: string }
  | { t: number; type: 'TIMEOUT' }
  | { t: number; type: 'WIN'; side: GridSide }

export type GridBattleResult = {
  won: GridSide | null
  durationMs: number
  log: GridLogEntry[]
}

export const MAX_GRID_TEAM_SIZE = 5

// ---------------------------------------------------------------------------
// Validation : erreurs de programmation des appelants, qui valident eux-mêmes
// les requêtes des joueurs.
// ---------------------------------------------------------------------------

const TIMINGS = [
  'attackIntervalMs',
  'minAttackIntervalMs',
  'spdRef',
  'moveMs',
  'waitMs',
  'timeoutMs',
  'energyPerAttack',
  'energyPerHpPctLost',
  'castMs',
  'displaceMs',
  'tickMs',
  'maxDotStacks',
  'controlImmunityMs',
  'maxHpDamageCapAtkPct',
  'minStatusMs',
  'spellCost',
] as const

const FINITE_RULES = [
  'defenseK',
  'elementAdvantageMult',
  'elementDisadvantageMult',
  'spellPalierPct',
  'astralSpellPct',
  'bossStatDownMaxPct',
] as const

function validateRules(rules: GridRules): void {
  for (const key of TIMINGS) {
    if (!(rules[key] > 0 && Number.isFinite(rules[key]))) {
      throw new Error(`Règle ${key} invalide : ${rules[key]}`)
    }
  }
  for (const key of FINITE_RULES) {
    if (!Number.isFinite(rules[key])) {
      throw new Error(`Règle ${key} invalide : ${rules[key]}`)
    }
  }
  const critBonus = rules.elementAdvantageCritBonus
  if (!(critBonus >= 0 && Number.isFinite(critBonus))) {
    throw new Error(`Règle elementAdvantageCritBonus invalide : ${critBonus}`)
  }
}

function validateBoard(board: Board): Set<string> {
  const cells = new Set(board.cells.map(cellKey))
  for (const c of [...board.deployA, ...board.deployB]) {
    if (!cells.has(cellKey(c))) {
      throw new Error(`Case de déploiement hors plateau : ${cellKey(c)}`)
    }
  }
  for (const c of board.obstacles ?? []) {
    if (cells.has(cellKey(c))) {
      throw new Error(`Obstacle sur une case praticable : ${cellKey(c)}`)
    }
  }
  return cells
}

const UNIT_STATS = [
  'hp',
  'atk',
  'def',
  'spd',
  'critRate',
  'critDmg',
  'armorPen',
  'lifesteal',
  'range',
] as const

function validateUnit(unit: GridUnit, rules: GridRules): void {
  // Une stat non finie rendrait l'unité intuable ou ferait planter le ciblage.
  for (const key of UNIT_STATS) {
    if (!Number.isFinite(unit[key])) {
      throw new Error(`Unité ${unit.id} : ${key} invalide (${unit[key]})`)
    }
  }
  if (!(unit.range >= 1 && unit.hp > 0 && unit.spd > 0)) {
    throw new Error(`Unité ${unit.id} : portée, PV ou vitesse invalide`)
  }
  const perSec = unit.energyPerSec ?? 0
  if (!(perSec >= 0 && Number.isFinite(perSec))) {
    throw new Error(`Unité ${unit.id} : energyPerSec invalide (${perSec})`)
  }
  // Sans attaque, un sort ne se charge qu'avec le temps. Une unité sans
  // attaque ni sort est une cible inerte (mannequin).
  if (unit.basicAttack === false && unit.spell && perSec <= 0) {
    throw new Error(
      `Unité ${unit.id} : sans attaque, son sort ne se charge jamais`,
    )
  }
  if (unit.spell) {
    validateSpell(unit.spell, unit, rules)
  }
}

function validateTeam(
  team: GridUnit[],
  deploy: Cell[],
  ids: Set<string>,
  rules: GridRules,
): void {
  if (team.length > MAX_GRID_TEAM_SIZE) {
    throw new Error(`Équipe de plus de ${MAX_GRID_TEAM_SIZE} unités`)
  }
  const free = new Set(deploy.map(cellKey))
  for (const unit of team) {
    validateUnit(unit, rules)
    if (unit.id.includes('+')) {
      throw new Error(`Unité ${unit.id} : identifiant réservé aux invocations`)
    }
    if (ids.has(unit.id)) {
      throw new Error(`Identifiant en double : ${unit.id}`)
    }
    ids.add(unit.id)
    // Une case prise est retirée : deux unités ne peuvent pas la partager.
    if (!free.delete(cellKey(unit.cell))) {
      throw new Error(`Unité ${unit.id} : case de départ invalide ou occupée`)
    }
  }
}

export function simulateGridBattle(input: GridBattleInput): GridBattleResult {
  const rules: GridRules = { ...DEFAULT_GRID_RULES, ...input.rules }
  validateRules(rules)
  validateBoard(input.board)
  const ids = new Set<string>()
  validateTeam(input.teamA, input.board.deployA, ids, rules)
  validateTeam(input.teamB, input.board.deployB, ids, rules)

  if (input.teamA.length === 0 || input.teamB.length === 0) {
    if (input.teamA.length === input.teamB.length) {
      return { won: null, durationMs: 0, log: [] }
    }
    const side: GridSide = input.teamA.length > 0 ? 'A' : 'B'
    return { won: side, durationMs: 0, log: [{ t: 0, type: 'WIN', side }] }
  }

  return runGridBattle(input, rules)
}
