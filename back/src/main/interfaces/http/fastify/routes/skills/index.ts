import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  investBatchBodySchema,
  nodeIdParamSchema,
} from '../../schemas/skills.schema'

export const skillsRouter: FastifyPluginCallbackZod = (fastify) => {
  const {
    skillTreeDomain,
    skillInvestDomain,
    skillInvestBatchDomain,
    skillResetDomain,
    userRepository,
  } = fastify.iocContainer

  fastify.get(
    '/skills',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Get the skill tree and invested points' },
    },
    (request) => skillTreeDomain.getState(request.user.userID),
  )

  fastify.post(
    '/skills/:nodeId/invest',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Invest a skill point in a node',
        params: nodeIdParamSchema,
      },
    },
    (request) =>
      skillInvestDomain.invest(request.user.userID, request.params.nodeId),
  )

  fastify.post(
    '/skills/invest-batch',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Invest skill points in several nodes',
        body: investBatchBodySchema,
      },
    },
    (request) =>
      skillInvestBatchDomain.investBatch(
        request.user.userID,
        request.body.allocations,
      ),
  )

  fastify.post(
    '/skills/reset',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Reset the skill tree' },
    },
    (request) => skillResetDomain.reset(request.user.userID),
  )

  fastify.post(
    '/skills/reset-notice/ack',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Acknowledge the skill tree reset notice' },
    },
    async (request, reply) => {
      await userRepository.clearSkillTreeResetNotice(request.user.userID)
      return reply.code(204).send()
    },
  )
}
