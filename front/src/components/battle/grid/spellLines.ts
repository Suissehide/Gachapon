import type { GridLogEntry } from '../../../api/combat.api.ts'

export type SpellLineParts = {
  /** « Si la cible … : », quand l'effet est conditionnel. */
  condition?: string
  body: { text: string; strong?: true }[]
  /** Le destinataire entre parenthèses, sans elles. */
  recipient?: string
}

const CONDITION = /^((?:Si|If)\b[^:]*?:)\s+/
const RECIPIENT = /\s*\(([^)]+)\)$/
/** Un chiffre et son unité : pourcentage, secondes, répétitions, cases. */
const FIGURE =
  /(\d+(?:[.,]\d+)?\s?%|\d+(?:[.,]\d+)?\s?s\b|\d+ (?:fois|times|cases?|cells?))/

/** Découpe une ligne de sort pour l'afficher : condition, chiffres, destinataire. */
export function spellLineParts(line: string): SpellLineParts {
  let rest = line.replace(/\.$/, '')
  const condition = CONDITION.exec(rest)?.[1]
  if (condition) {
    rest = rest.slice(CONDITION.exec(rest)?.[0].length)
  }
  const recipient = RECIPIENT.exec(rest)?.[1]
  if (recipient) {
    rest = rest.replace(RECIPIENT, '')
  }
  const body = rest
    .split(FIGURE)
    .filter((text) => text !== '')
    .map((text) =>
      FIGURE.test(text) ? { text, strong: true as const } : { text },
    )
  return {
    ...(condition && { condition }),
    body,
    ...(recipient && { recipient }),
  }
}

/** Durée pendant laquelle une ligne reste allumée après son effet. */
const LIT_MS = 700

const DAMAGE_KINDS: Record<string, string[]> = {
  SPELL: ['DAMAGE', 'DAMAGE_MAX_HP'],
  DOT: ['DOT'],
  BOMB: ['BOMB'],
  EXECUTE: ['EXECUTE'],
  REFLECT: ['STATUS:REFLECT'],
}
const STATUS_KINDS: Record<string, string> = {
  SHIELD: 'SHIELD',
  DOT: 'DOT',
  BOMB: 'BOMB',
}

/** L'unité à l'origine d'une entrée ; un déplacement n'en nomme pas. */
function authorOf(e: GridLogEntry): string | null {
  if ('casterId' in e) {
    return e.casterId
  }
  return 'sourceId' in e ? e.sourceId : null
}

function namesOf(e: GridLogEntry): string[] {
  switch (e.type) {
    case 'CAST':
      return ['SHAPE']
    case 'DAMAGE':
      return DAMAGE_KINDS[e.kind] ?? []
    case 'HEAL':
      return ['HEAL', 'STATUS:REGEN']
    case 'STATUS':
      return [STATUS_KINDS[e.status] ?? `STATUS:${e.status}`]
    case 'ENERGY':
      return [e.delta > 0 ? 'ENERGY_GIVE' : 'ENERGY_DRAIN']
    case 'DISPLACE':
      return [e.kind]
    case 'SUMMON':
    case 'REVIVE':
      return [e.type]
    default:
      return []
  }
}

function kindsOf(e: GridLogEntry, casterId: string): string[] {
  const author = authorOf(e)
  return author === null || author === casterId ? namesOf(e) : []
}

/**
 * Les natures de ligne dont l'effet vient de se produire dans la démo : la
 * ligne correspondante s'allume pendant que le plateau le montre.
 */
export function activeSpellKinds(
  log: readonly GridLogEntry[],
  elapsedMs: number,
  casterId = 'A0',
): Set<string> {
  const lit = new Set<string>()
  for (const e of log) {
    if (e.t <= elapsedMs && e.t > elapsedMs - LIT_MS) {
      for (const kind of kindsOf(e, casterId)) {
        lit.add(kind)
      }
    }
  }
  return lit
}
