import type { RewardSource, UserReward } from '../../../../generated/client'
import { achievementIdOfRewardSourceId } from '../../../domain/achievements/prestige-rewards'
import { parseDailySourceId } from '../../../domain/streak/streak-source-id'
import type { IocContainer } from '../../../types/application/ioc'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import type {
  PendingUserReward,
  UserRewardRepositoryInterface,
  UserRewardWithReward,
} from '../../../types/infra/orm/repositories/user-reward.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

export class UserRewardRepository implements UserRewardRepositoryInterface {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: IocContainer) {
    this.#prisma = postgresOrm.prisma
  }

  create(data: {
    userId: string
    rewardId: string
    source: RewardSource
    sourceId: string
  }): Promise<UserReward> {
    return this.#prisma.userReward.create({ data })
  }

  upsertInTx(
    tx: PrimaTransactionClient,
    data: {
      userId: string
      rewardId: string
      source: RewardSource
      sourceId: string
    },
  ): Promise<UserReward> {
    return tx.userReward.upsert({
      where: {
        userId_source_sourceId: {
          userId: data.userId,
          source: data.source,
          sourceId: data.sourceId,
        },
      },
      create: data,
      update: {}, // Already exists — no-op (idempotent on retry)
    })
  }

  async findPendingByUser(userId: string): Promise<PendingUserReward[]> {
    const rows = await this.#prisma.userReward.findMany({
      // QUEST rewards are claimed from the /quests page only, not the topbar
      // rewards popup — exclude them from the pending list.
      where: { userId, claimedAt: null, source: { not: 'QUEST' } },
      include: { reward: true },
      orderBy: { createdAt: 'asc' },
    })
    const milestoneUuids = rows
      .filter(
        (r): r is typeof r & { sourceId: string } =>
          r.source === 'STREAK' &&
          r.sourceId != null &&
          parseDailySourceId(r.sourceId) === null,
      )
      .map((r) => r.sourceId)
    const milestones = milestoneUuids.length
      ? await this.#prisma.streakMilestone.findMany({
          where: { id: { in: milestoneUuids } },
        })
      : []
    const milestoneMap = new Map(
      milestones.map((m) => [m.id, { day: m.day, isMilestone: m.isMilestone }]),
    )

    // Achievement rewards carry the achievement id in sourceId — resolve their
    // names so the rewards popup can show the real title instead of "Succès".
    const achievementIds = rows
      .filter(
        (r): r is typeof r & { sourceId: string } =>
          r.source === 'ACHIEVEMENT' && r.sourceId != null,
      )
      .map((r) => achievementIdOfRewardSourceId(r.sourceId))
    const achievements = achievementIds.length
      ? await this.#prisma.achievement.findMany({
          where: { id: { in: achievementIds } },
          select: { id: true, name: true },
        })
      : []
    const achievementNameMap = new Map(achievements.map((a) => [a.id, a.name]))

    return rows.map((r) => {
      const sourceTitle =
        r.source === 'ACHIEVEMENT' && r.sourceId
          ? (achievementNameMap.get(
              achievementIdOfRewardSourceId(r.sourceId),
            ) ?? null)
          : null
      const label = r.reward.label ?? null
      if (r.source !== 'STREAK' || !r.sourceId) {
        return { ...r, streakMilestone: null, sourceTitle, label }
      }
      const dailyDay = parseDailySourceId(r.sourceId)
      if (dailyDay !== null) {
        return {
          ...r,
          streakMilestone: { day: dailyDay, isMilestone: false },
          sourceTitle,
          label,
        }
      }
      return {
        ...r,
        streakMilestone: milestoneMap.get(r.sourceId) ?? null,
        sourceTitle,
        label,
      }
    })
  }

  async findByIdAndUser(
    id: string,
    userId: string,
  ): Promise<UserRewardWithReward | null> {
    // No claimedAt filter — caller checks claimedAt to distinguish 404 vs 409
    const row = await this.#prisma.userReward.findFirst({
      where: { id, userId },
      include: { reward: true },
    })
    return row ?? null
  }

  countPendingByUser(userId: string): Promise<number> {
    // QUEST rewards are excluded from the topbar badge count (claimed on /quests).
    return this.#prisma.userReward.count({
      where: { userId, claimedAt: null, source: { not: 'QUEST' } },
    })
  }

  async markClaimedInTx(tx: PrimaTransactionClient, id: string): Promise<void> {
    await tx.userReward.update({
      where: { id },
      data: { claimedAt: new Date() },
    })
  }

  async deleteLegacyDefaultStreakRewardInTx(
    tx: PrimaTransactionClient,
    userId: string,
    legacySourceId: string,
  ): Promise<void> {
    await tx.userReward.deleteMany({
      where: {
        userId,
        source: 'STREAK',
        sourceId: legacySourceId,
        claimedAt: null,
      },
    })
  }

  async markAllClaimedInTx(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<void> {
    // "Claim all" (topbar) never touches QUEST rewards — they are claimed
    // individually from the /quests page.
    await tx.userReward.updateMany({
      where: { userId, claimedAt: null, source: { not: 'QUEST' } },
      data: { claimedAt: new Date() },
    })
  }

  async findHistoryByUser(
    userId: string,
    page: number,
    limit: number,
  ): Promise<{ data: UserRewardWithReward[]; total: number }> {
    const skip = (page - 1) * limit
    const [data, total] = await Promise.all([
      this.#prisma.userReward.findMany({
        where: { userId, claimedAt: { not: null } },
        include: { reward: true },
        orderBy: { claimedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.#prisma.userReward.count({
        where: { userId, claimedAt: { not: null } },
      }),
    ])
    return { data, total }
  }

  findManyByUserSourceAndSourceIds(
    userId: string,
    source: RewardSource,
    sourceIds: string[],
    tx?: PrimaTransactionClient,
  ): Promise<Pick<UserReward, 'id' | 'sourceId' | 'claimedAt'>[]> {
    if (sourceIds.length === 0) {
      return Promise.resolve([])
    }
    return (tx ?? this.#prisma).userReward.findMany({
      where: { userId, source, sourceId: { in: sourceIds } },
      select: { id: true, sourceId: true, claimedAt: true },
    })
  }
}
