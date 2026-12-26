import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  cardBacksStateSchema,
  selectCardBackSchema,
  selectedCardBackSchema,
} from '../../schemas/card-backs.schema'

// Fonctionnalité solo : PAS de forbidGuest.
export const cardBacksRouter: FastifyPluginCallbackZod = (fastify) => {
  const { cardBacksDomain } = fastify.iocContainer

  fastify.get(
    '/card-backs',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Card backs, owned and still to unlock',
        response: { 200: cardBacksStateSchema },
      },
    },
    async (request) => cardBacksDomain.getState(request.user.userID),
  )

  fastify.put(
    '/card-backs/selected',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Choose the card back shown on pulls (null: base back)',
        body: selectCardBackSchema,
        response: { 200: selectedCardBackSchema },
      },
    },
    async (request) =>
      cardBacksDomain.select(request.user.userID, request.body.code),
  )

  fastify.post(
    '/card-backs/seen',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Mark newly unlocked card backs as seen' },
    },
    async (request, reply) => {
      await cardBacksDomain.markSeen(request.user.userID)
      return reply.status(204).send()
    },
  )
}
