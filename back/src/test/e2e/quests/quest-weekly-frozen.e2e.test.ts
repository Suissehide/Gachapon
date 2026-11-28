import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { mondayOfUtcWeek } from '../../../main/domain/quests/quest-matching'
import { buildTestApp } from '../../helpers/build-test-app'
import { grantUnlockNode } from '../../helpers/feature-unlock'

/**
 * Le tirage hebdo d'un joueur est figé dès qu'il est matérialisé : débloquer
 * une fonctionnalité en cours de semaine ne fait pas apparaître de quête
 * supplémentaire (donc pas de jetons en plus), et la reverrouiller ne retire
 * pas sa quête du tirage.
 *
 * Pool hebdo contrôlé : les quêtes actives sont mises en pause le temps du
 * fichier et remplacées par 1 quête libre + 3 quêtes d'alchimie.
 */
describe('Tirage hebdo figé e2e', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let ioc: any
  let orm: any
  let pausedIds: string[] = []
  const userIds: string[] = []

  const suffix = Date.now()
  const periodKey = mondayOfUtcWeek(new Date())
  const freeKey = `test_frozen_free_${suffix}`
  const alchemyKeys = [1, 2, 3].map((i) => `test_frozen_alc${i}_${suffix}`)

  const weeklyKeys = async (userId: string) =>
    (await ioc.questsDomain.getStateForUser(userId)).weekly.map(
      (q: { key: string }) => q.key,
    )
  const weeklyClaimable = async (userId: string) =>
    (await ioc.questsDomain.claimableSourceIds(userId)).filter((id: string) =>
      id.endsWith(`:${periodKey}`),
    )
  const track = (userId: string, event: unknown) =>
    orm.executeWithTransactionClient(
      (tx: any) => ioc.questsDomain.trackInTx(tx, userId, event),
      { isolationLevel: 'Serializable' },
    )
  const register = async (name: string) => {
    const email = `${name}${suffix}@test.com`
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `${name}${suffix}`,
        email,
        password: 'Password123!',
      },
    })
    expect(reg.statusCode).toBe(201)
    const user = await orm.prisma.user.findUnique({ where: { email } })
    userIds.push(user.id)
    return user.id as string
  }
  const createQuest = async (key: string, event: string) => {
    const reward = await orm.prisma.reward.create({
      data: { tokens: 5, dust: 0, xp: 0, gold: 0 },
    })
    await orm.prisma.quest.create({
      data: {
        key,
        nameFr: key,
        nameEn: key,
        descriptionFr: key,
        descriptionEn: key,
        period: 'WEEKLY',
        criterion: { event, target: 1 },
        isActive: true,
        rewardId: reward.id,
      },
    })
  }

  beforeAll(async () => {
    app = await buildTestApp()
    ioc = (app as any).iocContainer
    orm = ioc.postgresOrm

    // Avant tout chargement du pool (cache vide au boot, TTL 60 s).
    const active = await orm.prisma.quest.findMany({
      where: { period: 'WEEKLY', isActive: true },
      select: { id: true },
    })
    pausedIds = active.map((q: { id: string }) => q.id)
    await orm.prisma.quest.updateMany({
      where: { id: { in: pausedIds } },
      data: { isActive: false },
    })
    await createQuest(freeKey, 'TOKENS_SPENT')
    for (const key of alchemyKeys) {
      await createQuest(key, 'ALCHEMY_TRANSMUTED')
    }
  })

  afterAll(async () => {
    const keys = [freeKey, ...alchemyKeys]
    await orm.prisma.userReward.deleteMany({
      where: { userId: { in: userIds }, source: 'QUEST' },
    })
    await orm.prisma.userQuest.deleteMany({
      where: { userId: { in: userIds } },
    })
    await orm.prisma.userSkill.deleteMany({
      where: { userId: { in: userIds } },
    })
    await orm.prisma.quest.deleteMany({ where: { key: { in: keys } } })
    await orm.prisma.quest.updateMany({
      where: { id: { in: pausedIds } },
      data: { isActive: true },
    })
    await app.close()
  })

  it('verrouillé → réclame → débloque : toujours le même tirage, une seule récompense', async () => {
    const userId = await register('frozenlock')
    expect(await weeklyKeys(userId)).toEqual([freeKey])

    await track(userId, { kind: 'TOKENS_SPENT', amount: 1 })
    expect(await weeklyClaimable(userId)).toContain(`${freeKey}:${periodKey}`)
    await orm.prisma.userReward.updateMany({
      where: { userId, source: 'QUEST', sourceId: `${freeKey}:${periodKey}` },
      data: { claimedAt: new Date() },
    })

    await grantUnlockNode(orm.prisma, userId, 'UNLOCK_ALCHEMY')
    expect(await weeklyKeys(userId)).toEqual([freeKey])
    await track(userId, { kind: 'ALCHEMY_TRANSMUTED', amount: 5 })

    const questRewards = await orm.prisma.userReward.findMany({
      where: {
        userId,
        source: 'QUEST',
        sourceId: {
          in: [freeKey, ...alchemyKeys].map((k) => `${k}:${periodKey}`),
        },
      },
    })
    expect(questRewards).toHaveLength(1)
  })

  it('débloqué → reverrouillé : la quête figée reste mais n’avance plus', async () => {
    const userId = await register('frozenrelock')
    await grantUnlockNode(orm.prisma, userId, 'UNLOCK_ALCHEMY')
    const before = await weeklyKeys(userId)
    expect(before).toHaveLength(3)
    expect(before.some((k: string) => alchemyKeys.includes(k))).toBe(true)

    await orm.prisma.userSkill.deleteMany({ where: { userId } })
    expect(await weeklyKeys(userId)).toEqual(before)

    await track(userId, { kind: 'ALCHEMY_TRANSMUTED', amount: 5 })
    const progressed = await orm.prisma.userQuest.count({
      where: { userId, periodKey, progress: { gt: 0 } },
    })
    expect(progressed).toBe(0)
  })
})
