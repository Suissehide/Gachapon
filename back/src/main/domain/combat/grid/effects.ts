import {
  directDamage,
  type Fighter,
  heal,
  logStatusEnd,
  type Sim,
  settleEnergy,
  stat,
  strike,
  wake,
} from './fighter'
import { defenseFactor } from './grid-damage'
import { resolveShape } from './shapes'
import type { Condition, Effect, Scaling } from './spell'
import {
  activeIds,
  activeShield,
  applyStatus,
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

const todo = (): never => {
  throw new Error('Effet non implémenté')
}

const HANDLERS: { [T in Effect['type']]: Handler<T> } = {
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
    const outcome = applyStatus(
      target.book,
      {
        status: effect.status,
        pct: effect.pct ?? 0,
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
      ...(effect.pct !== undefined && { pct: effect.pct }),
      durationMs: effect.durationMs,
      ...(outcome !== 'APPLIED' && { resisted: outcome }),
    })
  },
  CLEANSE: (sim, _caster, _effect, target) => {
    const wasControlled = isControlled(target.book, sim.now)
    for (const status of activeIds(target.book, 'DEBUFF', sim.now)) {
      if (status === 'DOT') {
        target.book.dots = []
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
      } else if (status !== 'DOT') {
        removeStatus(target.book, status, sim.now)
      }
      logStatusEnd(sim, target, status)
    }
  },
  PUSH: todo,
  PULL: todo,
  LEAP: todo,
  SWAP: todo,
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
      return sim.fighters.some((f) => f.side === caster.side && !f.alive)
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
): Fighter[] {
  const when = effect.when
  const passing = when
    ? targets.filter((target) => holds(sim, caster, when, target))
    : targets
  if (effect.to !== 'SELF') {
    return passing
  }
  // Sur une ligne « sur soi », la condition porte sur la première unité touchée.
  return passing.includes(targets[0] as Fighter) || !when ? [caster] : []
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
  const plan = spell.effects.map((effect) => ({
    effect,
    to: recipients(sim, caster, effect, shape.targets),
  }))
  // Un soin pur attend qu'il y ait quelqu'un à soigner.
  if (
    spell.effects.every((effect) => effect.type === 'HEAL') &&
    !plan.some(({ to }) => to.some((f) => f.hp < f.maxHp))
  ) {
    return false
  }
  caster.energy = 0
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
  for (const { effect, to } of plan) {
    const apply = HANDLERS[effect.type] as Handler<Effect['type']>
    for (const recipient of to) {
      if (recipient.alive) {
        apply(sim, caster, effect, recipient)
      }
    }
  }
  return true
}
