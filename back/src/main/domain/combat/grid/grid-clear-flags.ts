import type { GridLogEntry } from './grid-simulator'

/** Taille d'une équipe complète : en dessous, le joueur est en sous-effectif. */
const FULL_TEAM = 5

/**
 * Victoire sans perte : aucune carte du joueur n'est morte. Une invocation
 * n'est pas une carte : son identifiant n'est pas dans `allyIds`.
 */
export function gridFlawless(
  log: readonly GridLogEntry[],
  allyIds: readonly string[],
): boolean {
  const allies = new Set(allyIds)
  return !log.some((e) => e.type === 'DEATH' && allies.has(e.unitId))
}

export function gridClearFlags(
  log: readonly GridLogEntry[],
  allyIds: readonly string[],
  stage: { chapter: number; index: number },
): { flawless: boolean; understaffed: boolean } {
  // Aux deux premiers niveaux, un nouveau joueur n'a pas encore cinq cartes.
  const isTrivialStage = stage.chapter === 1 && stage.index <= 2
  return {
    flawless: gridFlawless(log, allyIds),
    understaffed: allyIds.length < FULL_TEAM && !isTrivialStage,
  }
}
