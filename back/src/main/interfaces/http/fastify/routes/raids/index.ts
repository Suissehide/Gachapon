import type { FastifyPluginCallbackZod } from 'fastify-type-provider-zod'

import { battlePrepResponseSchema } from '../../schemas/campaign.schema'
import {
  raidAttackResponseSchema,
  raidContributionsResponseSchema,
  raidTeamParamSchema,
  raidViewResponseSchema,
} from '../../schemas/raid.schema'

export const raidsRouter: FastifyPluginCallbackZod = (fastify) => {
  const { raidDomain, teamProgressionDomain, backgroundTasks } =
    fastify.iocContainer

  // Fonctions sociales fermées aux invités (voir role.plugin.ts#forbidGuest).
  fastify.addHook('preHandler', fastify.forbidGuest)

  fastify.get(
    '/teams/:id/raid',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Get the current team raid',
        params: raidTeamParamSchema,
        response: { 200: raidViewResponseSchema },
      },
    },
    (request) => raidDomain.getRaid(request.params.id, request.user.userID),
  )

  fastify.get(
    '/teams/:id/raid/contributions',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'List member contributions to the team raid',
        params: raidTeamParamSchema,
        response: { 200: raidContributionsResponseSchema },
      },
    },
    async (request) => ({
      contributions: await raidDomain.getContributions(
        request.params.id,
        request.user.userID,
      ),
    }),
  )

  fastify.get(
    '/teams/:id/raid/prep',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Board and seated teams before a raid attack',
        params: raidTeamParamSchema,
        response: { 200: battlePrepResponseSchema },
      },
    },
    (request) => raidDomain.prepare(request.params.id, request.user.userID),
  )

  fastify.post(
    '/teams/:id/raid/attack',
    {
      onRequest: [fastify.verifySessionCookie],
      schema: {
        summary: 'Attack the team raid boss',
        params: raidTeamParamSchema,
        response: { 200: raidAttackResponseSchema },
      },
    },
    async (request) => {
      const result = await raidDomain.attack(
        request.params.id,
        request.user.userID,
      )

      // Crédite l'équipe DONT LE RAID A ÉTÉ ATTAQUÉ (l'URL, pas une notion
      // d'équipe « active ») des dégâts bruts infligés. `void` + `catch` :
      // un règlement de points en échec ne doit jamais transformer une
      // attaque réussie en erreur pour le joueur.
      // Suivie par `backgroundTasks` : la reponse part sans l'attendre, mais
      // la fermeture du serveur, elle, l'attend. Sans ce suivi un SIGTERM en
      // pleine attaque perdait les points, et `$disconnect` restait suspendu
      // 5 s sur la transaction Serializable abandonnee.
      backgroundTasks.track(
        teamProgressionDomain
          .award(
            request.user.userID,
            request.params.id,
            'RAID_DAMAGE',
            result.damage,
          )
          .catch((err) => fastify.log.error({ err }, 'team points failed')),
      )

      return result
    },
  )
}
