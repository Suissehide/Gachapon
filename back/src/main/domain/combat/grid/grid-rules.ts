/**
 * Règles du combat sur grille. Ce sont des constantes du moteur, pas de la
 * configuration : tout le contenu est réglé sur elles.
 */
export type GridRules = {
  /** Seuil de défense K de `damageReduction`. */
  defenseK: number
  elementAdvantageMult: number
  /** Points de chance de critique ajoutés à un coup porté avec l'avantage. */
  elementAdvantageCritBonus: number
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
  /** Énergie gagnée par attaque de base. */
  energyPerAttack: number
  /** Énergie gagnée par point de pourcentage des PV max perdu. */
  energyPerHpPctLost: number
  /** Temps passé sans agir après un lancement. */
  castMs: number
  /** Durée d'animation d'un déplacement forcé. */
  displaceMs: number
  /** Attente d'un bond d'ouverture, le temps que les lignes s'engagent. */
  openingLeapMs: number
  /** Intervalle des dégâts sur la durée et de la régénération. */
  tickMs: number
  maxDotStacks: number
  /** Insensibilité à l'étourdissement et au gel après un contrôle. */
  controlImmunityMs: number
  /** Plafond des dégâts en % des PV max, en % de l'ATQ du lanceur. */
  maxHpDamageCapAtkPct: number
  /** Ce qu'une baisse peut prendre au plus à l'ATQ ou à la vitesse d'un boss, en %. */
  bossStatDownMaxPct: number
  minStatusMs: number
  /** Coût standard d'un sort, repère des coûts du catalogue. */
  spellCost: number
  /** Ce que chaque palier ajoute aux chiffres d'un sort, en %. */
  spellPalierPct: number
  /** Ce qu'une carte Lumière ou Ténèbres ajoute aux chiffres de son sort, en %. */
  astralSpellPct: number
}

export const DEFAULT_GRID_RULES: GridRules = {
  defenseK: 1000,
  elementAdvantageMult: 1.15,
  elementAdvantageCritBonus: 15,
  elementDisadvantageMult: 0.85,
  attackIntervalMs: 1500,
  minAttackIntervalMs: 100,
  spdRef: 100,
  moveMs: 400,
  waitMs: 200,
  timeoutMs: 90_000,
  energyPerAttack: 20,
  energyPerHpPctLost: 1.5,
  castMs: 500,
  displaceMs: 250,
  openingLeapMs: 1000,
  tickMs: 1000,
  maxDotStacks: 3,
  controlImmunityMs: 3000,
  maxHpDamageCapAtkPct: 300,
  bossStatDownMaxPct: 40,
  minStatusMs: 100,
  spellCost: 100,
  spellPalierPct: 8,
  astralSpellPct: 25,
}
