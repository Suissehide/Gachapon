import {
  directDamage,
  type Fighter,
  finishHit,
  heal,
  isFree,
  logStatusEnd,
  lowest,
  nearestFreeCell,
  newFighter,
  pick,
  type Sim,
  settleEnergy,
  stat,
  strike,
  wake,
} from './fighter'
import { defenseFactor } from './grid-damage'
import type { GridLogEntry, GridUnit } from './grid-simulator'
import { type Cell, hexDistance, hexLine, hexNeighbors, sameCell } from './hex'
import { resolveShape } from './shapes'
import {
  type Condition,
  type Effect,
  isEnemyShape,
  type Scaling,
  STATUS_KIND,
  STATUS_WITH_PCT,
} from './spell'
import {
  activeIds,
  activeShield,
  applyStatus,
  emptyBook,
  getStatus,
  isControlled,
  removeStatus,
} from './statuses'

/** Puissance d'un effet : somme des parts des stats du lanceur. */
export function scaled(sim: Sim, caster: Fighter, effect: Scaling): number {
  const { now } = sim
  return (
    (stat(caster, 'atk', now) * (effect.atkPct ?? 0) +
      stat(caster, 'def', now) * (effect.defPct ?? 0) +
      caster.maxHp * (effect.casterHpPct ?? 0)) /
    100
  )
}

/** Puissance d'un soin ou d'un bouclier, part des PV max de la cible comprise. */
const withTargetHp = (
  sim: Sim,
  caster: Fighter,
  effect: Scaling & { maxHpPct?: number },
  target: Fighter,
): number =>
  scaled(sim, caster, effect) + (target.maxHp * (effect.maxHpPct ?? 0)) / 100

type Handler<T extends Effect['type']> = (
  sim: Sim,
  caster: Fighter,
  effect: Extract<Effect, { type: T }>,
  target: Fighter,
) => void

// ---------------------------------------------------------------------------
// Déplacements forcés
// ---------------------------------------------------------------------------

type DisplaceKind = Extract<GridLogEntry, { type: 'DISPLACE' }>['kind']

function displace(sim: Sim, f: Fighter, to: Cell, kind: DisplaceKind): void {
  sim.log.push({
    t: sim.now,
    type: 'DISPLACE',
    unitId: f.unit.id,
    from: f.cell,
    to,
    kind,
    durationMs: sim.rules.displaceMs,
  })
  f.cell = to
}

/** Pose `caster` sur la case libre voisine de `target` la plus proche de lui. */
export function leap(sim: Sim, caster: Fighter, target: Fighter): void {
  if (hexDistance(caster.cell, target.cell) <= 1) {
    return
  }
  const landing = lowest(
    hexNeighbors(target.cell).filter((cell) => isFree(sim, cell)),
    (cell) => hexDistance(caster.cell, cell),
  )
  if (landing.length === 0) {
    return
  }
  const to =
    landing.length === 1 ? (landing[0] as Cell) : pick(landing, sim.rng)
  displace(sim, caster, to, 'LEAP')
  // Il s'accroche à celle sur qui il vient de sauter.
  caster.targetId = target.unit.id
}

/** Fait suivre `path` à `target` jusqu'à la première case qui n'est pas libre. */
function slide(
  sim: Sim,
  target: Fighter,
  path: Cell[],
  kind: DisplaceKind,
): void {
  if (!target.unit.mobile) {
    return
  }
  let to = target.cell
  for (const cell of path) {
    if (!isFree(sim, cell)) {
      break
    }
    to = cell
  }
  if (!sameCell(to, target.cell)) {
    displace(sim, target, to, kind)
  }
}

/**
 * Déplace la jauge de `target` de `pct` % de son coût, dans ses bornes. Un don
 * n'est reçu qu'une fois entre deux lancements du receveur : sans cela des
 * donneurs se rechargeraient l'un l'autre sans fin.
 */
function shiftEnergy(
  sim: Sim,
  caster: Fighter,
  target: Fighter,
  pct: number,
): void {
  const spell = target.unit.spell
  if (!spell || target === caster || (pct > 0 && target.energyGiven)) {
    return
  }
  settleEnergy(target, sim.now)
  const before = target.energy
  target.energy = Math.max(
    0,
    Math.min(spell.cost, before + (spell.cost * pct) / 100),
  )
  const delta = Math.round((target.energy - before) * 100) / 100
  if (delta === 0) {
    return
  }
  if (pct > 0) {
    target.energyGiven = true
  }
  sim.log.push({
    t: sim.now,
    type: 'ENERGY',
    sourceId: caster.unit.id,
    targetId: target.unit.id,
    delta,
    targetEnergy: Math.round(target.energy * 100) / 100,
  })
}

/**
 * Un boss résiste aux grosses baisses d'ATQ et de vitesse : il se bat presque
 * seul, et l'affaiblir suffirait à gagner. Les sorts communs à rares restent
 * sous ce plafond.
 */
function statusPct(
  sim: Sim,
  effect: Extract<Effect, { type: 'STATUS' }>,
  target: Fighter,
): number | undefined {
  const weakens = effect.status === 'ATK_DOWN' || effect.status === 'SPD_DOWN'
  return target.unit.boss && weakens && effect.pct !== undefined
    ? Math.min(effect.pct, sim.rules.bossStatDownMaxPct)
    : effect.pct
}

const HANDLERS: { [T in Effect['type']]: Handler<T> } = {
  ENERGY_GIVE: (sim, caster, effect, target) =>
    shiftEnergy(sim, caster, target, effect.pct),
  ENERGY_DRAIN: (sim, caster, effect, target) =>
    shiftEnergy(sim, caster, target, -effect.pct),
  REVIVE: (sim, caster, effect, target) => {
    const cell = isFree(sim, target.cell)
      ? target.cell
      : nearestFreeCell(sim, target.cell)
    if (!cell || target.alive) {
      return
    }
    target.alive = true
    target.revived = true
    target.hp = Math.max(1, Math.round((target.maxHp * effect.hpPct) / 100))
    target.cell = cell
    target.book = emptyBook()
    target.energy = 0
    target.energyGiven = false
    target.targetId = null
    // Elle reprend la main quand le lancement s'achève.
    const start = sim.now + sim.rules.castMs
    target.nextAt = start
    target.busyUntil = start
    target.attackReadyAt = start
    target.energyAt = start
    sim.log.push({
      t: sim.now,
      type: 'REVIVE',
      casterId: caster.unit.id,
      targetId: target.unit.id,
      cell,
      hp: target.hp,
    })
  },
  SUMMON: (sim, caster, effect) => {
    const previous = sim.fighters.find(
      (f) => f.alive && f.summonerId === caster.unit.id,
    )
    if (previous) {
      previous.hp = 0
      finishHit(sim, previous, [])
    }
    const cell = nearestFreeCell(sim, caster.cell)
    if (!cell) {
      return
    }
    caster.summoned += 1
    const { hpPct: hp, atkPct, ...template } = effect.summon
    const from = caster.unit
    const unit: GridUnit = {
      ...template,
      id: `${from.id}+${caster.summoned}`,
      cell,
      hp: Math.max(1, Math.round((caster.maxHp * hp) / 100)),
      atk: Math.round((from.atk * atkPct) / 100),
      def: from.def,
      spd: from.spd,
      critRate: from.critRate,
      critDmg: from.critDmg,
      armorPen: from.armorPen,
      lifesteal: 0,
      element: from.element,
    }
    const summon = newFighter(unit, caster.side)
    summon.summonerId = from.id
    // Elle entre en jeu quand le lancement s'achève.
    const start = sim.now + sim.rules.castMs
    summon.nextAt = start
    summon.busyUntil = start
    summon.attackReadyAt = start
    summon.energyAt = start
    sim.fighters.push(summon)
    sim.log.push({
      t: sim.now,
      type: 'SUMMON',
      casterId: from.id,
      unit,
      cell,
    })
  },
  BOMB: (sim, caster, effect, target) => {
    const { now } = sim
    const book = target.book
    // Une seule bombe par porteur : une nouvelle pose ne repousse rien.
    if (book.bomb) {
      return
    }
    const entry = {
      t: now,
      type: 'STATUS' as const,
      sourceId: caster.unit.id,
      targetId: target.unit.id,
      status: 'BOMB' as const,
      durationMs: effect.delayMs,
    }
    if (getStatus(book, 'IMMUNITY', now)) {
      sim.log.push({ ...entry, resisted: 'IMMUNITY' })
      return
    }
    const raw = scaled(sim, caster, effect)
    book.bomb = {
      raw,
      at: now + effect.delayMs,
      sourceId: caster.unit.id,
      element: caster.unit.element,
      armorPen: caster.unit.armorPen,
    }
    sim.log.push({ ...entry, amount: Math.round(raw) })
  },
  STEAL_BUFFS: (sim, caster, _effect, target) => {
    const { now } = sim
    const buffs = target.book.list.filter(
      (s) => STATUS_KIND[s.status] === 'BUFF' && now < s.until,
    )
    for (const buff of buffs) {
      removeStatus(target.book, buff.status, now)
      logStatusEnd(sim, target, buff.status)
      // Refusé chez le voleur (il a déjà mieux), le bonus est perdu.
      const outcome = applyStatus(
        caster.book,
        { ...buff, sourceId: caster.unit.id },
        now,
        sim.rules,
      )
      if (outcome === 'APPLIED') {
        sim.log.push({
          t: now,
          type: 'STATUS',
          sourceId: caster.unit.id,
          targetId: caster.unit.id,
          status: buff.status,
          ...(STATUS_WITH_PCT.has(buff.status) && { pct: buff.pct }),
          durationMs: buff.until - now,
        })
      }
    }
  },
  EXECUTE: (sim, caster, effect, target) => {
    const spared =
      target.unit.boss ||
      hpPct(target) >= effect.belowPct ||
      getStatus(target.book, 'ENDURE', sim.now) ||
      getStatus(target.book, 'INVINCIBLE', sim.now)
    if (spared) {
      return
    }
    // Ni bouclier, ni renvoi, ni énergie : la cible tombe, c'est tout.
    const damage = target.hp
    target.hp = 0
    sim.log.push({
      t: sim.now,
      type: 'DAMAGE',
      sourceId: caster.unit.id,
      targetId: target.unit.id,
      kind: 'EXECUTE',
      damage,
      targetHp: 0,
    })
    finishHit(sim, target, [])
  },
  DAMAGE: (sim, caster, effect, target) => {
    for (let hit = 0; hit < (effect.hits ?? 1) && target.alive; hit++) {
      strike(sim, caster, target, scaled(sim, caster, effect), {
        kind: 'SPELL',
      })
    }
  },
  DAMAGE_MAX_HP: (sim, caster, effect, target) => {
    const cap =
      (stat(caster, 'atk', sim.now) * sim.rules.maxHpDamageCapAtkPct) / 100
    const amount = Math.min((target.maxHp * effect.pct) / 100, cap)
    directDamage(sim, caster, target, Math.max(1, Math.round(amount)), {
      kind: 'SPELL',
      crit: false,
      elementMult: 1,
      lifesteal: false,
    })
  },
  DOT: (sim, caster, effect, target) => {
    const { now } = sim
    const book = target.book
    const entry = {
      t: now,
      type: 'STATUS' as const,
      sourceId: caster.unit.id,
      targetId: target.unit.id,
      status: 'DOT' as const,
      durationMs: effect.durationMs,
    }
    if (getStatus(book, 'IMMUNITY', now)) {
      sim.log.push({ ...entry, resisted: 'IMMUNITY' })
      return
    }
    // Le dégât par tick est figé ici : défense oui, critique et élément non.
    const mitigated =
      scaled(sim, caster, effect) *
      defenseFactor(stat(target, 'def', now), caster.unit.armorPen, sim.rules)
    const perTick = Math.max(1, Math.round(mitigated))
    const replacedOldest = book.dots.length >= sim.rules.maxDotStacks
    if (replacedOldest) {
      book.dots.shift()
    }
    book.dots.push({
      perTick,
      until: now + effect.durationMs,
      nextAt: now + sim.rules.tickMs,
      sourceId: caster.unit.id,
    })
    sim.log.push({
      ...entry,
      amount: perTick,
      ...(replacedOldest && { replacedOldest: true as const }),
    })
  },
  HEAL: (sim, caster, effect, target) => {
    const healed = heal(sim, target, withTargetHp(sim, caster, effect, target))
    if (healed > 0) {
      sim.log.push({
        t: sim.now,
        type: 'HEAL',
        sourceId: caster.unit.id,
        targetId: target.unit.id,
        healed,
        targetHp: target.hp,
      })
    }
  },
  SHIELD: (sim, caster, effect, target) => {
    const amount = Math.round(withTargetHp(sim, caster, effect, target))
    const until = sim.now + effect.durationMs
    const current = activeShield(target.book, sim.now)
    // Même règle que les statuts : le plus gros gagne, puis le plus long.
    if (
      current &&
      (amount < current.amount ||
        (amount === current.amount && until <= current.until))
    ) {
      return
    }
    target.book.shield = { amount, until }
    sim.log.push({
      t: sim.now,
      type: 'STATUS',
      sourceId: caster.unit.id,
      targetId: target.unit.id,
      status: 'SHIELD',
      amount,
      durationMs: effect.durationMs,
    })
  },
  STATUS: (sim, caster, effect, target) => {
    // L'énergie gagnée avec le temps s'arrête à la pose d'un contrôle.
    settleEnergy(target, sim.now)
    const pct = statusPct(sim, effect, target)
    const outcome = applyStatus(
      target.book,
      {
        status: effect.status,
        pct: pct ?? 0,
        until: sim.now + effect.durationMs,
        sourceId: caster.unit.id,
      },
      sim.now,
      sim.rules,
    )
    if (outcome === 'IGNORED') {
      return
    }
    sim.log.push({
      t: sim.now,
      type: 'STATUS',
      sourceId: caster.unit.id,
      targetId: target.unit.id,
      status: effect.status,
      ...(pct !== undefined && { pct }),
      durationMs: effect.durationMs,
      ...(outcome !== 'APPLIED' && { resisted: outcome }),
    })
  },
  CLEANSE: (sim, _caster, _effect, target) => {
    const wasControlled = isControlled(target.book, sim.now)
    for (const status of activeIds(target.book, 'DEBUFF', sim.now)) {
      if (status === 'DOT') {
        target.book.dots = []
      } else if (status === 'BOMB') {
        target.book.bomb = null
      } else if (status !== 'SHIELD') {
        removeStatus(target.book, status, sim.now)
      }
      logStatusEnd(sim, target, status)
    }
    if (wasControlled) {
      wake(target, sim.now)
    }
  },
  DISPEL: (sim, _caster, _effect, target) => {
    for (const status of activeIds(target.book, 'BUFF', sim.now)) {
      if (status === 'SHIELD') {
        target.book.shield = null
      } else if (status !== 'DOT' && status !== 'BOMB') {
        removeStatus(target.book, status, sim.now)
      }
      logStatusEnd(sim, target, status)
    }
  },
  PUSH: (sim, caster, effect, target) => {
    const distance = hexDistance(caster.cell, target.cell)
    // La droite du lanceur à la cible, prolongée derrière elle.
    const line = hexLine(
      caster.cell,
      target.cell,
      distance + effect.cells,
      sim.rng(),
    )
    slide(sim, target, line.slice(distance), 'PUSH')
  },
  PULL: (sim, caster, effect, target) => {
    // Au plus jusqu'au contact : la case du lanceur n'est pas à prendre.
    const steps = Math.min(
      effect.cells,
      hexDistance(caster.cell, target.cell) - 1,
    )
    slide(
      sim,
      target,
      hexLine(target.cell, caster.cell, steps, sim.rng()),
      'PULL',
    )
  },
  LEAP: (sim, caster, _effect, target) => leap(sim, caster, target),
  SWAP: (sim, caster, _effect, target) => {
    if (!(caster.unit.mobile && target.unit.mobile)) {
      return
    }
    const from = caster.cell
    displace(sim, caster, target.cell, 'SWAP')
    displace(sim, target, from, 'SWAP')
  },
}

const hpPct = (f: Fighter): number => (f.hp / f.maxHp) * 100

function hasStatus(
  sim: Sim,
  target: Fighter,
  status: Extract<Condition, { if: 'TARGET_HAS' }>['status'],
): boolean {
  if (status === 'SHIELD') {
    return activeShield(target.book, sim.now) !== null
  }
  if (status === 'DOT') {
    return target.book.dots.length > 0
  }
  if (status === 'BOMB') {
    return target.book.bomb !== null
  }
  return getStatus(target.book, status, sim.now) !== undefined
}

function holds(
  sim: Sim,
  caster: Fighter,
  when: Condition,
  target: Fighter,
): boolean {
  switch (when.if) {
    case 'TARGET_HAS':
      return hasStatus(sim, target, when.status)
    case 'TARGET_HAS_DEBUFF':
      return activeIds(target.book, 'DEBUFF', sim.now).length > 0
    case 'TARGET_HP_BELOW':
      return hpPct(target) < when.pct
    case 'TARGET_HP_ABOVE':
      return hpPct(target) > when.pct
    case 'CASTER_HP_BELOW':
      return hpPct(caster) < when.pct
    default:
      return sim.fighters.some(
        (f) => f.side === caster.side && !f.alive && !f.summonerId,
      )
  }
}

/**
 * Qui reçoit chaque ligne, décidé avant toute ligne : une condition ne peut
 * pas être rendue vraie par le sort lui-même.
 */
function recipients(
  sim: Sim,
  caster: Fighter,
  effect: Effect,
  targets: Fighter[],
  aim: Fighter | undefined,
): Fighter[] {
  const when = effect.when
  const passing = when
    ? targets.filter((target) => holds(sim, caster, when, target))
    : targets
  // Une invocation se pose une fois, comme une ligne sur soi.
  const to = effect.type === 'SUMMON' ? 'SELF' : effect.to
  if (to === undefined) {
    return passing
  }
  // Sur une ligne pour son camp, la condition porte sur la cible visée.
  if (when && !(aim && holds(sim, caster, when, aim))) {
    return []
  }
  if (to === 'SELF') {
    return [caster]
  }
  const allies = sim.fighters.filter((f) => f.alive && f.side === caster.side)
  if (to === 'ALL_ALLIES') {
    return allies
  }
  const weakest = lowest(allies, (f) => f.hp / f.maxHp)
  return [
    weakest.length === 1 ? (weakest[0] as Fighter) : pick(weakest, sim.rng),
  ]
}

/**
 * L'ordre dans lequel une ligne traite ses unités, de la plus proche à la plus
 * lointaine par défaut. Une poussée commence par le fond pour que les cibles
 * ne se bloquent pas ; un saut ou un échange ne vise que la première.
 */
function ordered(effect: Effect, to: Fighter[]): Fighter[] {
  if (effect.type === 'PUSH') {
    return [...to].reverse()
  }
  return effect.type === 'LEAP' || effect.type === 'SWAP' ? to.slice(0, 1) : to
}

/**
 * Lance le sort de `caster` s'il le peut : jauge pleine, pas de silence, forme
 * lançable. `target` est sa cible en cours si elle est à portée. Le sort se
 * résout aussitôt ; à l'appelant de faire passer le temps du lancement.
 */
export function castSpell(
  sim: Sim,
  caster: Fighter,
  target: Fighter | null,
): boolean {
  const spell = caster.unit.spell
  if (!spell) {
    return false
  }
  settleEnergy(caster, sim.now)
  if (caster.energy < spell.cost - 1e-9) {
    return false
  }
  if (getStatus(caster.book, 'SILENCE', sim.now)) {
    return false
  }
  const shape = resolveShape(sim, caster, spell.shape, target)
  if (!shape) {
    return false
  }
  // La cible visée quand la forme part d'elle, sinon la plus proche touchée.
  const aim = shape.aimed && target ? target : shape.targets[0]
  const recipientsOf = (effect: Effect) =>
    recipients(sim, caster, effect, shape.targets, aim)
  const plan = spell.effects.map((effect) => ({
    effect,
    to: recipientsOf(effect),
  }))
  // Un soin pur tourné vers son camp attend qu'il y ait quelqu'un à soigner.
  if (
    !isEnemyShape(spell.shape) &&
    spell.effects.every((effect) => effect.type === 'HEAL') &&
    !plan.some(({ to }) => to.some((f) => f.hp < f.maxHp))
  ) {
    return false
  }
  caster.energy = 0
  caster.energyGiven = false
  sim.log.push({
    t: sim.now,
    type: 'CAST',
    casterId: caster.unit.id,
    spellId: spell.id,
    targetIds: shape.targets.map((f) => f.unit.id),
    ...(shape.aimed && target && { targetId: target.unit.id }),
    ...(shape.cells && { cells: shape.cells }),
    durationMs: sim.rules.castMs,
  })
  // Après une résurrection, l'équipe compte un membre de plus : les lignes
  // qui suivent choisissent leurs destinataires à ce moment-là.
  const late = spell.shape.type === 'DEAD_ALLY'
  for (const [index, { effect, to }] of plan.entries()) {
    applyLine(
      sim,
      caster,
      effect,
      late && index > 0 ? recipientsOf(effect) : to,
    )
  }
  return true
}

function applyLine(
  sim: Sim,
  caster: Fighter,
  effect: Effect,
  to: Fighter[],
): void {
  const apply = HANDLERS[effect.type] as Handler<Effect['type']>
  for (const recipient of ordered(effect, to)) {
    // Seule une résurrection s'adresse à un mort.
    if (recipient.alive || effect.type === 'REVIVE') {
      apply(sim, caster, effect, recipient)
    }
  }
}
