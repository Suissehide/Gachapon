// Lecteur du journal du moteur sur grille. Le combat est calculé par le
// serveur ; ici on ne fait que le rejouer, pas à pas, sur l'état que la scène
// affiche.
import type {
  GridBoard,
  GridCell,
  GridLogEntry,
  GridUnit,
} from '../../../api/combat.api.ts'
import type {
  CardArchetype,
  CardElement,
} from '../../../constants/card.constant.ts'
import type { CardStats } from '../../shared/tcg-card/TcgCardFace.tsx'

export type Side = 'A' | 'B'
/** Case de l'écran : colonne et rangée, colonnes impaires décalées vers le bas. */
export type Cell = { c: number; r: number }
export type Unit = {
  id: string
  /** Code de la carte, ex. "HUM-037" ; absent pour une invocation. */
  code?: string
  name: string
  imageUrl: string | null
  rarity: string
  element: CardElement | null
  archetype: CardArchetype
  /** Niveau de la carte ; un monstre n'en a pas. */
  level?: number
  /** Boss : une unité comme les autres sur sa case, en carte géante. */
  boss?: boolean
  /** Tourelle : une invocation immobile. */
  turret?: boolean
  /** Stats de départ, équipement compris ; absentes au placement hors combat. */
  stats?: CardStats
}
export type Fighter = Unit &
  Cell & {
    side: Side
    hp: number
    maxHp: number
    /** Bouclier : absorbe les dégâts avant les PV. */
    shield: number
    range: number
    /** Jauge du sort, 0-100. */
    energy: number
    /** Coût du sort, pour ramener l'énergie du moteur sur 0-100. */
    spellCost: number
    spellName: string
    /** Statuts en cours, hors bouclier, avec leur échéance en ms de combat. */
    /** `source` : l'unité qui l'a posé. */
    statuses: { id: string; until: number; source?: string }[]
    alive: boolean
  }

/** Colonnes de placement du joueur : la zone de déploiement du camp A. */
export const ALLY_COLS = 3
const RADIUS = 3
const CENTER: Cell = { c: RADIUS, r: RADIUS }

export const cell = (c: number, r: number): Cell => ({ c, r })

const half = (c: number) => (c - (c & 1)) / 2

/** Le moteur compte en axial depuis le centre, l'écran en colonnes et rangées. */
export const toAxial = ({ c, r }: Cell): GridCell => ({
  q: c - RADIUS,
  r: r - half(c) - half(RADIUS) - 1,
})
export const toOffset = ({ q, r }: GridCell): Cell => {
  const c = q + RADIUS
  return { c, r: r + half(c) + half(RADIUS) + 1 }
}

export function hexDist(a: Cell, b: Cell): number {
  const dx = a.c - b.c
  const dz = a.r - half(a.c) - (b.r - half(b.c))
  return Math.max(Math.abs(dx), Math.abs(dz), Math.abs(dx + dz))
}

const HEXAGON: Cell[] = Array.from({ length: (2 * RADIUS + 1) ** 2 }, (_, i) =>
  cell(i % (2 * RADIUS + 1), Math.floor(i / (2 * RADIUS + 1))),
).filter((at) => hexDist(at, CENTER) <= RADIUS)

/** Le plateau sans obstacle : celui d'un combat qui n'en annonce pas. */
export const PLAIN_BOARD: GridBoard = { id: 'plain', obstacles: [] }

/** Les cases bloquées d'un plateau, en cases de l'écran. */
export const obstacleCells = (board: GridBoard): Cell[] =>
  board.obstacles.map(toOffset)

const axialKey = ({ q, r }: GridCell) => `${q},${r}`

/** Les cases praticables d'un plateau. */
export function boardCells(board: GridBoard): Cell[] {
  if (board.cells) {
    return board.cells.map(toOffset)
  }
  const blocked = new Set(
    [...board.obstacles, ...(board.holes ?? [])].map(axialKey),
  )
  return HEXAGON.filter((at) => !blocked.has(axialKey(toAxial(at))))
}

export const cellId = ({ c, r }: Cell) => `${c},${r}`

/** Les cases de départ d'un camp, par identifiant de case d'écran. */
export function deployIds(board: GridBoard, side: Side): Set<string> {
  const given = side === 'A' ? board.deployA : board.deployB
  const cells = given
    ? given.map(toOffset)
    : boardCells(board).filter((at) =>
        side === 'A' ? at.c < ALLY_COLS : at.c > ALLY_COLS,
      )
  return new Set(cells.map(cellId))
}

const AXIAL_NEIGHBORS: readonly GridCell[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
]

/**
 * Le pourtour d'un plateau : les cases qui touchent le terrain sans en faire
 * partie, hors des vides. L'écran y pose de la terre et du décor.
 */
export function rimCells(board: GridBoard): Cell[] {
  const ground = [...boardCells(board).map(toAxial), ...board.obstacles]
  const taken = new Set([...ground, ...(board.holes ?? [])].map(axialKey))
  const rim = new Map<string, GridCell>()
  for (const at of ground) {
    for (const d of AXIAL_NEIGHBORS) {
      const next = { q: at.q + d.q, r: at.r + d.r }
      if (!taken.has(axialKey(next))) {
        rim.set(axialKey(next), next)
      }
    }
  }
  return [...rim.values()].map(toOffset)
}

/** Une unité posée pour le placement : ses chiffres viendront du serveur. */
export function makeFighter(unit: Unit, side: Side, at: Cell): Fighter {
  return {
    ...unit,
    ...at,
    side,
    hp: 1,
    maxHp: 1,
    shield: 0,
    range: 1,
    energy: 0,
    spellCost: 100,
    spellName: '',
    statuses: [],
    alive: true,
  }
}

/** Un monstre n'a pas de rareté : son cadre dit seulement s'il est un boss. */
export const monsterRarity = (boss?: boolean) => (boss ? 'LEGENDARY' : 'EPIC')

/** Une unité du serveur, telle que la scène l'affiche au début du combat. */
function toFighter(u: GridUnit, side: Side): Fighter {
  const spellCost = u.spell?.cost ?? 100
  return {
    ...makeFighter(
      {
        id: u.id,
        name: u.name ?? '',
        imageUrl: u.imageUrl ?? null,
        rarity: u.rarity ?? monsterRarity(u.boss),
        element: u.element as CardElement | null,
        archetype: u.archetype ?? 'BALANCED',
        level: u.level ?? undefined,
        boss: u.boss,
        turret: !u.mobile,
        stats: { pv: u.hp, atq: u.atk, def: u.def, vit: u.spd },
      },
      side,
      toOffset(u.cell),
    ),
    hp: u.hp,
    maxHp: u.hp,
    range: u.range,
    spellCost,
    energy: ((u.spell?.startEnergy ?? 0) / spellCost) * 100,
    spellName: u.spellName ?? '',
  }
}

/** Les deux équipes d'un combat à son premier instant. */
export function initialFighters(
  teamA: GridUnit[],
  teamB: GridUnit[],
): Fighter[] {
  return [
    ...teamA.map((u) => toFighter(u, 'A')),
    ...teamB.map((u) => toFighter(u, 'B')),
  ]
}

/** Le camp vainqueur ; `null` pour un combat fini au temps ou un journal vide. */
export function replayWinner(log: GridLogEntry[]): Side | null {
  const last = log[log.length - 1]
  return last?.type === 'WIN' ? last.side : null
}

// ── Effets d'un pas de temps ─────────────────────────────────────────────────

export type FxKind = 'damage' | 'heal' | 'shield' | 'absorb'
export type FxEvent = {
  target: string
  kind: FxKind
  value: number
  crit: boolean
  /** Effet d'un sort : affiché plus gros. */
  big: boolean
}
export type Hit = { from: string; to: string; ranged: boolean; ult: boolean }
/** Statut posé ce pas de temps, ou repoussé par sa cible. */
export type Affliction = {
  target: string
  source: string
  status: string
  resisted: boolean
}
export type TickFx = {
  hits: Hit[]
  events: FxEvent[]
  /** Statuts posés, hors bouclier : son montant s'affiche déjà en nombre. */
  afflictions: Affliction[]
  /** Unité qui lance son sort ce pas de temps. */
  ult: Fighter | null
  /** Cases couvertes par un sort de zone, et son lanceur. */
  zones: { caster: string; cells: Cell[] }[]
  /** Déplacements forcés et bonds : l'unité est déjà sur sa case d'arrivée. */
  shoves: { id: string; kind: 'PUSH' | 'PULL' | 'LEAP' | 'SWAP' }[]
  /** Unités qui entrent ou reviennent : invocation, résurrection. */
  arrivals: string[]
  /** Unités frappées par une explosion ou une exécution. */
  blasts: string[]
  /** Le journal est épuisé. */
  done: boolean
}

type Hurt = Extract<GridLogEntry, { type: 'ATTACK' | 'DAMAGE' }>

/**
 * Applique à `fighters` les entrées du journal jusqu'à `untilMs` exclu.
 * `untilMs` infini joue tout le reste d'un coup.
 */
export function stepReplay(
  fighters: Fighter[],
  log: GridLogEntry[],
  cursor: { i: number },
  untilMs: number,
  summonLabel = '',
): TickFx {
  const fx: TickFx = {
    hits: [],
    events: [],
    afflictions: [],
    ult: null,
    zones: [],
    shoves: [],
    arrivals: [],
    blasts: [],
    done: false,
  }
  const byId = (id: string) => fighters.find((f) => f.id === id)
  const energy = (f: Fighter | undefined, value: number | undefined) => {
    if (f && value !== undefined) {
      f.energy = Math.min(100, (value / f.spellCost) * 100)
    }
  }
  const event = (target: string, kind: FxKind, value: number, big = false) =>
    fx.events.push({ target, kind, value: Math.round(value), crit: false, big })

  const hurt = (e: Hurt, sourceId: string, big: boolean) => {
    const target = byId(e.targetId)
    const source = byId(sourceId)
    if (!target) {
      return
    }
    if (e.absorbed) {
      target.shield = Math.max(0, target.shield - e.absorbed)
      event(target.id, 'absorb', e.absorbed)
    }
    if (e.damage > 0) {
      fx.events.push({
        target: target.id,
        kind: 'damage',
        value: Math.round(e.damage),
        crit: e.crit === true,
        big,
      })
    }
    target.hp = e.targetHp
    energy(target, e.targetEnergy)
    if (source && e.healed) {
      source.hp = Math.min(source.maxHp, source.hp + e.healed)
      event(source.id, 'heal', e.healed)
    }
  }

  // Les statuts échus à l'instant `at` tombent ; le bouclier tombe avec le
  // sien, à l'échéance comme à la dissipation.
  const expire = (at: number) => {
    for (const f of fighters) {
      f.statuses = f.statuses.filter((s) => s.until > at)
      if (!f.statuses.some((s) => s.id === 'SHIELD')) {
        f.shield = 0
      }
    }
  }

  while (cursor.i < log.length) {
    const e = log[cursor.i] as GridLogEntry
    if (e.t >= untilMs) {
      expire(untilMs)
      return fx
    }
    cursor.i += 1
    // Avant chaque entrée, pour qu'un grand pas donne l'état d'un petit.
    expire(e.t)
    switch (e.type) {
      case 'MOVE':
        Object.assign(byId(e.unitId) ?? {}, toOffset(e.to))
        break
      case 'DISPLACE':
        Object.assign(byId(e.unitId) ?? {}, toOffset(e.to))
        fx.shoves.push({ id: e.unitId, kind: e.kind })
        break
      case 'ATTACK': {
        const attacker = byId(e.attackerId)
        fx.hits.push({
          from: e.attackerId,
          to: e.targetId,
          ranged: (attacker?.range ?? 1) > 1,
          ult: false,
        })
        energy(attacker, e.attackerEnergy)
        hurt(e, e.attackerId, false)
        break
      }
      case 'DAMAGE':
        hurt(e, e.sourceId, e.kind !== 'DOT' && e.kind !== 'REFLECT')
        if (e.kind === 'BOMB' || e.kind === 'EXECUTE') {
          fx.blasts.push(e.targetId)
        }
        break
      case 'CAST': {
        const caster = byId(e.casterId)
        if (caster) {
          caster.energy = 0
          fx.ult = caster
          if (e.cells) {
            fx.zones.push({ caster: caster.id, cells: e.cells.map(toOffset) })
          }
          for (const to of e.targetIds) {
            if (to !== caster.id) {
              fx.hits.push({ from: caster.id, to, ranged: true, ult: true })
            }
          }
        }
        break
      }
      case 'ENERGY':
        energy(byId(e.targetId), e.targetEnergy)
        break
      case 'HEAL': {
        const target = byId(e.targetId)
        if (target) {
          target.hp = e.targetHp
          event(target.id, 'heal', e.healed, true)
        }
        break
      }
      case 'STATUS': {
        const target = byId(e.targetId)
        if (!target) {
          break
        }
        if (e.status !== 'SHIELD') {
          fx.afflictions.push({
            target: target.id,
            source: e.sourceId,
            status: e.status,
            resisted: e.resisted !== undefined,
          })
        }
        if (e.resisted) {
          break
        }
        if (e.status === 'SHIELD') {
          target.shield = e.amount ?? 0
          event(target.id, 'shield', target.shield, true)
        }
        target.statuses = [
          ...target.statuses.filter((s) => s.id !== e.status),
          { id: e.status, until: e.t + e.durationMs, source: e.sourceId },
        ]
        break
      }
      case 'STATUS_END': {
        const target = byId(e.targetId)
        if (target) {
          target.statuses = target.statuses.filter((s) => s.id !== e.status)
        }
        break
      }
      case 'SUMMON':
        fighters.push({
          ...toFighter(
            { ...e.unit, name: e.unit.name ?? summonLabel, cell: e.cell },
            e.unit.id.startsWith('A') ? 'A' : 'B',
          ),
          archetype: 'SUPPORT',
        })
        fx.arrivals.push(e.unit.id)
        break
      case 'REVIVE': {
        const target = byId(e.targetId)
        if (target) {
          Object.assign(target, toOffset(e.cell), {
            hp: e.hp,
            alive: true,
            energy: 0,
          })
          fx.arrivals.push(target.id)
        }
        break
      }
      case 'DEATH': {
        const dead = byId(e.unitId)
        if (dead) {
          Object.assign(dead, { hp: 0, shield: 0, alive: false, statuses: [] })
        }
        break
      }
      default:
        break
    }
  }
  // Journal épuisé : l'état est celui de la fin du combat, quelle que soit
  // la taille du dernier pas.
  expire(log[log.length - 1]?.t ?? untilMs)
  fx.done = true
  return fx
}
