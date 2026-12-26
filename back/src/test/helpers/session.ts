import type { FastifyInstance } from 'fastify'

let seq = 0

/**
 * Joueur vérifié et son cookie de session, créés sans passer par
 * `/auth/register` : la route est limitée à 5 comptes par quart d'heure.
 */
export async function createPlayer(
  app: FastifyInstance,
  data: Record<string, unknown> = {},
): Promise<{ id: string; username: string; cookie: string }> {
  const { postgresOrm, authDomain } = app.iocContainer
  seq++
  const username = `sec${seq}x${Date.now()}`
  const user = await postgresOrm.prisma.user.create({
    data: {
      username,
      email: `${username}@test.com`,
      emailVerifiedAt: new Date(),
      lastTokenAt: new Date(),
      ...data,
    },
  })
  const { accessToken } = await authDomain.generateTokenPair(user as never)
  return { id: user.id, username, cookie: `access_token=${accessToken}` }
}
