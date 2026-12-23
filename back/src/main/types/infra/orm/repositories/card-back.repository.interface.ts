import type {
  CardBackFacts,
  OwnedCardBack,
} from '../../../domain/card-backs/card-backs.types'
import type { PrimaTransactionClient } from '../client'

export interface ICardBackRepository {
  findOwned(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<OwnedCardBack[]>
  loadFacts(userId: string, tx?: PrimaTransactionClient): Promise<CardBackFacts>
  /** Sans effet sur les dos déjà possédés. */
  grant(
    userId: string,
    codes: string[],
    opts?: { tx?: PrimaTransactionClient; seen?: boolean },
  ): Promise<void>
  markSeen(userId: string): Promise<void>
  findSelected(userId: string): Promise<string | null>
  setSelected(userId: string, code: string | null): Promise<void>
}
