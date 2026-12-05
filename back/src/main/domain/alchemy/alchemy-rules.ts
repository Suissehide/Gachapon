import Boom from '@hapi/boom'

import type { CardRarity } from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type {
  AlchemyFromRarity,
  AlchemyPick,
} from '../../types/domain/alchemy/alchemy.domain.interface'
import type { ConfigKey } from '../../types/infra/config/config.service.interface'
import { MAX_PALIER } from '../card-leveling/card-leveling.domain'
import { RARITY_ORDER } from '../wagers/wager-rules'

export const ALCHEMY_FROM_RARITIES: AlchemyFromRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
]

/** Plafond d'un appel : le chaudron transmute au plus autant d'un coup. */
export const ALCHEMY_MAX_COUNT = 100

export const ALCHEMY_COST_KEYS = {
  COMMON: 'alchemy.costCommon',
  UNCOMMON: 'alchemy.costUncommon',
  RARE: 'alchemy.costRare',
  EPIC: 'alchemy.costEpic',
} as const satisfies Record<AlchemyFromRarity, ConfigKey>

export function nextRarity(r: CardRarity): CardRarity | null {
  return RARITY_ORDER[RARITY_ORDER.indexOf(r) + 1] ?? null
}

type GuardedStack = {
  quantity: number
  palier: number
  alchemyReserve: boolean
}

type IngredientCard = GuardedStack & {
  id: string
  card: { rarity: CardRarity }
}

/** Doublons qu'il faut encore pour monter la carte jusqu'au dernier palier. */
export function ascensionReserve(palier: number): number {
  return Math.max(0, MAX_PALIER - palier)
}

/** Exemplaires que le chaudron peut prendre : jamais le dernier, ni ceux de
 *  la réserve d'ascension quand le joueur l'a activée. */
export function usableCopies(stack: GuardedStack): number {
  const keep = 1 + (stack.alchemyReserve ? ascensionReserve(stack.palier) : 0)
  return Math.max(0, stack.quantity - keep)
}

function checkPick(
  fromRarity: CardRarity,
  pick: AlchemyPick,
  userCards: Map<string, IngredientCard>,
): IngredientCard {
  if (!Number.isInteger(pick.amount) || pick.amount <= 0) {
    throw Boom.badRequest(errorMessage('alchemy.invalidAmount'))
  }
  const userCard = userCards.get(pick.userCardId)
  if (!userCard) {
    throw Boom.badRequest(errorMessage('alchemy.unknownCard'))
  }
  if (userCard.card.rarity !== fromRarity) {
    throw Boom.badRequest(errorMessage('alchemy.wrongRarity'))
  }
  return userCard
}

/**
 * Lève un Boom.badRequest si la sélection n'est pas une recette valide :
 * cran inexistant, montant invalide, carte inconnue / d'une autre rareté,
 * dernier exemplaire entamé (montants sommés par carte), ou
 * total ≠ cost.
 */
export function validateIngredients(
  fromRarity: CardRarity,
  picks: AlchemyPick[],
  userCards: Map<string, IngredientCard>,
  cost: number,
): void {
  if (nextRarity(fromRarity) === null) {
    throw Boom.badRequest(errorMessage('alchemy.noTierFromLegendary'))
  }
  const perCard = new Map<string, number>()
  for (const pick of picks) {
    const userCard = checkPick(fromRarity, pick, userCards)
    perCard.set(userCard.id, (perCard.get(userCard.id) ?? 0) + pick.amount)
  }
  for (const [id, amount] of perCard) {
    const userCard = userCards.get(id)
    if (!userCard) {
      throw new Error(
        `Carte ${id} introuvable alors qu'elle vient d'être trouvée`,
      )
    }
    const { quantity } = userCard
    if (quantity - amount < 1) {
      throw Boom.badRequest(
        errorMessage('alchemy.wouldLeaveZeroCopies', { amount, quantity }),
      )
    }
    const usable = usableCopies(userCard)
    if (amount > usable) {
      throw Boom.badRequest(
        errorMessage('alchemy.reservedCopies', { amount, usable }),
      )
    }
  }
  const total = [...perCard.values()].reduce((s, n) => s + n, 0)
  if (total !== cost) {
    throw Boom.badRequest(
      errorMessage('alchemy.wrongTotal', { expected: cost, got: total }),
    )
  }
}

/** Sélection gloutonne : piles les plus fournies d'abord ; null si impossible. */
export function suggestIngredients(
  stacks: { userCardId: string; available: number }[],
  cost: number,
): AlchemyPick[] | null {
  let need = cost
  const picks: AlchemyPick[] = []
  for (const s of [...stacks].sort((a, b) => b.available - a.available)) {
    if (need === 0) {
      break
    }
    const take = Math.min(need, s.available)
    if (take > 0) {
      picks.push({ userCardId: s.userCardId, amount: take })
      need -= take
    }
  }
  return need === 0 ? picks : null
}

export function maxTransmutations(
  stacks: { available: number }[],
  cost: number,
): number {
  return Math.floor(stacks.reduce((s, x) => s + x.available, 0) / cost)
}
