import type { SkillNode } from '../../../api/skills.api.ts'

/** Place d'un nœud dans sa branche : sa profondeur (1 = racine) et sa rangée. */
export type Spot = { depth: number; row: number }
export type BranchLayout = {
  spots: Map<string, Spot>
  depth: number
  rows: number
}

type TreeNode = Pick<SkillNode, 'id' | 'edgesTo'>
/** Enfants de chaque nœud dans l'ordre d'affichage ; `ROOT` porte les racines. */
type Kids = Map<string, string[]>
const ROOT = ''

function depthsOf(nodes: TreeNode[], parents: Map<string, string[]>) {
  const depths = new Map<string, number>()
  const depthOf = (id: string, seen: Set<string>): number => {
    const known = depths.get(id)
    if (known !== undefined) {
      return known
    }
    if (seen.has(id)) {
      return 0
    }
    const above = (parents.get(id) ?? []).map((p) =>
      depthOf(p, new Set(seen).add(id)),
    )
    const depth = 1 + Math.max(0, ...above)
    depths.set(id, depth)
    return depth
  }
  for (const node of nodes) {
    depthOf(node.id, new Set())
  }
  return depths
}

/**
 * Une rangée par nœud, au plus serré : un sous-arbre remonte contre le
 * précédent jusqu'à ce que deux nœuds de même profondeur se touchent.
 */
function pack(kids: Kids, depths: Map<string, number>): Map<string, number> {
  const rows = new Map<string, number>()
  const each = (id: string, visit: (id: string) => void) => {
    visit(id)
    for (const kid of kids.get(id) ?? []) {
      each(kid, visit)
    }
  }
  const place = (id: string) => {
    const mine = kids.get(id) ?? []
    /** Dernière rangée prise à chaque profondeur par les sous-arbres déjà posés. */
    const taken = new Map<number, number>()
    for (const kid of mine) {
      place(kid)
      let shift = taken.size > 0 ? Number.NEGATIVE_INFINITY : 0
      each(kid, (n) => {
        const last = taken.get(depths.get(n) ?? 0)
        if (last !== undefined) {
          shift = Math.max(shift, last + 1 - (rows.get(n) ?? 0))
        }
      })
      each(kid, (n) => {
        const row = (rows.get(n) ?? 0) + shift
        const depth = depths.get(n) ?? 0
        rows.set(n, row)
        taken.set(depth, Math.max(taken.get(depth) ?? row, row))
      })
    }
    const first = rows.get(mine[0]) ?? 0
    const last = rows.get(mine[mine.length - 1]) ?? 0
    rows.set(id, (first + last) / 2)
  }
  place(ROOT)
  rows.delete(ROOT)
  const top = Math.min(...rows.values())
  for (const [id, row] of rows) {
    rows.set(id, row - top)
  }
  return rows
}

/** Des liens courts, donc peu croisés, et peu de rangées. */
function costOf(rows: Map<string, number>, parents: Map<string, string[]>) {
  let cost = 2 * Math.max(...rows.values())
  for (const [id, above] of parents) {
    for (const parent of above) {
      cost += ((rows.get(id) ?? 0) - (rows.get(parent) ?? 0)) ** 2
    }
  }
  return cost
}

/** Une liste de frères, chaque fois avec deux d'entre eux échangés. */
function* swaps(siblings: string[]): Generator<string[]> {
  for (let i = 0; i < siblings.length; i++) {
    for (let j = i + 1; j < siblings.length; j++) {
      const next = [...siblings]
      ;[next[i], next[j]] = [next[j], next[i]]
      yield next
    }
  }
}

/** Tous les arbres obtenus en échangeant deux frères ou en changeant de parent. */
function* neighbours(
  kids: Kids,
  parents: Map<string, string[]>,
  depths: Map<string, number>,
): Generator<Kids> {
  for (const [id, siblings] of kids) {
    for (const next of swaps(siblings)) {
      yield new Map(kids).set(id, next)
    }
    for (const node of siblings) {
      const above = (depths.get(node) ?? 0) - 1
      const others = (parents.get(node) ?? []).filter(
        (p) => p !== id && depths.get(p) === above,
      )
      for (const other of others) {
        yield new Map(kids)
          .set(
            id,
            siblings.filter((k) => k !== node),
          )
          .set(other, [...(kids.get(other) ?? []), node])
      }
    }
  }
}

/** Range une branche en arbre couché, sans nœuds superposés. */
export function layoutBranch(nodes: TreeNode[]): BranchLayout {
  if (nodes.length === 0) {
    return { spots: new Map(), depth: 0, rows: 0 }
  }
  const ids = new Set(nodes.map((n) => n.id))
  const parents = new Map(
    nodes.map((n) => [
      n.id,
      n.edgesTo.map((e) => e.fromNodeId).filter((p) => ids.has(p)),
    ]),
  )
  const depths = depthsOf(nodes, parents)

  let kids: Kids = new Map([[ROOT, []]])
  for (const { id } of nodes) {
    const parent = parents
      .get(id)
      ?.find((p) => depths.get(p) === (depths.get(id) ?? 0) - 1)
    kids.set(parent ?? ROOT, [...(kids.get(parent ?? ROOT) ?? []), id])
  }

  let rows = pack(kids, depths)
  let cost = costOf(rows, parents)
  for (let better = true; better; ) {
    better = false
    for (const next of neighbours(kids, parents, depths)) {
      const nextRows = pack(next, depths)
      const nextCost = costOf(nextRows, parents)
      if (nextCost < cost - 1e-6) {
        kids = next
        rows = nextRows
        cost = nextCost
        better = true
        break
      }
    }
  }

  return {
    spots: new Map(
      nodes.map(({ id }) => [
        id,
        { depth: depths.get(id) ?? 1, row: rows.get(id) ?? 0 },
      ]),
    ),
    depth: Math.max(...depths.values()),
    rows: Math.max(...rows.values()) + 1,
  }
}
