import type { GridRules } from './grid-rules'
import { type LoggedStatusId, STATUS_KIND, type StatusId } from './spell'

/** Un statut est actif tant que `now < until`. */
export type ActiveStatus = {
  status: StatusId
  /** 0 pour les statuts sans pourcentage. */
  pct: number
  until: number
  sourceId: string
  /** Prochain tick, pour la régénération. */
  nextAt?: number
}

export type Shield = { amount: number; until: number }

/** Une pose de dégâts sur la durée ; son dernier tick tombe à `until`. */
export type Dot = {
  perTick: number
  until: number
  nextAt: number
  sourceId: string
}

/** Une bombe posée : ses dégâts bruts sont fixés à la pose. */
export type Bomb = {
  raw: number
  /** Instant de l'explosion. */
  at: number
  sourceId: string
  element: string | null
  armorPen: number
}

/** Tout ce qu'une unité porte comme bonus et malus. */
export type StatusBook = {
  list: ActiveStatus[]
  shield: Shield | null
  dots: Dot[]
  bomb: Bomb | null
  /** Fin du dernier étourdissement ou gel, posé ou retiré. */
  lastControlEnd: number
}

export const emptyBook = (): StatusBook => ({
  list: [],
  shield: null,
  dots: [],
  bomb: null,
  lastControlEnd: Number.NEGATIVE_INFINITY,
})

const isControl = (status: StatusId): boolean =>
  status === 'STUN' || status === 'FREEZE'

export function getStatus(
  book: StatusBook,
  status: StatusId,
  now: number,
): ActiveStatus | undefined {
  return book.list.find((s) => s.status === status && now < s.until)
}

/** Fin de l'étourdissement ou du gel en cours, `null` s'il n'y en a pas. */
export const controlledUntil = (book: StatusBook, now: number): number | null =>
  book.list.find((s) => isControl(s.status) && now < s.until)?.until ?? null

export const isControlled = (book: StatusBook, now: number): boolean =>
  controlledUntil(book, now) !== null

export const activeShield = (book: StatusBook, now: number): Shield | null =>
  book.shield && book.shield.amount > 0 && now < book.shield.until
    ? book.shield
    : null

export type ApplyOutcome = 'APPLIED' | 'IGNORED' | 'IMMUNITY' | 'CONTROL'

/** Pourquoi une pose serait refusée, avant de regarder l'existant. */
function refusal(
  book: StatusBook,
  status: StatusId,
  now: number,
  rules: GridRules,
): 'IMMUNITY' | 'CONTROL' | null {
  if (STATUS_KIND[status] === 'DEBUFF' && getStatus(book, 'IMMUNITY', now)) {
    return 'IMMUNITY'
  }
  // Couvre à la fois « déjà sous contrôle » et l'immunité qui suit.
  if (
    isControl(status) &&
    now < book.lastControlEnd + rules.controlImmunityMs
  ) {
    return 'CONTROL'
  }
  return null
}

/**
 * Pose un statut. Sur un statut déjà présent, le plus fort gagne ; à force
 * égale, la durée la plus longue. `IGNORED` : la pose ne change rien.
 */
export function applyStatus(
  book: StatusBook,
  incoming: ActiveStatus,
  now: number,
  rules: GridRules,
): ApplyOutcome {
  const refused = refusal(book, incoming.status, now, rules)
  if (refused) {
    return refused
  }
  const existing = getStatus(book, incoming.status, now)
  if (
    existing &&
    (incoming.pct < existing.pct ||
      (incoming.pct === existing.pct && incoming.until <= existing.until))
  ) {
    return 'IGNORED'
  }
  // Un statut échu à cet instant précis peut encore devoir son dernier tick.
  book.list = book.list.filter(
    (s) => s.status !== incoming.status && now <= s.until,
  )
  book.list.push(
    incoming.status === 'REGEN'
      ? {
          ...incoming,
          // Rafraîchie ou volée, une régénération garde son horloge de ticks.
          nextAt: existing?.nextAt ?? incoming.nextAt ?? now + rules.tickMs,
        }
      : incoming,
  )
  if (isControl(incoming.status)) {
    book.lastControlEnd = incoming.until
  }
  return 'APPLIED'
}

/** Retire un statut avant son échéance ; `false` s'il n'était pas actif. */
export function removeStatus(
  book: StatusBook,
  status: StatusId,
  now: number,
): boolean {
  if (!getStatus(book, status, now)) {
    return false
  }
  book.list = book.list.filter((s) => s.status !== status)
  if (isControl(status)) {
    book.lastControlEnd = now
  }
  return true
}

/** Multiplicateur d'une stat : (1 + bonus) × (1 − malus). */
export function statMultiplier(
  book: StatusBook,
  stat: 'ATK' | 'DEF' | 'SPD',
  now: number,
): number {
  const up = getStatus(book, `${stat}_UP`, now)?.pct ?? 0
  const down = getStatus(book, `${stat}_DOWN`, now)?.pct ?? 0
  return (1 + up / 100) * (1 - down / 100)
}

/** Les bonus ou les malus actifs, bouclier et dégâts sur la durée compris. */
export function activeIds(
  book: StatusBook,
  kind: 'BUFF' | 'DEBUFF',
  now: number,
): LoggedStatusId[] {
  const ids: LoggedStatusId[] = book.list
    .filter((s) => STATUS_KIND[s.status] === kind && now < s.until)
    .map((s) => s.status)
  if (kind === 'BUFF' && activeShield(book, now)) {
    ids.push('SHIELD')
  }
  if (kind === 'DEBUFF' && book.dots.length > 0) {
    ids.push('DOT')
  }
  if (kind === 'DEBUFF' && book.bomb) {
    ids.push('BOMB')
  }
  return ids
}
