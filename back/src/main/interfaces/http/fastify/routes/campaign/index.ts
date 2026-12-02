import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  battlePrepResponseSchema,
  battleResponseSchema,
  campaignResponseSchema,
  stageIdParamSchema,
  sweepBodySchema,
  sweepResponseSchema,
} from '../../schemas/campaign.schema'
import {
  wandererBattleResponseSchema,
  wandererResponseSchema,
} from '../../schemas/wanderer.schema'
import {
  weeklyChallengeBattleResponseSchema,
  weeklyChallengeResponseSchema,
} from '../../schemas/weekly-challenge.schema'

export const campaignRouter: FastifyPluginCallbackZod = (fastify) => {
  const { campaignDomain, wanderingMonsterDomain } = fastify.iocContainer

  fastify.get(
    '/campaign',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Get campaign chapters and progress',
        response: { 200: campaignResponseSchema },
      },
    },
    (request) => campaignDomain.getCampaign(request.user.userID),
  )

  fastify.get(
    '/campaign/wanderer',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Get the active wandering monster, if any',
        response: { 200: wandererResponseSchema },
      },
    },
    async (request) => ({
      wanderer: await wanderingMonsterDomain.findActive(
        request.user.userID,
        new Date(),
      ),
    }),
  )

  fastify.get(
    '/campaign/wanderer/prep',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Board and seated teams before the wandering monster fight',
        response: { 200: battlePrepResponseSchema },
      },
    },
    (request) => campaignDomain.prepareWanderer(request.user.userID),
  )

  fastify.get(
    '/campaign/weekly-challenge',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: "This week's challenge, if a campaign stage is cleared",
        response: { 200: weeklyChallengeResponseSchema },
      },
    },
    async (request) => ({
      challenge: await campaignDomain.getWeeklyChallenge(request.user.userID),
    }),
  )

  fastify.get(
    '/campaign/weekly-challenge/prep',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Board and seated teams before the weekly challenge',
        response: { 200: battlePrepResponseSchema },
      },
    },
    (request) => campaignDomain.prepareWeeklyChallenge(request.user.userID),
  )

  fastify.post(
    '/campaign/weekly-challenge/battle',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Fight the weekly challenge',
        response: { 200: weeklyChallengeBattleResponseSchema },
      },
    },
    (request) => campaignDomain.fightWeeklyChallenge(request.user.userID),
  )

  fastify.get(
    '/campaign/stages/:stageId/prep',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Board and seated teams before a campaign stage',
        params: stageIdParamSchema,
        response: { 200: battlePrepResponseSchema },
      },
    },
    (request) =>
      campaignDomain.prepareStage(request.user.userID, request.params.stageId),
  )

  fastify.post(
    '/campaign/wanderer/battle',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Fight the active wandering monster',
        response: { 200: wandererBattleResponseSchema },
      },
    },
    (request) => campaignDomain.fightWanderer(request.user.userID),
  )

  fastify.post(
    '/campaign/stages/:stageId/battle',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Fight a campaign stage',
        params: stageIdParamSchema,
        response: { 200: battleResponseSchema },
      },
    },
    (request) =>
      campaignDomain.attackStage(request.user.userID, request.params.stageId),
  )

  fastify.post(
    '/campaign/stages/:stageId/sweep',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Sweep a cleared campaign stage',
        params: stageIdParamSchema,
        body: sweepBodySchema,
        response: { 200: sweepResponseSchema },
      },
    },
    (request) =>
      campaignDomain.sweepStage(
        request.user.userID,
        request.params.stageId,
        request.body.runs,
      ),
  )
}
