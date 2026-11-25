import { _internals } from '../battle-simulator.domain'
import { basicHit } from './grid-damage'
import type { GridRules } from './grid-rules'
import type {
  GridBattleInput,
  GridBattleResult,
  GridLogEntry,
  GridSide,
  GridUnit,
} from './grid-simulator'
import { type Cell, cellKey, firstStepsToward, hexDistance } from './hex'

/** État d'une unité pendant le combat, distinct de sa fiche d'entrée. */
type Fighter = {
  unit: GridUnit
  side: GridSide
  hp: number
  cell: Cell
  alive: boolean
  /** Instant de sa prochaine action, en ms simulées. */
  nextAt: number
  /** Instant à partir duquel elle peut frapper. */
  attackReadyAt: number
  attackIntervalMs: number
  targetId: string | null
}

type Sim = {
  fighters: Fighter[]
  cells: Set<string>
  rules: GridRules
  rng: () => number
  log: GridLogEntry[]
}

type Action =
  | { kind: 'attack'; target: Fighter }
  | { kind: 'move'; to: Cell; target: Fighter }
  | { kind: 'hold'; until: number }

function toFighter(
  unit: GridUnit,
  side: GridSide,
  rules: GridRules,
  rng: () => number,
): Fighter {
  const attackIntervalMs = Math.max(
    rules.minAttackIntervalMs,
    (rules.attackIntervalMs * rules.spdRef) / unit.spd,
  )
  return {
    unit,
    side,
    hp: unit.hp,
    cell: unit.cell,
    alive: true,
    // Tout le monde se met en marche ensemble ; seule la première attaque
    // est décalée, pour que les équipes ne frappent pas au même instant.
    nextAt: 0,
    attackReadyAt: Math.floor(rng() * attackIntervalMs),
    attackIntervalMs,
    targetId: null,
  }
}

const pick = <T>(pool: T[], rng: () => number): T =>
  pool[Math.floor(rng() * pool.length)] as T

/** Garde les éléments de plus petite valeur. */
function lowest<T>(pool: T[], value: (item: T) => number): T[] {
  const min = Math.min(...pool.map(value))
  return pool.filter((item) => value(item) === min)
}

/** L'unité vivante qui agit le plus tôt ; la graine départage les égalités. */
function nextActor(sim: Sim): Fighter {
  const alive = sim.fighters.filter((f) => f.alive)
  const tied = lowest(alive, (f) => f.nextAt)
  return tied.length === 1 ? (tied[0] as Fighter) : pick(tied, sim.rng)
}

const enemiesOf = (sim: Sim, actor: Fighter): Fighter[] =>
  sim.fighters.filter((f) => f.alive && f.side !== actor.side)

/**
 * Le plus proche ; à distance égale la cible précédente, puis celle qui a le
 * moins de PV, puis un tirage.
 */
function nearestTarget(sim: Sim, actor: Fighter, enemies: Fighter[]): Fighter {
  const closest = lowest(enemies, (e) => hexDistance(actor.cell, e.cell))
  const previous = closest.find((e) => e.unit.id === actor.targetId)
  if (previous) {
    return previous
  }
  const weakest = lowest(closest, (e) => e.hp)
  return weakest.length === 1 ? (weakest[0] as Fighter) : pick(weakest, sim.rng)
}

/**
 * Premier pas vers une case d'où `target` est à portée, s'il existe un chemin.
 * Entre plusieurs plus courts chemins, la graine choisit : un ordre fixe
 * ferait dépendre l'issue de l'orientation de la formation.
 */
function stepToward(sim: Sim, actor: Fighter, target: Fighter): Cell | null {
  const taken = new Set(
    sim.fighters.filter((f) => f.alive).map((f) => cellKey(f.cell)),
  )
  const steps = firstStepsToward(
    actor.cell,
    (c) => hexDistance(c, target.cell) <= actor.unit.range,
    (c) => sim.cells.has(cellKey(c)) && !taken.has(cellKey(c)),
  )
  if (steps.length <= 1) {
    return steps[0] ?? null
  }
  return pick(steps, sim.rng)
}

function chooseMove(
  sim: Sim,
  actor: Fighter,
  preferred: Fighter,
  enemies: Fighter[],
): Action | null {
  // La cible la plus proche d'abord ; si elle est inaccessible, les autres
  // par distance croissante.
  const others = enemies
    .filter((e) => e !== preferred)
    .sort(
      (a, b) =>
        hexDistance(actor.cell, a.cell) - hexDistance(actor.cell, b.cell),
    )
  for (const target of [preferred, ...others]) {
    const to = stepToward(sim, actor, target)
    if (to) {
      return { kind: 'move', to, target }
    }
  }
  return null
}

/** Décide de l'action sans rien modifier. */
function chooseAction(sim: Sim, actor: Fighter): Action {
  const now = actor.nextAt
  const wait: Action = { kind: 'hold', until: now + sim.rules.waitMs }
  const enemies = enemiesOf(sim, actor)
  const target = nearestTarget(sim, actor, enemies)
  if (hexDistance(actor.cell, target.cell) <= actor.unit.range) {
    if (actor.unit.atk <= 0) {
      return wait
    }
    return now >= actor.attackReadyAt
      ? { kind: 'attack', target }
      : { kind: 'hold', until: actor.attackReadyAt }
  }
  if (!actor.unit.mobile) {
    return wait
  }
  return chooseMove(sim, actor, target, enemies) ?? wait
}

function attack(sim: Sim, actor: Fighter, target: Fighter): void {
  const t = actor.nextAt
  const hit = basicHit(actor.unit, target.unit, sim.rules, sim.rng())
  target.hp = Math.max(0, target.hp - hit.damage)
  const healed = Math.min(hit.lifesteal, actor.unit.hp - actor.hp)
  actor.hp += healed
  sim.log.push({
    t,
    type: 'ATTACK',
    attackerId: actor.unit.id,
    targetId: target.unit.id,
    damage: hit.damage,
    crit: hit.crit,
    ...(hit.elementMult !== 1 && { elementMult: hit.elementMult }),
    ...(healed > 0 && { healed }),
    targetHp: target.hp,
  })
  if (target.hp === 0) {
    target.alive = false
    sim.log.push({ t, type: 'DEATH', unitId: target.unit.id })
  }
  actor.targetId = target.unit.id
  actor.attackReadyAt = t + actor.attackIntervalMs
  actor.nextAt = actor.attackReadyAt
}

function execute(sim: Sim, actor: Fighter, action: Action): void {
  if (action.kind === 'hold') {
    actor.nextAt = action.until
    return
  }
  if (action.kind === 'attack') {
    attack(sim, actor, action.target)
    return
  }
  // La case d'arrivée est occupée dès le début du pas.
  sim.log.push({
    t: actor.nextAt,
    type: 'MOVE',
    unitId: actor.unit.id,
    from: actor.cell,
    to: action.to,
    durationMs: sim.rules.moveMs,
  })
  actor.cell = action.to
  actor.targetId = action.target.unit.id
  actor.nextAt += sim.rules.moveMs
}

/** Déroule un combat dont l'entrée est déjà validée et les équipes non vides. */
export function runGridBattle(
  input: GridBattleInput,
  rules: GridRules,
): GridBattleResult {
  const rng = _internals.mulberry32(_internals.hashSeed(input.seed))
  const sim: Sim = {
    fighters: [
      ...input.teamA.map((u) => toFighter(u, 'A', rules, rng)),
      ...input.teamB.map((u) => toFighter(u, 'B', rules, rng)),
    ],
    cells: new Set(input.board.cells.map(cellKey)),
    rules,
    rng,
    log: [],
  }

  while (true) {
    const actor = nextActor(sim)
    const t = actor.nextAt
    if (t > rules.timeoutMs) {
      sim.log.push({ t: rules.timeoutMs, type: 'TIMEOUT' })
      return { won: null, durationMs: rules.timeoutMs, log: sim.log }
    }
    execute(sim, actor, chooseAction(sim, actor))
    if (enemiesOf(sim, actor).length === 0) {
      sim.log.push({ t, type: 'WIN', side: actor.side })
      return { won: actor.side, durationMs: t, log: sim.log }
    }
  }
}
