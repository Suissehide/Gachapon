/** Les réglages à comparer. `actuel` est le jeu tel quel. */
import { BASE, type Tuning } from './scenario'

const SETS = {
  'set.affutCritRatePct': 14,
  'set.sangsueLifestealPct': 12,
} as const
/** Poussière en échange d'un doublon qui manque pour monter d'un palier. */
const ASCENSION = { EPIC: 4000, LEGENDARY: 12_000 } as const
const ASCENSION_CHERE = { EPIC: 8000, LEGENDARY: 25_000 } as const
const PACKS = {
  'Pack Starter': 7500,
  'Pack Aventurier': 67_500,
  'Pack Légende': 180_000,
} as const

export const SCENARIOS: Record<string, Tuning> = {
  actuel: BASE,
  sets: { config: SETS },
  stock: { config: { tokenMaxStock: 24 } },
  paliers: { config: {}, duplicateSubstitute: ASCENSION },
  paliersChers: { config: {}, duplicateSubstitute: ASCENSION_CHERE },
  packs: { config: {}, shopCosts: PACKS },
  propose: {
    config: { tokenMaxStock: 24 },
    duplicateSubstitute: ASCENSION_CHERE,
    shopCosts: PACKS,
  },
}
