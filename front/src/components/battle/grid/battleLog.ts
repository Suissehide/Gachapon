// Le journal du moteur, réduit à ce qui se raconte : qui frappe, qui lance,
// qui soigne, quel statut tombe sur qui, qui meurt. Les déplacements et la
// jauge restent à la scène.
import type { GridLogEntry, GridUnit } from '../../../api/combat.api.ts'
import type { Side } from './replay.ts'

export type Who = { name: string; side: Side; element: string | null }
export type LogLine = {
  /** Rang de l'entrée dans le journal du moteur. */
  id: number
  /** Instant du combat, en ms. */
  t: number
  kind:
    | 'attack'
    | 'damage'
    | 'cast'
    | 'heal'
    | 'status'
    | 'death'
    | 'summon'
    | 'revive'
    | 'win'
    | 'timeout'
  actor?: Who
  target?: Who
  amount?: number
  crit?: boolean
  spell?: string
  /** Un dégât qui n'est pas un coup : sort, brûlure, renvoi, exécution, bombe. */
  via?: 'SPELL' | 'DOT' | 'REFLECT' | 'EXECUTE' | 'BOMB'
  /** L'élément de l'attaquant a pesé, pour ou contre lui. */
  edge?: 'strong' | 'weak'
  /** Statut posé, avec sa force en % pour un bonus ou un malus de stat. */
  status?: string
  pct?: number
  /** La cible y a résisté : rien n'a été posé. */
  resisted?: boolean
  /** Camp vainqueur, pour `win`. */
  side?: Side
}

const sideOf = (id: string): Side => (id.startsWith('A') ? 'A' : 'B')

const edgeOf = (mult: number | undefined) =>
  mult === undefined || mult === 1
    ? {}
    : { edge: mult > 1 ? ('strong' as const) : ('weak' as const) }

/** Les lignes du journal jusqu'à l'instant `untilMs` du combat. */
export function battleLogLines(
  log: readonly GridLogEntry[],
  teamA: readonly GridUnit[],
  teamB: readonly GridUnit[],
  untilMs: number,
): LogLine[] {
  const units = new Map([...teamA, ...teamB].map((u) => [u.id, u]))
  const who = (id: string): Who => ({
    name: units.get(id)?.name ?? id,
    side: sideOf(id),
    element: units.get(id)?.element ?? null,
  })
  const lines: LogLine[] = []
  for (const [id, e] of log.entries()) {
    if (e.t > untilMs) {
      break
    }
    switch (e.type) {
      case 'ATTACK':
        lines.push({
          id,
          t: e.t,
          kind: 'attack',
          actor: who(e.attackerId),
          target: who(e.targetId),
          amount: e.damage,
          crit: e.crit,
          ...edgeOf(e.elementMult),
        })
        break
      case 'DAMAGE':
        lines.push({
          id,
          t: e.t,
          kind: 'damage',
          actor: who(e.sourceId),
          target: who(e.targetId),
          amount: e.damage,
          crit: e.crit ?? false,
          via: e.kind,
          ...edgeOf(e.elementMult),
        })
        break
      case 'CAST':
        lines.push({
          id,
          t: e.t,
          kind: 'cast',
          actor: who(e.casterId),
          spell: units.get(e.casterId)?.spellName ?? '',
        })
        break
      case 'HEAL':
        lines.push({
          id,
          t: e.t,
          kind: 'heal',
          actor: who(e.sourceId),
          target: who(e.targetId),
          amount: e.healed,
        })
        break
      case 'STATUS':
        lines.push({
          id,
          t: e.t,
          kind: 'status',
          actor: who(e.sourceId),
          target: who(e.targetId),
          status: e.status,
          ...(e.amount !== undefined && { amount: e.amount }),
          ...(e.pct !== undefined && { pct: e.pct }),
          ...(e.resisted && { resisted: true }),
        })
        break
      case 'SUMMON':
        units.set(e.unit.id, e.unit)
        lines.push({
          id,
          t: e.t,
          kind: 'summon',
          actor: who(e.casterId),
          target: who(e.unit.id),
        })
        break
      case 'REVIVE':
        lines.push({
          id,
          t: e.t,
          kind: 'revive',
          actor: who(e.casterId),
          target: who(e.targetId),
        })
        break
      case 'DEATH':
        lines.push({ id, t: e.t, kind: 'death', actor: who(e.unitId) })
        break
      case 'WIN':
        lines.push({ id, t: e.t, kind: 'win', side: e.side })
        break
      case 'TIMEOUT':
        lines.push({ id, t: e.t, kind: 'timeout' })
        break
      default:
        break
    }
  }
  return lines
}

/** Un pourcentage lisible : entier dès 10, une décimale en dessous. */
export const roundPct = (value: number): number =>
  Math.abs(value) >= 10 ? Math.round(value) : Math.round(value * 10) / 10
