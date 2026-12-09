import { elementMultiplier } from '../element'
import { castSpell, leap } from './effects'
import {
  attackInterval,
  energyField,
  type Fighter,
  finishHit,
  heal,
  hurt,
  lowest,
  newFighter,
  pick,
  type Sim,
  stat,
  strike,
} from './fighter'
import { defenseFactor } from './grid-damage'
import type { GridRules } from './grid-rules'
import type {
  GridBattleInput,
  GridBattleResult,
  GridSide,
} from './grid-simulator'
import { type Cell, cellKey, firstStepsToward, hexDistance } from './hex'
import { hashSeed, mulberry32 } from './rng'
import {
  type ActiveStatus,
  type Bomb,
  controlledUntil,
  type Dot,
  getStatus,
  isControlled,
} from './statuses'

type Action =
  | { kind: 'attack'; target: Fighter }
  | { kind: 'move'; to: Cell; target: Fighter }
  | { kind: 'hold'; until: number }

/** Ce qui arrive ensuite : l'action d'une unité, ou un tick qu'elle porte. */
type Upcoming = {
  at: number
  fighter: Fighter
  dot?: Dot
  regen?: ActiveStatus
  bomb?: Bomb
}

function upcomingOf(fighter: Fighter): Upcoming[] {
  const list: Upcoming[] = [{ at: fighter.nextAt, fighter }]
  for (const dot of fighter.book.dots) {
    list.push({ at: dot.nextAt, fighter, dot })
  }
  // Le dernier tick d'une régénération tombe à son échéance, incluse.
  const regen = fighter.book.list.find(
    (s) => s.nextAt !== undefined && s.nextAt <= s.until,
  )
  if (regen?.nextAt !== undefined) {
    list.push({ at: regen.nextAt, fighter, regen })
  }
  const bomb = fighter.book.bomb
  if (bomb) {
    list.push({ at: bomb.at, fighter, bomb })
  }
  return list
}

/** Le prochain événement ; la graine départage les instants égaux. */
function nextUpcoming(sim: Sim): Upcoming {
  const all = sim.fighters.filter((f) => f.alive).flatMap(upcomingOf)
  const tied = lowest(all, (e) => e.at)
  return tied.length === 1 ? (tied[0] as Upcoming) : pick(tied, sim.rng)
}

function tickDot(sim: Sim, target: Fighter, dot: Dot): void {
  const res = hurt(sim, target, dot.perTick, {})
  sim.log.push({
    t: sim.now,
    type: 'DAMAGE',
    sourceId: dot.sourceId,
    targetId: target.unit.id,
    kind: 'DOT',
    damage: res.damage,
    ...(res.absorbed > 0 && { absorbed: res.absorbed }),
    targetHp: target.hp,
    ...energyField('targetEnergy', target, sim.now),
  })
  finishHit(sim, target, res.ended)
  dot.nextAt += sim.rules.tickMs
  if (dot.nextAt > dot.until) {
    target.book.dots = target.book.dots.filter((d) => d !== dot)
  }
}

function tickRegen(sim: Sim, target: Fighter, regen: ActiveStatus): void {
  const healed = heal(sim, target, (target.maxHp * regen.pct) / 100)
  if (healed > 0) {
    sim.log.push({
      t: sim.now,
      type: 'HEAL',
      sourceId: regen.sourceId,
      targetId: target.unit.id,
      healed,
      targetHp: target.hp,
    })
  }
  regen.nextAt = sim.now + sim.rules.tickMs
}

/** La bombe frappe son porteur et ses voisins de camp : défense et élément. */
function explode(sim: Sim, bearer: Fighter, bomb: Bomb): void {
  const { now, rules } = sim
  bearer.book.bomb = null
  const around = sim.fighters.filter(
    (f) =>
      f !== bearer &&
      f.alive &&
      f.side === bearer.side &&
      hexDistance(f.cell, bearer.cell) === 1,
  )
  for (const target of [bearer, ...around]) {
    // Une invocation est peut-être déjà tombée avec son lanceur.
    if (!target.alive) {
      continue
    }
    const elementMult = elementMultiplier(
      bomb.element,
      target.unit.element,
      rules.elementAdvantageMult,
      rules.elementDisadvantageMult,
    )
    const amount =
      bomb.raw *
      elementMult *
      defenseFactor(stat(target, 'def', now), bomb.armorPen, rules)
    const res = hurt(sim, target, Math.max(1, Math.round(amount)), {
      direct: true,
    })
    sim.log.push({
      t: now,
      type: 'DAMAGE',
      sourceId: bomb.sourceId,
      targetId: target.unit.id,
      kind: 'BOMB',
      damage: res.damage,
      ...(elementMult !== 1 && { elementMult }),
      ...(res.absorbed > 0 && { absorbed: res.absorbed }),
      targetHp: target.hp,
      ...energyField('targetEnergy', target, now),
    })
    finishHit(sim, target, res.ended)
  }
}

const enemiesOf = (sim: Sim, actor: Fighter): Fighter[] =>
  sim.fighters.filter((f) => f.alive && f.side !== actor.side)

/**
 * La cible précédente tant qu'elle reste à portée : un ennemi qui surgit plus
 * près ne la fait pas lâcher. Sinon la plus proche ; à distance égale celle
 * qui a le moins de PV, puis un tirage.
 */
function nearestTarget(sim: Sim, actor: Fighter, enemies: Fighter[]): Fighter {
  const locked = enemies.find(
    (e) =>
      e.unit.id === actor.targetId &&
      hexDistance(actor.cell, e.cell) <= actor.unit.range,
  )
  if (locked) {
    return locked
  }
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
function chooseAction(
  sim: Sim,
  actor: Fighter,
  target: Fighter,
  enemies: Fighter[],
): Action {
  const { now } = sim
  const wait: Action = { kind: 'hold', until: now + sim.rules.waitMs }
  if (hexDistance(actor.cell, target.cell) <= actor.unit.range) {
    if (!canHit(actor)) {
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

const canHit = (f: Fighter): boolean =>
  f.unit.basicAttack !== false && f.unit.atk > 0

/** La cible riposte-t-elle à une attaque de base de `actor` ? */
function counters(sim: Sim, actor: Fighter, target: Fighter): boolean {
  return (
    getStatus(target.book, 'COUNTER', sim.now) !== undefined &&
    !isControlled(target.book, sim.now) &&
    canHit(target) &&
    hexDistance(actor.cell, target.cell) <= target.unit.range
  )
}

function attack(sim: Sim, actor: Fighter, target: Fighter): void {
  // Décidé avant le coup : un gel brisé par ce coup ne permet pas de riposter.
  const riposte = counters(sim, actor, target)
  strike(sim, actor, target, stat(actor, 'atk', sim.now), { kind: 'ATTACK' })
  if (riposte && target.alive) {
    // Hors horloge d'attaque, et une riposte n'appelle pas de riposte.
    strike(sim, target, actor, stat(target, 'atk', sim.now), {
      kind: 'ATTACK',
      counter: true,
    })
  }
  actor.targetId = target.unit.id
  actor.attackReadyAt = sim.now + attackInterval(actor, sim)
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
    t: sim.now,
    type: 'MOVE',
    unitId: actor.unit.id,
    from: actor.cell,
    to: action.to,
    durationMs: sim.rules.moveMs,
  })
  actor.cell = action.to
  actor.targetId = action.target.unit.id
  actor.busyUntil = sim.now + sim.rules.moveMs
  actor.nextAt = actor.busyUntil
}

/**
 * Le bond d'ouverture : l'unité reste en place le temps que les lignes
 * s'engagent (elle ne frappe que qui vient à portée), puis saute sur l'ennemi
 * le plus loin. Vrai si cela occupe son tour.
 */
function openingLeap(sim: Sim, actor: Fighter, enemies: Fighter[]): boolean {
  if (actor.leapAt === null) {
    return false
  }
  if (sim.now < actor.leapAt) {
    if (
      enemies.some((e) => hexDistance(actor.cell, e.cell) <= actor.unit.range)
    ) {
      return false
    }
    actor.nextAt = actor.leapAt
    return true
  }
  actor.leapAt = null
  const from = actor.cell
  leap(
    sim,
    actor,
    pick(
      lowest(enemies, (e) => -hexDistance(actor.cell, e.cell)),
      sim.rng,
    ),
  )
  if (actor.cell === from) {
    return false
  }
  actor.busyUntil = sim.now + sim.rules.displaceMs
  actor.nextAt = actor.busyUntil
  return true
}

/** Le tour d'une unité : son sort s'il est prêt, sinon attaque ou déplacement. */
function act(sim: Sim, actor: Fighter): void {
  const controlEnd = controlledUntil(actor.book, sim.now)
  if (controlEnd !== null) {
    actor.nextAt = controlEnd
    return
  }
  const taunt = getStatus(actor.book, 'TAUNT', sim.now)
  const taunter = enemiesOf(sim, actor).find(
    (e) => e.unit.id === taunt?.sourceId,
  )
  // Sous provocation, il n'existe plus qu'un ennemi : le provocateur.
  const enemies = taunter ? [taunter] : enemiesOf(sim, actor)
  if (!taunter && openingLeap(sim, actor, enemies)) {
    return
  }
  const target = nearestTarget(sim, actor, enemies)
  const inRange = hexDistance(actor.cell, target.cell) <= actor.unit.range
  if (castSpell(sim, actor, inRange ? target : null)) {
    actor.busyUntil = sim.now + sim.rules.castMs
    actor.nextAt = actor.busyUntil
    return
  }
  execute(sim, actor, chooseAction(sim, actor, target, enemies))
}

/**
 * Le camp qui l'emporte, s'il y en a un : celui qui reste seul en vie, ou
 * celui qui a abattu tous les boss d'en face (ses totems tombent avec lui).
 */
function winnerOf(sim: Sim): GridSide | null {
  for (const side of ['A', 'B'] as const) {
    const bosses = sim.fighters.filter((f) => f.side === side && f.unit.boss)
    if (bosses.length > 0 && bosses.every((f) => !f.alive)) {
      return side === 'A' ? 'B' : 'A'
    }
  }
  const sides = new Set(sim.fighters.filter((f) => f.alive).map((f) => f.side))
  return sides.size === 1 ? ([...sides][0] as GridSide) : null
}

/** Le boss abattu, ce qui restait de son camp (ses totems) tombe avec lui. */
function fellSurvivors(sim: Sim, won: GridSide): void {
  for (const f of sim.fighters) {
    if (f.alive && f.side !== won) {
      f.alive = false
      f.diedAt = sim.now
      sim.log.push({ t: sim.now, type: 'DEATH', unitId: f.unit.id })
    }
  }
}

/**
 * Tout le monde se met en marche ensemble ; seule la première attaque est
 * décalée, pour que les équipes ne frappent pas au même instant.
 */
function startFighter(sim: Sim, f: Fighter): void {
  f.attackReadyAt = Math.floor(sim.rng() * attackInterval(f, sim))
  if (f.unit.openingLeap && f.unit.mobile) {
    f.leapAt = sim.rules.openingLeapMs
  }
}

/** Déroule un combat dont l'entrée est déjà validée et les équipes non vides. */
export function runGridBattle(
  input: GridBattleInput,
  rules: GridRules,
): GridBattleResult {
  const rng = mulberry32(hashSeed(input.seed))
  const sim: Sim = {
    fighters: [
      ...input.teamA.map((u) => newFighter(u, 'A')),
      ...input.teamB.map((u) => newFighter(u, 'B')),
    ],
    board: input.board.cells,
    cells: new Set(input.board.cells.map(cellKey)),
    rules,
    rng,
    log: [],
    now: 0,
  }
  for (const f of sim.fighters) {
    startFighter(sim, f)
  }

  while (true) {
    const next = nextUpcoming(sim)
    const t = next.at
    if (t > rules.timeoutMs) {
      sim.log.push({ t: rules.timeoutMs, type: 'TIMEOUT' })
      return { won: null, durationMs: rules.timeoutMs, log: sim.log }
    }
    sim.now = t
    if (next.dot) {
      tickDot(sim, next.fighter, next.dot)
    } else if (next.regen) {
      tickRegen(sim, next.fighter, next.regen)
    } else if (next.bomb) {
      explode(sim, next.fighter, next.bomb)
    } else {
      act(sim, next.fighter)
    }
    const won = winnerOf(sim)
    if (won) {
      fellSurvivors(sim, won)
      sim.log.push({ t, type: 'WIN', side: won })
      return { won, durationMs: t, log: sim.log }
    }
  }
}
