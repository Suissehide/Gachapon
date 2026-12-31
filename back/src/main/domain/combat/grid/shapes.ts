import { type Fighter, isFree, lowest, pick, type Sim } from './fighter'
import {
  type Cell,
  cellKey,
  hexCone,
  hexDistance,
  hexLine,
  hexNeighbors,
} from './hex'
import type { Shape } from './spell'

export type Resolved = {
  /** Unités touchées, de la plus proche du lanceur à la plus lointaine. */
  targets: Fighter[]
  /** Cases couvertes, pour les formes de zone. */
  cells?: Cell[]
  /** Vrai si la forme part de la cible en cours. */
  aimed: boolean
}

type Context = {
  sim: Sim
  caster: Fighter
  /** Cible en cours, si elle est à portée d'attaque. */
  target: Fighter | null
  enemies: Fighter[]
  allies: Fighter[]
}

const hpShare = (f: Fighter): number => f.hp / f.maxHp

const onBoard = (sim: Sim, cells: Cell[]): Cell[] =>
  cells.filter((c) => sim.cells.has(cellKey(c)))

/** Les ennemis qui se tiennent sur une des cases. */
function standingOn(ctx: Context, cells: Cell[]): Fighter[] {
  const keys = new Set(cells.map(cellKey))
  return ctx.enemies.filter((e) => keys.has(cellKey(e.cell)))
}

/** Une zone centrée sur la cible ; `null` sans cible à portée. */
function zone(
  ctx: Context,
  cellsOf: (target: Fighter) => Cell[],
): Resolved | null {
  if (!ctx.target) {
    return null
  }
  const cells = onBoard(ctx.sim, cellsOf(ctx.target))
  return { targets: standingOn(ctx, cells), cells, aimed: true }
}

const single = (pool: Fighter[], rng: () => number): Resolved => ({
  targets: [pool.length === 1 ? (pool[0] as Fighter) : pick(pool, rng)],
  aimed: false,
})

const RESOLVERS: {
  [T in Shape['type']]: (
    ctx: Context,
    shape: Extract<Shape, { type: T }>,
  ) => Resolved | null
} = {
  TARGET: ({ target }) => target && { targets: [target], aimed: true },
  TARGET_ADJACENT: (ctx) =>
    zone(ctx, (target) => [target.cell, ...hexNeighbors(target.cell)]),
  LINE: (ctx, shape) =>
    zone(ctx, (target) =>
      hexLine(ctx.caster.cell, target.cell, shape.length, ctx.sim.rng()),
    ),
  CONE: (ctx, shape) =>
    zone(ctx, (target) => hexCone(ctx.caster.cell, target.cell, shape.length)),
  RING: ({ sim, caster, enemies }, shape) => {
    const within = (c: Cell) => hexDistance(caster.cell, c) <= shape.radius
    const targets = enemies.filter((e) => within(e.cell))
    if (targets.length === 0) {
      return null
    }
    const cells = sim.board.filter(
      (c) => within(c) && hexDistance(caster.cell, c) > 0,
    )
    return { targets, cells, aimed: false }
  },
  FARTHEST_ENEMY: ({ sim, caster, target, enemies }, { finishBelowPct }) =>
    target && hpShare(target) * 100 < (finishBelowPct ?? 0)
      ? { targets: [target], aimed: true }
      : single(
          lowest(enemies, (e) => -hexDistance(caster.cell, e.cell)),
          sim.rng,
        ),
  WEAKEST_ENEMY: ({ sim, enemies }) =>
    single(lowest(enemies, hpShare), sim.rng),
  ALL_ENEMIES: ({ enemies }) => ({ targets: enemies, aimed: false }),
  LOWEST_ALLY: ({ sim, allies }) => single(lowest(allies, hpShare), sim.rng),
  ALL_ALLIES: ({ allies }) => ({ targets: allies, aimed: false }),
  SELF: ({ caster }) => ({ targets: [caster], aimed: false }),
  // Le premier boss allié dans l'ordre des unités : jamais de tirage, deux
  // totems visent toujours le même.
  ALLY_BOSS: ({ caster, allies }) => {
    const boss = allies.find((f) => f !== caster && f.unit.boss)
    return boss ? { targets: [boss], aimed: false } : null
  },
  DEAD_ALLY: ({ sim, caster }) => {
    const dead = sim.fighters.filter(
      (f) => !f.alive && f.side === caster.side && !f.summonerId && !f.revived,
    )
    // Sans mort à relever ni case où le poser, le sort attend.
    if (dead.length === 0 || !sim.board.some((cell) => isFree(sim, cell))) {
      return null
    }
    return single(
      lowest(dead, (f) => -(f.diedAt ?? 0)),
      sim.rng,
    )
  },
}

/** Trie par distance au lanceur ; la graine départage les égalités. */
function byDistance(sim: Sim, caster: Fighter, targets: Fighter[]): Fighter[] {
  if (targets.length < 2) {
    return targets
  }
  return targets
    .map((f) => ({
      f,
      distance: hexDistance(caster.cell, f.cell),
      roll: sim.rng(),
    }))
    .sort((a, b) => a.distance - b.distance || a.roll - b.roll)
    .map((entry) => entry.f)
}

/**
 * Les unités que le sort de `caster` toucherait maintenant, ou `null` s'il
 * n'est pas lançable. `target` est sa cible en cours si elle est à portée.
 */
export function resolveShape(
  sim: Sim,
  caster: Fighter,
  shape: Shape,
  target: Fighter | null,
): Resolved | null {
  const alive = sim.fighters.filter((f) => f.alive)
  const ctx: Context = {
    sim,
    caster,
    target,
    enemies: alive.filter((f) => f.side !== caster.side),
    allies: alive.filter((f) => f.side === caster.side),
  }
  const resolve = RESOLVERS[shape.type] as (
    ctx: Context,
    shape: Shape,
  ) => Resolved | null
  const resolved = resolve(ctx, shape)
  return (
    resolved && {
      ...resolved,
      targets: byDistance(sim, caster, resolved.targets),
    }
  )
}
