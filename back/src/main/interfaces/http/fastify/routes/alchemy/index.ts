import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  reserveBodySchema,
  transmuteBodySchema,
} from '../../schemas/alchemy.schema'

// Fonctionnalité solo : PAS de forbidGuest (spec 2026-10-03).
export const alchemyRouter: FastifyPluginCallbackZod = (fastify) => {
  const { alchemyDomain, storageClient } = fastify.iocContainer
  const resolveUrl = (key: string | null) =>
    key ? storageClient.publicUrl(key) : null

  fastify.get(
    '/alchemy',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Get the alchemy tiers and transmutable duplicates' },
    },
    async (request) => {
      const board = await alchemyDomain.board(request.user.userID)
      return {
        locked: board.locked,
        tiers: board.tiers.map((t) => ({
          ...t,
          candidates: t.candidates.map((c) => ({
            ...c,
            imageUrl: resolveUrl(c.imageUrl),
          })),
        })),
      }
    },
  )

  fastify.put(
    '/alchemy/reserve',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Keep or release the ascension reserve of a card',
        body: reserveBodySchema,
      },
    },
    async (request, reply) => {
      await alchemyDomain.setReserve(
        request.user.userID,
        request.body.userCardId,
        request.body.reserved,
      )
      return reply.code(204).send()
    },
  )

  fastify.post(
    '/alchemy/transmute',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Transmute duplicates into a card of the next rarity',
        body: transmuteBodySchema,
      },
    },
    async (request) => {
      const result = await alchemyDomain.transmute(
        request.user.userID,
        request.body.fromRarity,
        request.body.picks,
        request.body.count,
      )
      return {
        ...result,
        results: result.results.map((r) => ({
          ...r,
          card: { ...r.card, imageUrl: resolveUrl(r.card.imageUrl) },
        })),
      }
    },
  )
}
