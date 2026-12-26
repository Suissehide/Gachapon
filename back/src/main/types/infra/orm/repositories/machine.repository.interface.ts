import type {
  MachineFacts,
  OwnedMachine,
} from '../../../domain/machines/machines.types'
import type { PrimaTransactionClient } from '../client'

export interface IMachineRepository {
  findOwned(
    userId: string,
    tx?: PrimaTransactionClient,
  ): Promise<OwnedMachine[]>
  loadFacts(userId: string, tx?: PrimaTransactionClient): Promise<MachineFacts>
  /** Sans effet sur les machines déjà possédées. */
  grant(
    userId: string,
    codes: string[],
    opts?: { tx?: PrimaTransactionClient; seen?: boolean },
  ): Promise<void>
  markSeen(userId: string): Promise<void>
  findSelected(userId: string): Promise<string | null>
  setSelected(userId: string, code: string | null): Promise<void>
}
