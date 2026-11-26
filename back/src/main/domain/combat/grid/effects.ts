import { type Fighter, type Sim, settleEnergy, stat, strike } from './fighter'
import { resolveShape } from './shapes'
import type { Condition, Effect, Scaling } from './spell'
import { activeIds, activeShield, getStatus } from './statuses'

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
  DAMAGE_MAX_HP: todo,
  DOT: todo,
  HEAL: todo,
  SHIELD: todo,
  STATUS: todo,
  CLEANSE: todo,
  DISPEL: todo,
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
