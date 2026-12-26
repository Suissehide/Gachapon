import type { IocContainer } from '../../../types/application/ioc'
import type {
  IStatsRepository,
  PublicStats,
} from '../../../types/infra/orm/repositories/stats.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

export class StatsRepository implements IStatsRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: IocContainer) {
    this.#prisma = postgresOrm.prisma
  }

  async getPublicStats(): Promise<PublicStats> {
    const now = Date.now()
    const sevenDaysAgo = new Date(now - 7 * 24 * 60 * 60 * 1000)
    const startOfToday = new Date()
    startOfToday.setHours(0, 0, 0, 0)

    const [
      totalUsers,
      pullTotalsRaw,
      totalCards,
      activeUsersRaw,
      legendaryPulls,
      setsCount,
      legendaryCardsCount,
    ] = await Promise.all([
      this.#prisma.user.count(),
      // Un seul passage sur la table des tirages, la plus grosse du site, au
      // lieu d'un par chiffre.
      this.#prisma.$queryRaw<
        { total: bigint; today: bigint; dust: bigint | null }[]
      >`
        SELECT COUNT(*) AS total,
               COUNT(*) FILTER (WHERE "pulledAt" >= ${startOfToday}) AS today,
               SUM("dustEarned") AS dust
        FROM "GachaPull"
      `,
      this.#prisma.card.count(),
      this.#prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*) AS count FROM (
          SELECT DISTINCT "userId" FROM "GachaPull"
          WHERE "pulledAt" >= ${sevenDaysAgo}
        ) active
      `,
      this.#prisma.gachaPull.count({
        where: { card: { rarity: 'LEGENDARY' } },
      }),
      this.#prisma.cardSet.count(),
      this.#prisma.card.count({ where: { rarity: 'LEGENDARY' } }),
    ])

    const pullTotals = pullTotalsRaw[0]

    return {
      totalUsers,
      totalPulls: Number(pullTotals?.total ?? 0),
      totalCards,
      activeUsers: Number(activeUsersRaw[0]?.count ?? 0),
      legendaryPulls,
      pullsToday: Number(pullTotals?.today ?? 0),
      totalDust: Number(pullTotals?.dust ?? 0),
      setsCount,
      legendaryCardsCount,
    }
  }
}
