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
      prestigeDomain.prestige(request.user.userID, request.body.username),
  )
}
