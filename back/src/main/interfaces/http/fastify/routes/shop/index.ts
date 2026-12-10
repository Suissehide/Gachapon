import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import { applyShopDiscount } from '../../../../../domain/shared/discount'
import {
  effectiveEnergyDailyCap,
  itemDailyCap,
} from '../../../../../domain/shop/energy-cap'
import {
  buyShopItemResponseSchema,
  getShopResponseSchema,
  shopItemIdParamSchema,
} from '../../schemas/shop.schema'

type ActiveBoost = {
  weightMultiplier: number | null
  weightRarity: string | null
  guaranteedRarity: string | null
  pullsRemaining: number
  satisfied: boolean
}

/** Le boost en cours qui correspond à cet article de boutique, s'il y en a un. */
function activeBoostOf(
  item: { type: string; value: unknown },
  activeBoosts: readonly ActiveBoost[],
): { pullsRemaining: number } | null {
  if (item.type !== 'BOOST') {
    return null
  }
  const boostValue = item.value as {
    multiplier?: number
    rarity?: string
    guaranteedRarity?: string
  }
  const matchingBoost =
    boostValue.multiplier != null
      ? activeBoosts.find(
          (b) =>
            b.weightMultiplier != null && b.weightRarity === boostValue.rarity,
        )
      : activeBoosts.find(
          (b) =>
            // Une garantie déjà tenue n'a plus rien à promettre.
            b.guaranteedRarity != null &&
            b.guaranteedRarity === boostValue.guaranteedRarity &&
            !b.satisfied,
        )
  return matchingBoost ? { pullsRemaining: matchingBoost.pullsRemaining } : null
}

export const shopRouter: FastifyPluginCallbackZod = (fastify) => {
  const { shopItemRepository, shopDomain, userBoostRepository } =
    fastify.iocContainer

  fastify.get(
    '/shop',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'List shop items with prices and active boosts',
        response: { 200: getShopResponseSchema },
      },
    },
    async (request) => {
      const userId = request.user.userID
      const startOfDayUtc = new Date()
      startOfDayUtc.setUTCHours(0, 0, 0, 0)
      const [items, activeBoosts, cfg, energyUsed, effects, boughtToday] =
        await Promise.all([
          shopItemRepository.findActive(),
          userBoostRepository.findActiveByUser(userId),
          fastify.iocContainer.configService.getMany('shop.energyDailyCap'),
          fastify.iocContainer.postgresOrm.prisma.purchase.count({
            where: {
              userId,
              purchasedAt: { gte: startOfDayUtc },
              shopItem: { type: 'ENERGY_PACK' },
            },
          }),
          fastify.iocContainer.skillTreeRepository.getEffectsForUser(userId),
          fastify.iocContainer.postgresOrm.prisma.purchase.groupBy({
            by: ['shopItemId'],
            where: { userId, purchasedAt: { gte: startOfDayUtc } },
            _count: { _all: true },
          }),
        ])
      const usedToday = new Map(
        boughtToday.map((row) => [row.shopItemId, row._count._all]),
      )
      return {
        energyDaily: {
          cap: effectiveEnergyDailyCap(
            cfg['shop.energyDailyCap'],
            effects.energyPackCapBonus,
          ),
          used: energyUsed,
        },
        items: items.map((item) => {
          const dailyCap = itemDailyCap(item.value)
          return {
            id: item.id,
            name: item.name,
            description: item.description,
            type: item.type,
            cost: applyShopDiscount(
              item.cost,
              item.currency === 'GOLD'
                ? effects.goldShopDiscount
                : effects.shopDiscount,
            ),
            currency: item.currency,
            value: item.value,
            activeBoost: activeBoostOf(item, activeBoosts),
            dailyLimit:
              dailyCap === null
                ? null
                : { cap: dailyCap, used: usedToday.get(item.id) ?? 0 },
          }
        }),
      }
    },
  )

  fastify.get(
    '/shop/machines',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'List machines owned by the user' },
    },
    async (request) => {
      const purchases =
        await fastify.iocContainer.postgresOrm.prisma.purchase.findMany({
          where: {
            userId: request.user.userID,
            shopItem: { type: 'MACHINE' },
          },
          include: { shopItem: true },
        })
      return {
        machineIds: purchases.map(
          (p) => (p.shopItem.value as { machineId: string }).machineId,
        ),
      }
    },
  )

  fastify.post(
    '/shop/:id/buy',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Buy a shop item',
        params: shopItemIdParamSchema,
        response: { 200: buyShopItemResponseSchema },
      },
    },
    async (request) => {
      const result = await shopDomain.buy(
        request.user.userID,
        request.params.id,
      )
      void fastify.iocContainer.activityDomain.record('SHOP_PURCHASE', {
        userId: request.user.userID,
        payload: { shopItemId: request.params.id },
      })
      return result
    },
  )
}
