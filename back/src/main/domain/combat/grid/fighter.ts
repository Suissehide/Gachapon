import { basicHit, lifestealOf } from './grid-damage'
import type { GridRules } from './grid-rules'
import type { GridLogEntry, GridSide, GridUnit } from './grid-simulator'
import { type Cell, cellKey, hexDistance, sameCell } from './hex'
import type { LoggedStatusId } from './spell'
import {
  activeShield,
  emptyBook,
  getStatus,
  isControlled,
  removeStatus,
  type StatusBook,
  statMultiplier,
} from './statuses'

/** État d'une unité pendant le combat, distinct de sa fiche d'entrée. */
export type Fighter = {
  unit: GridUnit
  side: GridSide
  hp: number
  maxHp: number
  cell: Cell
  alive: boolean
  /** Instant de sa prochaine action, en ms simulées. */
  nextAt: number
  /** Fin du pas ou du lancement en cours : elle ne peut pas agir avant. */
  busyUntil: number
  /** Instant à partir duquel elle peut frapper. */
  attackReadyAt: number
  targetId: string | null
  /** Instant de son bond d'ouverture, tant qu'il n'a pas eu lieu. */
  leapAt: number | null
  book: StatusBook
  energy: number
  /** Instant jusqu'auquel l'énergie gagnée avec le temps est comptée. */
  energyAt: number
  /** A déjà reçu un don d'énergie depuis son dernier lancement. */
  energyGiven: boolean
  /** Pour une invocation : l'unité qui l'a posée, et dont elle suit le sort. */
  summonerId?: string
  /** Nombre d'invocations déjà posées par cette unité. */
  summoned: number
  /** Instant de sa dernière mort. */
  diedAt?: number
  /** Déjà relevée une fois : elle ne le sera plus. */
  revived: boolean
}

export type Sim = {
  fighters: Fighter[]
  /** Cases praticables, et leurs clés pour les tests d'appartenance. */
  board: Cell[]
  cells: Set<string>
  rules: GridRules
  rng: () => number
  log: GridLogEntry[]
  /** Instant de l'événement en cours. */
  now: number
}

export const isFree = (sim: Sim, cell: Cell): boolean =>
  sim.cells.has(cellKey(cell)) &&
  !sim.fighters.some((f) => f.alive && sameCell(f.cell, cell))

export const pick = <T>(pool: T[], rng: () => number): T =>
  pool[Math.floor(rng() * pool.length)] as T

/** Garde les éléments de plus petite valeur. */
export function lowest<T>(pool: T[], value: (item: T) => number): T[] {
  const min = Math.min(...pool.map(value))
  return pool.filter((item) => value(item) === min)
}

/** La case praticable libre la plus proche de `from` ; la graine départage. */
export function nearestFreeCell(sim: Sim, from: Cell): Cell | null {
  const free = sim.board.filter((cell) => isFree(sim, cell))
  if (free.length === 0) {
    return null
  }
  const closest = lowest(free, (cell) => hexDistance(from, cell))
  return closest.length === 1 ? (closest[0] as Cell) : pick(closest, sim.rng)
}

export function newFighter(unit: GridUnit, side: GridSide): Fighter {
  return {
    unit,
    side,
    hp: unit.hp,
    maxHp: unit.hp,
    cell: unit.cell,
    alive: true,
    nextAt: 0,
    busyUntil: 0,
    attackReadyAt: 0,
    targetId: null,
    leapAt: null,
    book: emptyBook(),
    energy: unit.spell?.startEnergy ?? 0,
    energyAt: 0,
    energyGiven: false,
    summoned: 0,
    revived: false,
  }
}

const STAT_OF = { atk: 'ATK', def: 'DEF', spd: 'SPD' } as const

/** Stat effective, bonus et malus actifs compris. */
export const stat = (f: Fighter, key: 'atk' | 'def' | 'spd', now: number) =>
  f.unit[key] * statMultiplier(f.book, STAT_OF[key], now)

/** Intervalle jusqu'à la prochaine attaque, à la vitesse du moment. */
export const attackInterval = (f: Fighter, sim: Sim): number =>
  Math.max(
    sim.rules.minAttackIntervalMs,
    Math.round(
      (sim.rules.attackIntervalMs * sim.rules.spdRef) / stat(f, 'spd', sim.now),
    ),
  )

// ---------------------------------------------------------------------------
// Énergie
// ---------------------------------------------------------------------------

/**
 * Compte l'énergie gagnée avec le temps jusqu'à `now`. Le temps passé sous
 * contrôle ne rapporte rien : à appeler avant de poser un contrôle.
 */
export function settleEnergy(f: Fighter, now: number): void {
  // Une unité posée en cours de combat ne compte rien avant son entrée.
  if (now < f.energyAt) {
    return
  }
  const perSec = f.unit.energyPerSec ?? 0
  const spell = f.unit.spell
  if (spell && perSec > 0) {
    const from = Math.max(f.energyAt, Math.min(f.book.lastControlEnd, now))
    f.energy = Math.min(spell.cost, f.energy + (perSec * (now - from)) / 1000)
  }
  f.energyAt = now
}

export function gainEnergy(f: Fighter, amount: number, now: number): void {
  const spell = f.unit.spell
  if (!spell || isControlled(f.book, now)) {
    return
  }
  settleEnergy(f, now)
  f.energy = Math.min(spell.cost, f.energy + amount)
}

/** Jauge à journaliser ; `undefined` pour une unité sans sort. */
export function energyOf(f: Fighter, now: number): number | undefined {
  if (!f.unit.spell) {
    return undefined
  }
  settleEnergy(f, now)
  return Math.round(f.energy * 100) / 100
}

// ---------------------------------------------------------------------------
// Dégâts et soins : tout ce qui retire ou rend des PV passe par ici.
// ---------------------------------------------------------------------------

/** Rend à l'unité la main qu'un contrôle lui avait prise. */
export function wake(f: Fighter, now: number): void {
  f.nextAt = Math.max(now, f.busyUntil)
}

export type Hurt = {
  /** Dégât après la marque, avant bouclier. */
  damage: number
  /** PV réellement retirés. */
  lost: number
  absorbed: number
  /** Statuts que le coup a fait tomber, à journaliser après lui. */
  ended: LoggedStatusId[]
}

/**
 * Retire des PV à `target` : marque, invincibilité, bouclier, puis PV.
 * `direct` : attaque ou sort, par opposition à un tick. `raw` : dégât renvoyé,
 * qui ignore la marque et laisse au moins 1 PV.
 */
export function hurt(
  sim: Sim,
  target: Fighter,
  amount: number,
  kind: { direct?: boolean; raw?: boolean },
): Hurt {
  const { now } = sim
  const book = target.book
  const mark = kind.raw ? undefined : getStatus(book, 'MARK', now)
  const damage = mark ? Math.round(amount * (1 + mark.pct / 100)) : amount
  const ended: LoggedStatusId[] = []
  let absorbed = 0
  let lost = 0
  if (!getStatus(book, 'INVINCIBLE', now)) {
    const shield = activeShield(book, now)
    if (shield) {
      absorbed = Math.min(shield.amount, damage)
      shield.amount -= absorbed
      if (shield.amount === 0) {
        book.shield = null
        ended.push('SHIELD')
      }
    }
    // Un dégât renvoyé ne tue pas ; un dernier souffle retient son porteur.
    const floor = kind.raw || getStatus(book, 'ENDURE', now) ? 1 : 0
    lost = Math.max(0, Math.min(target.hp - floor, damage - absorbed))
    target.hp -= lost
    gainEnergy(
      target,
      (lost / target.maxHp) * 100 * sim.rules.energyPerHpPctLost,
      now,
    )
  }
  if (kind.direct && removeStatus(book, 'FREEZE', now)) {
    ended.push('FREEZE')
    wake(target, now)
  }
  return { damage, lost, absorbed, ended }
}

/** Rend des PV, anti-soin compris ; renvoie le soin réellement reçu. */
export function heal(sim: Sim, target: Fighter, amount: number): number {
  const anti = getStatus(target.book, 'ANTI_HEAL', sim.now)?.pct ?? 0
  const wanted = Math.round(amount * (1 - Math.min(100, anti) / 100))
  const healed = Math.max(0, Math.min(wanted, target.maxHp - target.hp))
  target.hp += healed
  return healed
}

export function logStatusEnd(
  sim: Sim,
  target: Fighter,
  status: LoggedStatusId,
): void {
  sim.log.push({
    t: sim.now,
    type: 'STATUS_END',
    targetId: target.unit.id,
    status,
  })
}

/** Lève les provocations posées par une unité qui vient de mourir. */
function releaseTaunts(sim: Sim, dead: Fighter): void {
  for (const f of sim.fighters) {
    const taunt = f.alive && getStatus(f.book, 'TAUNT', sim.now)
    if (taunt && taunt.sourceId === dead.unit.id) {
      removeStatus(f.book, 'TAUNT', sim.now)
      logStatusEnd(sim, f, 'TAUNT')
    }
  }
}

/** À appeler après l'entrée de journal d'un dégât : statuts tombés, mort. */
export function finishHit(sim: Sim, target: Fighter, ended: LoggedStatusId[]) {
  for (const status of ended) {
    logStatusEnd(sim, target, status)
  }
  if (target.hp === 0 && target.alive) {
    target.alive = false
    target.diedAt = sim.now
    sim.log.push({ t: sim.now, type: 'DEATH', unitId: target.unit.id })
    releaseTaunts(sim, target)
    // Ses invocations la suivent dans le même instant : un camp ne tient
    // jamais sur des invocations seules.
    for (const f of sim.fighters) {
      if (f.alive && f.summonerId === target.unit.id) {
        f.hp = 0
        finishHit(sim, f, [])
      }
    }
  }
}

/** Renvoie à `onto` une part des PV qu'il vient de retirer à `from`. */
function reflect(sim: Sim, from: Fighter, onto: Fighter, amount: number): void {
  if (amount <= 0 || !onto.alive) {
    return
  }
  const res = hurt(sim, onto, amount, { raw: true })
  sim.log.push({
    t: sim.now,
    type: 'DAMAGE',
    sourceId: from.unit.id,
    targetId: onto.unit.id,
    kind: 'REFLECT',
    damage: res.damage,
    ...(res.absorbed > 0 && { absorbed: res.absorbed }),
    targetHp: onto.hp,
    ...energyField('targetEnergy', onto, sim.now),
  })
  finishHit(sim, onto, res.ended)
}

export const energyField = <K extends string>(
  key: K,
  f: Fighter,
  now: number,
) => {
  const energy = energyOf(f, now)
  return energy === undefined ? {} : ({ [key]: energy } as Record<K, number>)
}

export type DirectHit = {
  kind: 'ATTACK' | 'SPELL'
  crit: boolean
  elementMult: number
  /** Le coup rend-il des PV à sa source par vol de vie ? */
  lifesteal: boolean
  counter?: boolean
}

/**
 * Applique un dégât direct déjà calculé : PV, vol de vie, énergie, journal,
 * mort, puis renvoi.
 */
export function directDamage(
  sim: Sim,
  source: Fighter,
  target: Fighter,
  amount: number,
  hit: DirectHit,
): void {
  const { now } = sim
  const reflected = getStatus(target.book, 'REFLECT', now)?.pct ?? 0
  const res = hurt(sim, target, amount, { direct: true })
  const healed = hit.lifesteal
    ? heal(sim, source, lifestealOf(res.lost, source.unit.lifesteal))
    : 0
  if (hit.kind === 'ATTACK' && !hit.counter) {
    gainEnergy(source, sim.rules.energyPerAttack, now)
  }
  const shared = {
    t: now,
    targetId: target.unit.id,
    damage: res.damage,
    ...(hit.elementMult !== 1 && { elementMult: hit.elementMult }),
    ...(res.absorbed > 0 && { absorbed: res.absorbed }),
    ...(healed > 0 && { healed }),
    targetHp: target.hp,
    ...energyField('targetEnergy', target, now),
  }
  if (hit.kind === 'ATTACK') {
    sim.log.push({
      ...shared,
      type: 'ATTACK',
      attackerId: source.unit.id,
      crit: hit.crit,
      ...(hit.counter && { counter: true as const }),
      ...energyField('attackerEnergy', source, now),
    })
  } else {
    sim.log.push({
      ...shared,
      type: 'DAMAGE',
      sourceId: source.unit.id,
      kind: 'SPELL',
      ...(hit.crit && { crit: true as const }),
    })
  }
  finishHit(sim, target, res.ended)
  reflect(sim, target, source, Math.round((res.lost * reflected) / 100))
}

/**
 * Un coup de puissance `power` par la chaîne complète : critique, élément,
 * défense de la cible.
 */
export function strike(
  sim: Sim,
  source: Fighter,
  target: Fighter,
  power: number,
  hit: Pick<DirectHit, 'kind' | 'counter'>,
): void {
  const rolled = basicHit(
    { ...source.unit, atk: power },
    { def: stat(target, 'def', sim.now), element: target.unit.element },
    sim.rules,
    sim.rng(),
  )
  directDamage(sim, source, target, rolled.damage, {
    ...hit,
    crit: rolled.crit,
    elementMult: rolled.elementMult,
    lifesteal: true,
  })
}
