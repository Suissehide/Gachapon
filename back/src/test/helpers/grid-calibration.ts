// Calibration du contenu sur la grille : le joueur de référence du harnais
// historique (prisma/seed/balance-calibration.ts) joué avec de vraies cartes,
// la mesure d'un taux de victoire et la recherche d'une échelle de difficulté.
// Partagé par scripts/grid-fit-content.ts et les tests de garde.

import {
  BASE_STATS,
  mulberry32,
  profileCards,
  type ReferenceProfile,
  referencePieces,
  SET_DEFS,
} from '../../../prisma/seed/balance-calibration'
import type { Element } from '../../main/domain/combat/element'
import type { EquippedPiece } from '../../main/domain/combat/equipped-card-stats'
import { defaultFormation } from '../../main/domain/combat/grid/formation'
import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import type { GridUnit } from '../../main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../main/domain/combat/grid/grid-unit-builder'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { cardSpell } from '../../main/domain/content/spells/catalog'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'
import type { CardRarity } from '../../main/types/domain/gacha/gacha.types'

/** Les rôles du joueur de référence, dans l'ordre où son équipe grandit. */
const REFERENCE_ROLES: readonly CardArchetype[] = [
  'FIGHTER',
  'MAGE',
  'SUPPORT',
  'TANK',
  'RANGER',
]

const RARITIES: readonly CardRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
]

/** Étale trois valeurs sur `size` places : la place j prend la valeur j×3/size. */
export function spread<T>(three: readonly T[], size: number): T[] {
  return Array.from(
    { length: size },
    (_, j) => three[Math.floor((j * three.length) / size)] as T,
  )
}

/** La première carte du roster de ce rôle à cette rareté, ou à la suivante. */
function rosterCode(rarity: CardRarity, archetype: CardArchetype): string {
  for (const r of RARITIES.slice(RARITIES.indexOf(rarity))) {
    const found = Object.keys(CARD_ROSTER).find(
      (code) =>
        CARD_ROSTER[code]?.rarity === r &&
        CARD_ROSTER[code]?.archetype === archetype,
    )
    if (found) {
      return found
    }
  }
  throw new Error(`Aucune carte ${archetype} à partir de ${rarity}`)
}

/**
 * L'équipe du joueur de référence, prête à combattre côté A. Ses cartes
 * prennent `element` quel que soit le leur : le harnais suppose un joueur qui
 * contre l'élément d'en face.
 */
export function gridReferenceTeam(
  profile: ReferenceProfile,
  opts: { size: 3 | 4 | 5; element: Element | null; seed: number },
): GridUnit[] {
  const rng = mulberry32(opts.seed)
  const cards = spread(profileCards(profile), opts.size)
  const roles = REFERENCE_ROLES.slice(0, opts.size)
  const cells = defaultFormation(roles)
  return cards.map((card, i) => {
    const code = rosterCode(card.rarity as CardRarity, roles[i] as CardArchetype)
    const unit = toGridUnit(
      {
        id: `A${i}`,
        cell: cells[i] as GridUnit['cell'],
        code,
        level: card.level,
        palier: Math.min(7, Math.max(1, Math.ceil(card.level / 10))),
        finishes: [],
        pieces: referencePieces(profile, rng) as EquippedPiece[],
        setDefs: SET_DEFS,
        baseStats: BASE_STATS,
        spell: cardSpell(code).spell,
      },
      DEFAULT_GRID_RULES,
    )
    return { ...unit, element: opts.element }
  })
}
