import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { buildTestApp } from '../../helpers/build-test-app'
import { testCardCode } from '../../helpers/card-code'

describe('Achievement unlock on pull', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userId: string

  const suffix = Date.now()
  const email = `achpull${suffix}@test.com`
  const password = 'Password123!'
  const username = `achpulluser${suffix}`
  const achievementKey = `pulls_test_1_${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    const { postgresOrm } = (app as any).iocContainer

    // Seed a card set + card so pulls can succeed
    const set = await postgresOrm.prisma.cardSet.create({
      data: { nameFr: `AchPullSet${suffix}`, nameEn: `AchPullSet${suffix}`, isActive: true },
    })
    await postgresOrm.prisma.card.create({
      data: { code: testCardCode(), nameFr: `AchPullCard${suffix}`, nameEn: `AchPullCard${suffix}`, rarity: 'COMMON', dropWeight: 10, setId: set.id },
    })

    // Create an achievement with PULL_COUNT criterion, threshold=1, with a reward
    const reward = await postgresOrm.prisma.reward.create({
      data: { tokens: 5 },
    })
    await postgresOrm.prisma.achievement.create({
      data: {
        key: achievementKey,
        nameFr: 'First Pull',
        nameEn: 'First Pull',
        descriptionFr: 'Complete your first pull',
        descriptionEn: 'Complete your first pull',
        criterion: { type: 'PULL_COUNT', threshold: 1 },
        isActive: true,
        rewardId: reward.id,
      },
    })

    // Register user
    const registerRes = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password },
    })
    expect(registerRes.statusCode).toBe(201)

    // Verify email + grant tokens
    const userRecord = await postgresOrm.prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date(), tokens: 3, lastTokenAt: new Date() },
    })
    userId = userRecord.id

    // Login to get session cookie
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    })
    cookies = loginRes.headers['set-cookie'] as string
  })

  afterAll(async () => {
    await app.close()
  })

  it('POST /pulls — unlocks the PULL_COUNT achievement on first pull', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/pulls',
      headers: { cookie: cookies },
    })

    expect(res.statusCode).toBe(201)
    const body = res.json() as {
      card: { name: string; rarity: string }
      wasDuplicate: boolean
      dustEarned: number
      tokensRemaining: number
      unlockedAchievements?: Array<{ key: string; name: string }>
    }

    expect(body).toHaveProperty('unlockedAchievements')
    expect(Array.isArray(body.unlockedAchievements)).toBe(true)

    const unlocked = body.unlockedAchievements ?? []
    const found = unlocked.find((a) => a.key === achievementKey)
    expect(found).toBeDefined()
    expect(found?.key).toBe(achievementKey)
  })

  it('UserReward table has a row with source=ACHIEVEMENT after the pull', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const userReward = await postgresOrm.prisma.userReward.findFirst({
      where: { userId, source: 'ACHIEVEMENT' },
    })
    expect(userReward).not.toBeNull()
    expect(userReward?.source).toBe('ACHIEVEMENT')
  })
  it('GET /achievements — un succès débloqué reste plein même si l\'état est redescendu', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const levelAchievement = await postgresOrm.prisma.achievement.create({
      data: {
        key: `level_test_50_${suffix}`,
        nameFr: 'Niveau 50',
        nameEn: 'Level 50',
        descriptionFr: 'Atteins le niveau 50',
        descriptionEn: 'Reach level 50',
        criterion: { type: 'LEVEL_REACHED', threshold: 50 },
        isActive: true,
      },
    })
    // Débloqué pendant une partie précédente, joueur revenu au niveau 1 (prestige).
    await postgresOrm.prisma.userAchievement.create({
      data: { userId, achievementId: levelAchievement.id },
    })

    const res = await app.inject({ method: 'GET', url: '/achievements', headers: { cookie: cookies } })
    expect(res.statusCode).toBe(200)
    const entry = res.json().find((a: { key: string }) => a.key === levelAchievement.key)
    expect(entry).toMatchObject({ unlocked: true, progress: 50, threshold: 50 })
  })
  it('après un prestige, la récompense d\'un succès débloqué se regagne une fois', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const prisma = postgresOrm.prisma
    const achievement = await prisma.achievement.findUniqueOrThrow({ where: { key: achievementKey } })
    // État après un prestige : rang 1, compteurs des succès débloqués remis à zéro.
    await prisma.user.update({ where: { id: userId }, data: { prestigeRank: 1, tokens: 2, lastTokenAt: new Date() } })
    await prisma.userAchievementProgress.deleteMany({ where: { userId, achievementId: achievement.id } })

    const list = await app.inject({ method: 'GET', url: '/achievements', headers: { cookie: cookies } })
    const before = list.json().find((a: { key: string }) => a.key === achievementKey)
    expect(before).toMatchObject({ unlocked: true, rewardToReclaim: true, progress: 0, threshold: 1 })

    const pull = await app.inject({ method: 'POST', url: '/pulls', headers: { cookie: cookies } })
    expect(pull.statusCode).toBe(201)
    expect(pull.json().unlockedAchievements.map((a: { key: string }) => a.key)).toContain(achievementKey)
    expect(await prisma.userReward.count({ where: { userId, source: 'ACHIEVEMENT', sourceId: `p1:${achievement.id}` } })).toBe(1)

    // Un seul versement par prestige.
    const again = await app.inject({ method: 'POST', url: '/pulls', headers: { cookie: cookies } })
    expect(again.statusCode).toBe(201)
    expect(again.json().unlockedAchievements.map((a: { key: string }) => a.key)).not.toContain(achievementKey)
    expect(
      await prisma.userReward.count({ where: { userId, source: 'ACHIEVEMENT', sourceId: { endsWith: achievement.id } } }),
    ).toBe(2)

    const after = (await app.inject({ method: 'GET', url: '/achievements', headers: { cookie: cookies } }))
      .json()
      .find((a: { key: string }) => a.key === achievementKey)
    expect(after).toMatchObject({ unlocked: true, rewardToReclaim: false, progress: 1 })
  })
})
