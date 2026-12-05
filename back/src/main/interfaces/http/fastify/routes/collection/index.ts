import Boom from '@hapi/boom'
import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import { cardBaseStats } from '../../../../../domain/combat/grid/grid-card-power'
import { errorMessage } from '../../../../../infra/i18n/error-messages'
import type { CardRarity } from '../../../../../types/domain/gacha/gacha.types'
import {
  collectionCardIdParamSchema,
  collectionCardsQuerySchema,
  collectionFinishBodySchema,
  collectionFinishResponseSchema,
  collectionRecycleAllBodySchema,
  collectionRecycleAllResponseSchema,
  collectionRecycleBodySchema,
  collectionRecycleResponseSchema,
  collectionUserCardIdParamSchema,
  collectionUserIdParamSchema,
  userCollectionResponseSchema,
} from '../../schemas/collection.schema'

export const collectionRouter: FastifyPluginCallbackZod = (fastify) => {
  const {
    cardRepository,
    userCardRepository,
    userRepository,
    collectionDomain,
    storageClient,
  } = fastify.iocContainer

  const resolveUrl = (key: string | null) =>
    key ? storageClient.publicUrl(key) : null

  fastify.get(
    '/sets',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'List active card sets' },
    },
    async () => {
      const sets = await cardRepository.findActiveSets()
      return { sets }
    },
  )

  fastify.get(
    '/cards',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'List cards in the catalog',
        querystring: collectionCardsQuerySchema,
      },
    },
    async (request) => {
      const cards = await cardRepository.findAll({
        setId: request.query.setId,
        rarity: request.query.rarity as CardRarity | undefined,
      })
      return {
        cards: cards.map((c) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          imageUrl: resolveUrl(c.imageUrl),
          rarity: c.rarity,
          element: c.element,
          archetype: c.archetype,
          set: { id: c.set.id, name: c.set.name },
        })),
      }
    },
  )

  fastify.get(
    '/cards/:id',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Get a card by ID',
        params: collectionCardIdParamSchema,
      },
    },
    async (request) => {
      const card = await cardRepository.findById(request.params.id)
      if (!card) {
        throw Boom.notFound(errorMessage('collection.cardNotFound'))
      }
      return {
        ...card,
        ...cardBaseStats(card.code),
        imageUrl: resolveUrl(card.imageUrl),
      }
    },
  )

  fastify.get(
    '/users/:id/collection',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: "Get a user's card collection",
        params: collectionUserIdParamSchema,
        response: { 200: userCollectionResponseSchema },
      },
    },
    async (request) => {
      const user = await userRepository.findById(request.params.id)
      if (!user) {
        throw Boom.notFound(errorMessage('user.notFound'))
      }

      const userCards = await userCardRepository.findByUser(request.params.id)
      return {
        cards: userCards.map((uc) => ({
          id: uc.id,
          card: {
            id: uc.card.id,
            code: uc.card.code,
            name: uc.card.name,
            imageUrl: resolveUrl(uc.card.imageUrl),
            rarity: uc.card.rarity,
            element: uc.card.element,
            set: { id: uc.card.set.id, name: uc.card.set.name },
            ...cardBaseStats(uc.card.code),
            archetype: uc.card.archetype,
          },
          finishes: uc.finishes,
          displayedFinish: uc.displayedFinish,
          quantity: uc.quantity,
          level: uc.level,
          palier: uc.palier,
          alchemyReserve: uc.alchemyReserve,
          obtainedAt: uc.obtainedAt.toISOString(),
        })),
      }
    },
  )

  fastify.post(
    '/collection/recycle',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Recycle copies of a card into dust',
        body: collectionRecycleBodySchema,
        response: { 200: collectionRecycleResponseSchema },
      },
    },
    (request) => {
      return collectionDomain.recycleCard(request.user.userID, request.body)
    },
  )

  fastify.post(
    '/collection/recycle-all',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Recycle all duplicates up to a rarity',
        body: collectionRecycleAllBodySchema,
        response: { 200: collectionRecycleAllResponseSchema },
      },
    },
    (request) => {
      return collectionDomain.recycleAllBelow(
        request.user.userID,
        request.body.maxRarity,
      )
    },
  )

  fastify.patch(
    '/collection/:userCardId/finish',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Choose the displayed finish of an owned card',
        params: collectionUserCardIdParamSchema,
        body: collectionFinishBodySchema,
        response: { 200: collectionFinishResponseSchema },
      },
    },
    (request) => {
      return collectionDomain.setDisplayedFinish(
        request.user.userID,
        request.params.userCardId,
        request.body.finish,
      )
    },
  )
}
