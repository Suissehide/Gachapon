// Lecteur du journal du moteur sur grille pour l'écran de mise au point
// (route /dev-combat-grid). Le combat est calculé par le serveur ; ici on ne
// fait que le rejouer, pas à pas, sur l'état que la scène affiche.
import type {
  GridCell,
  GridDebugUnit,
  GridLogEntry,
} from '../../../api/combat.api.ts'
import type {
  CardArchetype,
  CardElement,
} from '../../../constants/card.constant.ts'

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
  level: number
  /** Boss : une unité comme les autres sur sa case, en carte géante. */
  boss?: boolean
  /** Tourelle : une invocation immobile. */
  turret?: boolean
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
    statuses: { id: string; until: number }[]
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

export const BOARD: Cell[] = Array.from(
  { length: (2 * RADIUS + 1) ** 2 },
  (_, i) => cell(i % (2 * RADIUS + 1), Math.floor(i / (2 * RADIUS + 1))),
).filter((at) => hexDist(at, CENTER) <= RADIUS)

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

/** Les unités du placement, avec les chiffres que le serveur leur a donnés. */
export function startReplay(
  lineup: Fighter[],
  units: GridDebugUnit[],
  locale: string,
): Fighter[] {
  return units.flatMap((u) => {
    const placed = lineup.find((f) => f.id === u.id)
    if (!placed) {
      return []
    }
    return [
      {
        ...placed,
        ...toOffset(u.cell),
        rarity: u.rarity,
        element: u.element,
        archetype: u.archetype,
        boss: u.boss,
        hp: u.hp,
        maxHp: u.hp,
        range: u.range,
        spellCost: u.spellCost,
        energy: (u.startEnergy / u.spellCost) * 100,
        spellName: locale === 'fr' ? u.spell.nameFr : u.spell.nameEn,
      },
    ]
  })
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
export type TickFx = {
  hits: Hit[]
  events: FxEvent[]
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

/** Applique à `fighters` les entrées du journal jusqu'à `untilMs` exclu. */
export function stepReplay(
  fighters: Fighter[],
  log: GridLogEntry[],
  cursor: { i: number },
  untilMs: number,
): TickFx {
  const fx: TickFx = {
    hits: [],
    events: [],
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

  for (const f of fighters) {
    f.statuses = f.statuses.filter((s) => s.until > untilMs)
    // Le bouclier tombe avec son statut, à l'échéance comme à la dissipation.
    if (!f.statuses.some((s) => s.id === 'SHIELD')) {
      f.shield = 0
    }
  }

  while (cursor.i < log.length) {
    const e = log[cursor.i] as GridLogEntry
    if (e.t >= untilMs) {
      return fx
    }
    cursor.i += 1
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
        if (!target || e.resisted) {
          break
        }
        if (e.status === 'SHIELD') {
          target.shield = e.amount ?? 0
          event(target.id, 'shield', target.shield, true)
        }
        target.statuses = [
          ...target.statuses.filter((s) => s.id !== e.status),
          { id: e.status, until: e.t + e.durationMs },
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
          ...makeFighter(
            {
              id: e.unit.id,
              name: 'Invocation',
              imageUrl: null,
              rarity: 'COMMON',
              element: e.unit.element,
              archetype: 'SUPPORT',
              level: 1,
              turret: !e.unit.mobile,
            },
            e.unit.id.startsWith('A') ? 'A' : 'B',
            toOffset(e.cell),
          ),
          hp: e.unit.hp,
          maxHp: e.unit.hp,
          range: e.unit.range,
        })
        fx.arrivals.push(e.unit.id)
        break
      case 'REVIVE': {
        const target = byId(e.targetId)
        if (target) {
          Object.assign(target, toOffset(e.cell), { hp: e.hp, alive: true })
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
  fx.done = true
  return fx
}
