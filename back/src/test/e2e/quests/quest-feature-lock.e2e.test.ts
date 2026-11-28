import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'
import { grantUnlockNode } from '../../helpers/feature-unlock'

/**
 * Quêtes liées à une fonctionnalité de l'arbre : masquées et non suivies tant
 * que la fonctionnalité est verrouillée, mais une récompense déjà gagnée et
 * non réclamée reste visible et réclamable après un reverrouillage.
 */
describe('Quêtes et déblocages e2e', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let ioc: any
  let orm: any
  let userId: string

  const suffix = Date.now()
  const questKey = `test_lock_order_${suffix}`
  const sourceId = `${questKey}:oneshot`

  const stateKeys = async () =>
    (await ioc.questsDomain.getStateForUser(userId)).oneshot.map(
      (q: { key: string }) => q.key,
    )
  const claimable = async () => ioc.questsDomain.claimableSourceIds(userId)
  const progress = async () => {
    const quest = await orm.prisma.quest.findUnique({
      where: { key: questKey },
    })
    const uq = await orm.prisma.userQuest.findFirst({
      where: { userId, questId: quest.id, periodKey: 'oneshot' },
    })
    return uq?.progress ?? 0
  }
  const deliverOrder = () =>
    orm.executeWithTransactionClient(
      (tx: any) =>
        ioc.achievementsDomain.track(tx, userId, { kind: 'ORDER_DELIVERED' }),
      { isolationLevel: 'Serializable' },
    )
  const relock = () => orm.prisma.userSkill.deleteMany({ where: { userId } })

  beforeAll(async () => {
    app = await buildTestApp()
    ioc = (app as any).iocContainer
    orm = ioc.postgresOrm

    // Créée AVANT tout chargement du pool (cache vide au boot, TTL 60 s).
    const reward = await orm.prisma.reward.create({
      data: { tokens: 1, dust: 0, xp: 0, gold: 0 },
    })
    await orm.prisma.quest.create({
      data: {
        key: questKey,
        nameFr: questKey,
        nameEn: questKey,
        descriptionFr: questKey,
        descriptionEn: questKey,
        period: 'ONESHOT',
        criterion: { event: 'ORDER_DELIVERED', target: 1 },
        isActive: true,
        rewardId: reward.id,
      },
    })

    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `lockq${suffix}`,
        email: `lockq${suffix}@test.com`,
        password: 'Password123!',
      },
    })
    expect(reg.statusCode).toBe(201)
    const user = await orm.prisma.user.update({
      where: { email: `lockq${suffix}@test.com` },
      data: { emailVerifiedAt: new Date() },
    })
    userId = user.id
  })

  afterAll(async () => {
    await orm.prisma.userReward.deleteMany({
      where: { userId, source: 'QUEST' },
    })
    await orm.prisma.userQuest.deleteMany({ where: { userId } })
    await orm.prisma.quest.deleteMany({ where: { key: questKey } })
    await app.close()
  })

  it('verrouillé : quête masquée, non suivie, hors des récompenses réclamables', async () => {
    expect(await stateKeys()).not.toContain(questKey)
    expect(await claimable()).not.toContain(sourceId)

    await deliverOrder()
    expect(await progress()).toBe(0)
    expect(await claimable()).not.toContain(sourceId)
  })

  it('débloqué : quête visible, suivie, récompense due', async () => {
    await grantUnlockNode(orm.prisma, userId, 'UNLOCK_ORDERS')
    expect(await stateKeys()).toContain(questKey)
    expect(await claimable()).toContain(sourceId)

    await deliverOrder()
    expect(await progress()).toBe(1)
    const reward = await orm.prisma.userReward.findFirst({
      where: { userId, source: 'QUEST', sourceId },
    })
    expect(reward?.claimedAt).toBeNull()
  })

  it('reverrouillé avec une récompense non réclamée : reste visible et réclamable', async () => {
    await relock()
    expect(await stateKeys()).toContain(questKey)
    expect(await claimable()).toContain(sourceId)
    const item = (await ioc.questsDomain.getStateForUser(userId)).oneshot.find(
      (q: { key: string }) => q.key === questKey,
    )
    expect(item.claim).not.toBeNull()
  })

  it('reverrouillé et réclamée : la quête redisparaît', async () => {
    await orm.prisma.userReward.updateMany({
      where: { userId, source: 'QUEST', sourceId },
      data: { claimedAt: new Date() },
    })
    expect(await stateKeys()).not.toContain(questKey)
    expect(await claimable()).not.toContain(sourceId)
  })
})
