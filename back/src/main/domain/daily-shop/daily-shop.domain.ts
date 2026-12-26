import Boom from '@hapi/boom'

import type { CardArchetype, CardElement } from '../../../generated/client'
import { errorMessage } from '../../infra/i18n/error-messages'
import type { IocContainer } from '../../types/application/ioc'
import type {
  BuyDailyShopItemResult,
  DailyShopItemResult,
  DailyShopResult,
  IDailyShopDomain,
} from '../../types/domain/daily-shop/daily-shop.domain.interface'
import type { ConfigServiceInterface } from '../../types/infra/config/config.service.interface'
import type { PostgresORMInterface } from '../../types/infra/orm/client'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import { NORMAL_POOL_WHERE } from '../gacha/card-pools'
import { pickWeightedRandom } from '../gacha/gacha.domain'
import { applyPercentDiscount } from '../shared/discount'
import { retryOnSerialization } from '../shared/retry-serialization'

const RARITY_PRICE_KEYS = {
  COMMON: 'dailyShopPriceCommon',
  UNCOMMON: 'dailyShopPriceUncommon',
  RARE: 'dailyShopPriceRare',
  EPIC: 'dailyShopPriceEpic',
  LEGENDARY: 'dailyShopPriceLegendary',
} as const

// The shop resets every hour: its key is the start of the current UTC hour.
function currentHourUTC(): Date {
  const now = new Date()
  now.setUTCMinutes(0, 0, 0)
  return now
}

function formatItem(
  item: {
    id: string
    dustPrice: number
    purchased: boolean
    card: {
      id: string
      name: string
      imageUrl: string | null
      rarity: string
      element: CardElement | null
      archetype: CardArchetype
      set: { id: string; name: string }
    }
  },
  ownedCardIds: Set<string>,
  shopDiscount: number,
): DailyShopItemResult {
  return {
    id: item.id,
    card: {
      id: item.card.id,
      name: item.card.name,
      imageUrl: item.card.imageUrl,
      rarity: item.card.rarity,
      element: item.card.element,
      archetype: item.card.archetype,
      set: { id: item.card.set.id, name: item.card.set.name },
    },
    // The stored price is the base price; SHOP_DISCOUNT is applied on read so a
    // skill bought mid-hour shows up immediately (and matches what buy() charges).
    dustPrice: applyPercentDiscount(item.dustPrice, shopDiscount),
    purchased: item.purchased,
    owned: ownedCardIds.has(item.card.id),
  }
}

export class DailyShopDomain implements IDailyShopDomain {
  readonly #postgresOrm: PostgresORMInterface
  readonly #configService: ConfigServiceInterface
  readonly #skillTreeRepository: ISkillTreeRepository

  constructor({
    postgresOrm,
    configService,
    skillTreeRepository,
  }: IocContainer) {
    this.#postgresOrm = postgresOrm
    this.#configService = configService
    this.#skillTreeRepository = skillTreeRepository
  }

  // Set of card IDs the user already owns (any variant). Computed on every
  // fetch so the "owned / new" flag stays fresh as the collection grows.
  async #getOwnedCardIds(userId: string): Promise<Set<string>> {
    const owned = await this.#postgresOrm.prisma.userCard.findMany({
      where: { userId },
      distinct: ['cardId'],
      select: { cardId: true },
    })
    return new Set(owned.map((c) => c.cardId))
  }

  async getOrGenerate(userId: string): Promise<DailyShopResult> {
    const date = currentHourUTC()
    const prisma = this.#postgresOrm.prisma

    const [ownedCardIds, effects, existing] = await Promise.all([
      this.#getOwnedCardIds(userId),
      this.#skillTreeRepository.getEffectsForUser(userId),
      prisma.dailyShop.findUnique({
        where: { userId_date: { userId, date } },
        include: {
          items: {
            include: { card: { include: { set: true } } },
            orderBy: { id: 'asc' },
          },
        },
      }),
    ])

    if (existing) {
      return {
        date: existing.date.toISOString(),
        items: existing.items.map((item) =>
          formatItem(item, ownedCardIds, effects.shopDiscount),
        ),
      }
    }

    const [prices, activeCards] = await Promise.all([
      this.#configService.getMany(
        'dailyShopPriceCommon',
        'dailyShopPriceUncommon',
        'dailyShopPriceRare',
        'dailyShopPriceEpic',
        'dailyShopPriceLegendary',
        'dailyShop.rareLuck',
      ),
      prisma.card.findMany({
        where: NORMAL_POOL_WHERE,
        include: { set: true },
      }),
    ])

    // Slots are calculated from the user's current effects; only applied to this hour's generation.
    // Investing in DAILY_SHOP_SLOT after the shop is generated adds the slot at the next hourly reset.
    const slots = 4 + (effects.dailyShopSlots ?? 0)

    if (activeCards.length < slots) {
      throw Boom.conflict(errorMessage('dailyShop.notEnoughActiveCards'))
    }

    const picked: typeof activeCards = []
    let pool = [...activeCards]
    for (let i = 0; i < slots; i++) {
      const card = pickWeightedRandom(
        pool,
        undefined,
        prices['dailyShop.rareLuck'] * (effects.dailyShopLuckMultiplier ?? 1),
      )
      picked.push(card)
      pool = pool.filter((c) => c.id !== card.id)
    }

    try {
      const shop = await prisma.dailyShop.create({
        data: {
          userId,
          date,
          items: {
            create: picked.map((card) => ({
              cardId: card.id,
              dustPrice:
                prices[
                  RARITY_PRICE_KEYS[
                    card.rarity as keyof typeof RARITY_PRICE_KEYS
                  ]
                ] ?? 50,
            })),
          },
        },
        include: {
          items: {
            include: { card: { include: { set: true } } },
          },
        },
      })

      return {
        date: shop.date.toISOString(),
        items: shop.items.map((item) =>
          formatItem(item, ownedCardIds, effects.shopDiscount),
        ),
      }
    } catch (err: unknown) {
      // Race condition: another request already created the shop for this (userId, date)
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'P2002'
      ) {
        const existing = await prisma.dailyShop.findUniqueOrThrow({
          where: { userId_date: { userId, date } },
          include: {
            items: {
              include: { card: { include: { set: true } } },
            },
          },
        })
        return {
          date: existing.date.toISOString(),
          items: existing.items.map((item) =>
            formatItem(item, ownedCardIds, effects.shopDiscount),
          ),
        }
      }
      throw err
    }
  }

  async buy(userId: string, itemId: string): Promise<BuyDailyShopItemResult> {
    const date = currentHourUTC()
    const prisma = this.#postgresOrm.prisma

    const item = await prisma.dailyShopItem.findUnique({
      where: { id: itemId },
      include: {
        dailyShop: true,
        card: { include: { set: true } },
      },
    })

    if (
      !item ||
      item.dailyShop.userId !== userId ||
      item.dailyShop.date.getTime() !== date.getTime()
    ) {
      throw Boom.notFound(errorMessage('shop.itemNotFound'))
    }
    if (item.purchased) {
      throw Boom.badRequest(errorMessage('dailyShop.itemAlreadyPurchased'))
    }

    const effects = await this.#skillTreeRepository.getEffectsForUser(userId)
    const finalPrice = applyPercentDiscount(
      item.dustPrice,
      effects.shopDiscount,
    )

    const result = await retryOnSerialization(() =>
      this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const user = await tx.user.findUniqueOrThrow({
            where: { id: userId },
          })
          if (user.dust < finalPrice) {
            throw Boom.paymentRequired(errorMessage('economy.notEnoughDust'))
          }

          // Conditionnel : `item.purchased` a été lu hors transaction, un
          // second achat envoyé en même temps l'a peut-être déjà pris.
          const taken = await tx.dailyShopItem.updateMany({
            where: { id: itemId, purchased: false },
            data: { purchased: true, purchasedAt: new Date() },
          })
          if (taken.count === 0) {
            throw Boom.badRequest(
              errorMessage('dailyShop.itemAlreadyPurchased'),
            )
          }

          const updated = await tx.user.update({
            where: { id: userId },
            data: { dust: { decrement: finalPrice } },
          })

          await tx.userCard.upsert({
            where: { userId_cardId: { userId, cardId: item.card.id } },
            create: { userId, cardId: item.card.id, quantity: 1 },
            update: {
              quantity: { increment: 1 },
            },
          })

          return { newDustBalance: updated.dust }
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      ),
    )

    return {
      card: {
        id: item.card.id,
        name: item.card.name,
        imageUrl: item.card.imageUrl,
        rarity: item.card.rarity,
        element: item.card.element,
        archetype: item.card.archetype,
        set: { id: item.card.set.id, name: item.card.set.name },
      },
      dustSpent: finalPrice,
      newDustBalance: result.newDustBalance,
    }
  }
}
