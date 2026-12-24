import type { PrimaTransactionClient } from '../../infra/orm/client'
import type { CardBacksState } from './card-backs.types'

export interface ICardBacksDomain {
  /** Catalogue vu par le joueur ; attribue au passage les dos mérités. */
  getState(userId: string): Promise<CardBacksState>
  /** Attribue les dos mérités, dans la transaction de l'appelant. */
  syncInTx(tx: PrimaTransactionClient, userId: string): Promise<void>
  select(
    userId: string,
    code: string | null,
  ): Promise<{ selected: string | null }>
  markSeen(userId: string): Promise<void>
}
