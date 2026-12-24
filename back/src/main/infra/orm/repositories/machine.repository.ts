import { STAGES_PER_CHAPTER } from '../../../domain/content/campaign.definitions'
import type { IocContainer } from '../../../types/application/ioc'
import type {
  MachineFacts,
  OwnedMachine,
} from '../../../types/domain/machines/machines.types'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import type { IMachineRepository } from '../../../types/infra/orm/repositories/machine.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

export class MachineRepository implements IMachineRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: Pick<IocContainer, 'postgresOrm'>) {
    this.#prisma = postgresOrm.prisma
  }

  findOwned(
    userId: string,
    tx: PrimaTransactionClient = this.#prisma,
  ): Promise<OwnedMachine[]> {
    return tx.userMachine.findMany({
      where: { userId },
      select: { code: true, seenAt: true },
    })
  }

  async loadFacts(
    userId: string,
    tx: PrimaTransactionClient = this.#prisma,
  ): Promise<MachineFacts> {
    const [user, cards, campaign] = await Promise.all([
      tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { prestigeRank: true },
      }),
      tx.userCard.count({ where: { userId } }),
      tx.userCampaignProgress.findUnique({
        where: { userId },
        select: { highestChapter: true, highestIndex: true },
      }),
    ])
    // `highestChapter` est le chapitre en cours : il ne compte que son dernier
    // étage battu.
    const chaptersCleared = campaign
      ? campaign.highestChapter -
        (campaign.highestIndex >= STAGES_PER_CHAPTER ? 0 : 1)
      : 0
    return { cards, chaptersCleared, prestigeRank: user.prestigeRank }
  }

  async grant(
    userId: string,
    codes: string[],
    {
      tx = this.#prisma,
      seen = false,
    }: { tx?: PrimaTransactionClient; seen?: boolean } = {},
  ): Promise<void> {
    await tx.userMachine.createMany({
      data: codes.map((code) => ({
        userId,
        code,
        seenAt: seen ? new Date() : null,
      })),
      skipDuplicates: true,
    })
  }

  async markSeen(userId: string): Promise<void> {
    await this.#prisma.userMachine.updateMany({
      where: { userId, seenAt: null },
      data: { seenAt: new Date() },
    })
  }

  async findSelected(userId: string): Promise<string | null> {
    const user = await this.#prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { machine: true },
    })
    return user.machine
  }

  async setSelected(userId: string, code: string | null): Promise<void> {
    await this.#prisma.user.update({
      where: { id: userId },
      data: { machine: code },
    })
  }
}
