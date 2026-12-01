import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  prestigeBodySchema,
  prestigeStatusSchema,
} from '../../schemas/prestige.schema'

// Fonctionnalité solo : PAS de forbidGuest.
export const prestigeRouter: FastifyPluginCallbackZod = (fastify) => {
  const { prestigeDomain } = fastify.iocContainer

  fastify.get(
    '/prestige',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Prestige rank and eligibility',
        response: { 200: prestigeStatusSchema },
      },
    },
    async (request) => prestigeDomain.status(request.user.userID),
  )

  fastify.post(
    '/prestige',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Archive and reset progress for the next prestige rank',
        body: prestigeBodySchema,
        response: { 200: prestigeStatusSchema },
      },
    },
    async (request) =>
      prestigeDomain.prestige(
        request.user.userID,
        request.body.username,
        request.body.useFreeToken,
      ),
  )

  fastify.post(
    '/prestige/gift-notice/ack',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Dismiss the free prestige announcement' },
    },
    async (request, reply) => {
      await prestigeDomain.clearGiftNotice(request.user.userID)
      return reply.status(204).send()
    },
  )
}
