import { DEFAULT_GRID_RULES, type GridRules } from '../combat/grid/grid-rules'
import type { GridUnit } from '../combat/grid/grid-simulator'
import { hashSeed, mulberry32 } from '../combat/grid/rng'
import { STAGES_PER_CHAPTER } from '../content/campaign.definitions'

// Règles pures du défi de la semaine : un niveau de campagne déjà battu,
// rejoué avec un ou deux modificateurs tirés de la clé de semaine. Le tirage
// est global (même défi pour tous) ; seul le niveau suit la progression.

export const WEEKLY_CHALLENGE_MODIFIERS = [
  'SWIFT',
  'GIANTS',
  'CHARGED',
  'ELEMENTAL',
  'VAMPIRIC',
] as const

export type WeeklyChallengeModifier =
  (typeof WEEKLY_CHALLENGE_MODIFIERS)[number]

/**
 * Pure : les modificateurs de la semaine, tirés de la clé de semaine seule.
 * Un sur deux semaines en porte deux, distincts.
 */
export function weeklyModifiers(weekKey: string): WeeklyChallengeModifier[] {
  const rng = mulberry32(hashSeed(`weekly-challenge:${weekKey}`))
  const pool = [...WEEKLY_CHALLENGE_MODIFIERS]
  const count = rng() < 0.5 ? 1 : 2
  const picked: WeeklyChallengeModifier[] = []
  for (let i = 0; i < count; i++) {
    const [m] = pool.splice(Math.floor(rng() * pool.length), 1)
    if (m) {
      picked.push(m)
    }
  }
  return picked
}

/**
 * Pure : le niveau du défi, le plus avancé que le joueur a battu. Un boss
 * cède la place au niveau qui le précède : ses totems et ses PV sont réglés
 * pour un combat à part. null tant qu'aucun niveau n'est battu.
 */
export function weeklyChallengeStage(progress: {
  highestChapter: number
  highestIndex: number
}): { chapter: number; index: number } | null {
  if (progress.highestIndex < 1) {
    return null
  }
  return {
    chapter: progress.highestChapter,
    index: Math.min(progress.highestIndex, STAGES_PER_CHAPTER - 1),
  }
}

// Chaque modificateur garde le défi jouable pour le joueur de référence du
// niveau (weekly-challenge-balance.test.ts) : ce qu'il durcit d'un côté, il
// le rend de l'autre.
const ENEMY_TRANSFORMS: Record<
  WeeklyChallengeModifier,
  (u: GridUnit) => GridUnit
> = {
  // Ennemis plus rapides, un peu plus fragiles.
  SWIFT: (u) => ({ ...u, spd: u.spd * 1.3, hp: Math.round(u.hp * 0.8) }),
  // PV ×1,6, ATQ réduite d'un tiers.
  GIANTS: (u) => ({
    ...u,
    hp: Math.round(u.hp * 1.6),
    atk: Math.round(u.atk * 0.67),
  }),
  // Les sorts ennemis partent dès la première seconde, sur des ennemis un
  // peu plus fragiles.
  CHARGED: (u) => ({
    ...u,
    hp: Math.round(u.hp * 0.85),
    ...(u.spell && { spell: { ...u.spell, startEnergy: u.spell.cost } }),
  }),
  // Seuls les écarts d'élément changent (weeklyRules) : un bonus de PV rendait
  // injouables les étages où l'équipe de référence subit l'élément.
  ELEMENTAL: (u) => u,
  // Les ennemis se soignent sur leurs coups.
  VAMPIRIC: (u) => ({ ...u, lifesteal: u.lifesteal + 20 }),
}

/** Pure : les ennemis du niveau, transformés par les modificateurs. */
export function applyWeeklyModifiers(
  enemies: readonly GridUnit[],
  modifiers: readonly WeeklyChallengeModifier[],
): GridUnit[] {
  return enemies.map((unit) =>
    modifiers.reduce((u, m) => ENEMY_TRANSFORMS[m](u), unit),
  )
}

/** Pure : les règles du combat ; « Élémentaire » double les écarts d'élément. */
export function weeklyRules(
  modifiers: readonly WeeklyChallengeModifier[],
): Partial<GridRules> {
  if (!modifiers.includes('ELEMENTAL')) {
    return {}
  }
  const r = DEFAULT_GRID_RULES
  const round = (x: number) => Math.round(x * 1000) / 1000
  return {
    elementAdvantageMult: round(2 * r.elementAdvantageMult - 1),
    elementAdvantageCritBonus: 2 * r.elementAdvantageCritBonus,
    elementDisadvantageMult: round(2 * r.elementDisadvantageMult - 1),
  }
}

/** Pure : victoire sans perte, aucune unité de départ du joueur n'est tombée. */
export function isFlawless(
  teamA: readonly GridUnit[],
  log: readonly { type: string; unitId?: string }[],
): boolean {
  const ids = new Set(teamA.map((u) => u.id))
  return !log.some(
    (e) => e.type === 'DEATH' && e.unitId !== undefined && ids.has(e.unitId),
  )
}
