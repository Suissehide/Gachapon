/**
 * Les réglages à comparer. `actuel` est le jeu tel quel, joué pour la
 * collection ; tous les autres jouent comme `doublons`, pour l'équipe.
 */
import { BASE, type Tuning } from './scenario'

const SETS = {
  'set.affutCritRatePct': 14,
  'set.sangsueLifestealPct': 12,
} as const
/** Vœu moins cher quand la carte est déjà possédée (52 500 et 150 000 en jeu). */
const COPIES = { EPIC: 8000, LEGENDARY: 25_000 } as const
const PACKS = {
  'Pack Starter': 7500,
  'Pack Aventurier': 67_500,
  'Pack Légende': 180_000,
} as const

export const SCENARIOS: Record<string, Tuning> = {
  actuel: BASE,
  /** Le jeu tel quel, joué pour l'équipe plutôt que pour la collection. */
  doublons: { config: {}, buysCopies: true },
  sets: { config: SETS, buysCopies: true },
  stock: { config: { tokenMaxStock: 24 }, buysCopies: true },
  copies: { config: {}, buysCopies: true, copyPrice: COPIES },
  packs: { config: {}, buysCopies: true, shopCosts: PACKS },
  propose: {
    config: { tokenMaxStock: 24 },
    buysCopies: true,
    shopCosts: PACKS,
  },
}
