/**
 * Réglages du combat sur grille. Les valeurs de rythme sont des points de
 * départ : les appelants passeront celles de `GlobalConfig`.
 */
export type GridRules = {
  /** Seuil de défense K de `damageReduction`. */
  defenseK: number
  elementAdvantageMult: number
  elementDisadvantageMult: number
  /** Délai entre deux attaques d'une unité dont la vitesse vaut `spdRef`. */
  attackIntervalMs: number
  /** Plancher de l'intervalle d'attaque, quelle que soit la vitesse. */
  minAttackIntervalMs: number
  spdRef: number
  /** Durée d'un pas d'une case. */
  moveMs: number
  /** Délai avant de réessayer quand aucune action n'est possible. */
  waitMs: number
  /** Durée simulée maximale d'un combat. */
  timeoutMs: number
}

export const DEFAULT_GRID_RULES: GridRules = {
  defenseK: 1000,
  elementAdvantageMult: 1.3,
  elementDisadvantageMult: 0.75,
  attackIntervalMs: 1500,
  minAttackIntervalMs: 100,
  spdRef: 100,
  moveMs: 400,
  waitMs: 200,
  timeoutMs: 90_000,
}
