import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import {
  machinesStateSchema,
  selectedMachineSchema,
  selectMachineSchema,
} from '../../schemas/machines.schema'

// Fonctionnalité solo : PAS de forbidGuest.
export const machinesRouter: FastifyPluginCallbackZod = (fastify) => {
  const { machinesDomain } = fastify.iocContainer

  fastify.get(
    '/machines',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Pull machines, owned and still to unlock',
        response: { 200: machinesStateSchema },
      },
    },
    async (request) => machinesDomain.getState(request.user.userID),
  )

  fastify.put(
    '/machines/selected',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Choose the machine shown on pulls (null: the base one)',
        body: selectMachineSchema,
        response: { 200: selectedMachineSchema },
      },
    },
    async (request) =>
      machinesDomain.select(request.user.userID, request.body.code),
  )

  fastify.post(
    '/machines/seen',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: { summary: 'Mark newly unlocked machines as seen' },
    },
    async (request, reply) => {
      await machinesDomain.markSeen(request.user.userID)
      return reply.status(204).send()
    },
  )
}
