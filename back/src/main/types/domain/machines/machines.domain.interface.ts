import type { PrimaTransactionClient } from '../../infra/orm/client'
import type { MachinesState } from './machines.types'

export interface IMachinesDomain {
  /** Catalogue vu par le joueur ; attribue au passage les machines méritées. */
  getState(userId: string): Promise<MachinesState>
  /** Attribue les machines méritées, dans la transaction de l'appelant. */
  syncInTx(tx: PrimaTransactionClient, userId: string): Promise<void>
  select(
    userId: string,
    code: string | null,
  ): Promise<{ selected: string | null }>
  markSeen(userId: string): Promise<void>
}
