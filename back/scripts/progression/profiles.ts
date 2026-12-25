/**
 * Les trois profils de joueurs. Tout ce qui est ici est une HYPOTHÈSE de
 * comportement ; les règles et les montants viennent du code du jeu.
 */
export type ProfileKey = 'occasionnel' | 'regulier' | 'acharne'

export type Profile = {
  label: string
  /** Chance de se connecter un jour donné. */
  playChance: number
  /** Heures de connexion (UTC) ; chacune bouge de ± 1 h. */
  sessions: readonly number[]
  /** Combats joués à la main par connexion, au plus. */
  maxBattles: number
  /** Défaites en campagne acceptées dans une journée. */
  maxLosses: number
  /** Part des balayages faits dans les tours une fois un étage battu. */
  towerShare: number
  /** Cherche les bonus de set et trie son équipement. */
  optimizesGear: boolean
  /** Utilise commandes, alchimie et monstre errant une fois débloqués. */
  usesFeatures: boolean
  /** Achète des doublons d'épiques et de légendaires pour les faire monter. */
  buysDuplicates: boolean
  /** Raid d'équipe : meilleur palier atteint chaque semaine, null sans équipe. */
  raid: { pct: 25 | 50 | 75 | 100; level: number } | null
  /** Ordre d'achat dans l'arbre ; le reste des points suit au hasard. */
  build: readonly (readonly [effect: string, rank: number])[]
}

const ECONOMY_BUILD = [
  ['PC_VAULT', 1],
  ['SWEEP_COST', 1],
  ['DAILY_SHOP_SLOT', 1],
  ['UNLOCK_ORDERS', 1],
  ['UNLOCK_ALCHEMY', 1],
  ['PC_REGEN', 3],
  ['REGEN', 5],
  ['TOKEN_VAULT', 2],
  ['GOLD_BONUS', 7],
  ['COMBAT_XP_BONUS', 5],
  ['PC_VAULT', 5],
  ['LUCK', 5],
  ['GOLDEN_BALL_CHANCE', 4],
  ['DROP_BONUS', 4],
  ['FREE_PULL_CHANCE', 5],
  ['MULTI_TOKEN_CHANCE', 5],
  ['WAKE_TOKENS', 3],
  ['PITY_BOOST', 5],
  ['DUST_HARVEST', 8],
  ['FARM_DUST_BONUS', 3],
  ['UNLOCK_WANDERER', 1],
] as const

export const PROFILES: Record<ProfileKey, Profile> = {
  occasionnel: {
    label: 'Occasionnel',
    playChance: 0.55,
    sessions: [19],
    maxBattles: 10,
    maxLosses: 2,
    towerShare: 0.2,
    optimizesGear: false,
    usesFeatures: false,
    buysDuplicates: false,
    raid: null,
    build: [],
  },
  regulier: {
    label: 'Régulier',
    playChance: 0.88,
    sessions: [11, 19],
    maxBattles: 25,
    maxLosses: 4,
    towerShare: 0.4,
    optimizesGear: true,
    usesFeatures: true,
    buysDuplicates: false,
    raid: { pct: 75, level: 0 },
    build: ECONOMY_BUILD.slice(0, 9),
  },
  acharne: {
    label: 'Acharné',
    playChance: 1,
    sessions: [7, 11, 15, 18, 22],
    maxBattles: 60,
    maxLosses: 8,
    towerShare: 0.5,
    optimizesGear: true,
    usesFeatures: true,
    buysDuplicates: true,
    raid: { pct: 100, level: 1 },
    build: ECONOMY_BUILD,
  },
}
