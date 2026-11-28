import type { GridLogEntry, GridSide } from './grid-simulator'

/**
 * Dégâts reçus par `targetId` d'après le journal : attaques de base et
 * dégâts de sort, dans leur montant avant bouclier. Avec `fromSide`, seules
 * comptent les sources de ce camp, invocations comprises (« A0+1 »).
 */
export function gridDamageTo(
  log: readonly GridLogEntry[],
  targetId: string,
  opts: { fromSide?: GridSide } = {},
): number {
  const counts = (sourceId: string): boolean =>
    opts.fromSide === undefined || sourceId.startsWith(opts.fromSide)
  let total = 0
  for (const entry of log) {
    if (entry.type === 'ATTACK' && entry.targetId === targetId) {
      total += counts(entry.attackerId) ? entry.damage : 0
    } else if (entry.type === 'DAMAGE' && entry.targetId === targetId) {
      total += counts(entry.sourceId) ? entry.damage : 0
    }
  }
  return total
}
