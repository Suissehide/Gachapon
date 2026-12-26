import { STAGES_PER_CHAPTER } from '../../../domain/content/campaign.definitions'
import { CARD_ROSTER } from '../../../domain/content/card-roster'
import type { TowerElement } from '../../../domain/tower/tower-slots'
import type { IocContainer } from '../../../types/application/ioc'
import type {
  CardBackFacts,
  OwnedCardBack,
} from '../../../types/domain/card-backs/card-backs.types'
import type { PrimaTransactionClient } from '../../../types/infra/orm/client'
import type { ICardBackRepository } from '../../../types/infra/orm/repositories/card-back.repository.interface'
import type { PostgresPrismaClient } from '../postgres-client'

export class CardBackRepository implements ICardBackRepository {
  readonly #prisma: PostgresPrismaClient

  constructor({ postgresOrm }: Pick<IocContainer, 'postgresOrm'>) {
    this.#prisma = postgresOrm.prisma
  }

  findOwned(
    userId: string,
    tx: PrimaTransactionClient = this.#prisma,
  ): Promise<OwnedCardBack[]> {
    return tx.userCardBack.findMany({
      where: { userId },
      select: { code: true, seenAt: true },
    })
  }

  async loadFacts(
    userId: string,
    tx: PrimaTransactionClient = this.#prisma,
  ): Promise<CardBackFacts> {
    const [
      user,
      towers,
      cards,
      ownedCards,
      orders,
      astral,
      raidWins,
      campaign,
      flawlessWeeks,
      pulls,
    ] = await Promise.all([
      tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { prestigeRank: true, bestStreak: true, streakDays: true },
      }),
      tx.userTowerProgress.findMany({
        where: { userId },
        select: { element: true, highestFloor: true },
      }),
      tx.card.findMany({
        where: { code: { not: null }, set: { isActive: true } },
        select: { id: true, code: true },
      }),
      tx.userCard.findMany({
        where: { userId },
        select: {
          cardId: true,
          finishes: true,
          card: { select: { rarity: true } },
        },
      }),
      tx.customerOrder.count({ where: { userId, status: 'DELIVERED' } }),
      tx.gachaPull.findFirst({
        where: { userId, source: 'ASTRAL' },
        select: { id: true },
      }),
      tx.teamRaid.count({
        where: { killedAt: { not: null }, attacks: { some: { userId } } },
      }),
      tx.userCampaignProgress.findUnique({
        where: { userId },
        select: { highestChapter: true, highestIndex: true },
      }),
      tx.weeklyChallengeClear.count({ where: { userId, flawless: true } }),
      tx.gachaPull.count({ where: { userId } }),
    ])

    const ownedIds = new Set(ownedCards.map((uc) => uc.cardId))
    const families: CardBackFacts['families'] = {}
    for (const card of cards) {
      const family = card.code ? CARD_ROSTER[card.code]?.family : undefined
      if (!family) {
        continue
      }
      families[family] ??= { owned: 0, total: 0 }
      families[family].total += 1
      if (ownedIds.has(card.id)) {
        families[family].owned += 1
      }
    }

    const legendaries = ownedCards.filter(
      (uc) => uc.card.rarity === 'LEGENDARY',
    )
    // `highestChapter` est le chapitre en cours : il ne compte que son dernier
    // étage battu.
    const chaptersCleared = campaign
      ? campaign.highestChapter -
        (campaign.highestIndex >= STAGES_PER_CHAPTER ? 0 : 1)
      : 0

    return {
      towerFloors: Object.fromEntries(
        towers.map((row) => [row.element as TowerElement, row.highestFloor]),
      ),
      legendaries: legendaries.length,
      holoLegendary: legendaries.some((uc) =>
        uc.finishes.includes('HOLOGRAPHIC'),
      ),
      raidWins,
      prestigeRank: user.prestigeRank,
      bestStreak: Math.max(user.bestStreak, user.streakDays),
      ordersDelivered: orders,
      astralPulled: astral !== null,
      families,
      cards: {
        owned: cards.filter((card) => ownedIds.has(card.id)).length,
        total: cards.length,
      },
      chaptersCleared,
      flawlessWeeks,
      pulls,
    }
  }

  async grant(
    userId: string,
    codes: string[],
    {
      tx = this.#prisma,
      seen = false,
    }: { tx?: PrimaTransactionClient; seen?: boolean } = {},
  ): Promise<void> {
    await tx.userCardBack.createMany({
      data: codes.map((code) => ({
        userId,
        code,
        seenAt: seen ? new Date() : null,
      })),
      skipDuplicates: true,
    })
  }

  async markSeen(userId: string): Promise<void> {
    await this.#prisma.userCardBack.updateMany({
      where: { userId, seenAt: null },
      data: { seenAt: new Date() },
    })
  }

  async findSelected(userId: string): Promise<string | null> {
    const user = await this.#prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { cardBack: true },
    })
    return user.cardBack
  }

  async setSelected(userId: string, code: string | null): Promise<void> {
    await this.#prisma.user.update({
      where: { id: userId },
      data: { cardBack: code },
    })
  }
}
