import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { mondayOfUtcWeek } from '../../../main/domain/quests/quest-matching'
import { EN_MESSAGES } from '../../../main/infra/i18n/error-messages'
import { PRESTIGE } from '../../helpers/equipment-fixture-slots'
import { buildTestApp } from '../../helpers/build-test-app'
import { createGuest, randomTestIpv6 } from '../../helpers/guest'
import { xpThresholds } from '../../helpers/xp-thresholds'

const START_FIELDS = [
  'level',
  'xp',
  'gold',
  'dust',
  'pityCurrent',
  'tokens',
  'featuredCardIds',
  'lastTokenAt',
  'lastCombatPointAt',
] as const

const WIPED_TABLES = [
  'userCard',
  'userEquipment',
  'userSkill',
  'userCampaignProgress',
  'userTowerProgress',
  'userCombatTeam',
  'userWishlistCard',
  'customerOrder',
  'dailyShop',
  'userBoost',
  'userCapsule',
  'wanderingMonster',
  'returnChest',
] as const

describe('Prestige', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let fixture: { cardId: string; nodeId: string; equipmentId: string; achievementId: string }
  const suffix = Date.now()
  let seq = 0

  async function registerUser() {
    seq++
    const name = `pre${seq}x${suffix}`
    const email = `${name}@test.com`
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: { username: name, email, password: 'Password123!' },
    })
    const user = await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } })
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: { email, password: 'Password123!' },
    })
    return {
      id: user.id as string,
      username: name,
      cookie: login.headers['set-cookie'] as unknown as string,
    }
  }

  /** Joueur éligible, avec un peu de progression dans les tables effacées. */
  async function makeEligible(userId: string) {
    const { cardId, nodeId, equipmentId } = fixture
    await prisma.user.update({
      where: { id: userId },
      data: {
        level: 100,
        xp: 12345,
        gold: 5000,
        dust: 700,
        pityCurrent: 42,
        combatPoints: 3,
        tokens: 2,
        lastTokenAt: new Date(),
        lastCombatPointAt: new Date(),
        featuredCardIds: [cardId],
        skillPoints: 4,
        streakDays: 9,
      },
    })
    // La connexion du jour verse une récompense de série : réclamée ici.
    await prisma.userReward.updateMany({ where: { userId, claimedAt: null }, data: { claimedAt: new Date() } })
    await prisma.userCampaignProgress.create({
      data: { userId, highestChapter: 20, highestIndex: 10 },
    })
    const userCard = await prisma.userCard.create({ data: { userId, cardId } })
    await prisma.userEquipment.create({
      data: { userId, equipmentId, equippedOnId: userCard.id },
    })
    await prisma.userSkill.create({ data: { userId, nodeId, level: 1 } })
    await prisma.userTowerProgress.create({ data: { userId, element: 'FIRE', highestFloor: 5 } })
    await prisma.userCombatTeam.create({
      data: { userId, key: 'campaign', userCardIds: [userCard.id] },
    })
  }

  const getStatus = (cookie: string) =>
    app.inject({ method: 'GET', url: '/prestige', headers: { cookie } })

  const post = (cookie: string, username: string) =>
    app.inject({ method: 'POST', url: '/prestige', headers: { cookie }, payload: { username } })

  /** Les requêtes de test n'envoient ni `?lang` ni `Accept-Language` : messages en anglais. */
  function expectBlocked(res: { statusCode: number; json: () => any }, key: keyof typeof EN_MESSAGES) {
    expect(res.statusCode).toBe(409)
    expect(res.json().message).toBe(EN_MESSAGES[key])
  }

  async function expectUntouched(userId: string, level = 100) {
    const user = await prisma.user.findUnique({ where: { id: userId } })
    expect(user.prestigeRank).toBe(0)
    expect(user.level).toBe(level)
    expect(await prisma.userCard.count({ where: { userId } })).toBe(1)
    expect(await prisma.prestigeArchive.count({ where: { userId } })).toBe(0)
  }

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma
    const set = await prisma.cardSet.create({
      data: { nameFr: `PrestigeSet${suffix}`, nameEn: `PrestigeSet${suffix}`, isActive: true },
    })
    const card = await prisma.card.create({
      data: {
        nameFr: `PrestigeCard${suffix}`,
        nameEn: `PrestigeCard${suffix}`,
        rarity: 'COMMON',
        dropWeight: 1,
        setId: set.id,
      },
    })
    const branch = await prisma.skillBranch.create({
      data: {
        nameFr: `PrestigeBranch${suffix}`,
        nameEn: `PrestigeBranch${suffix}`,
        descriptionFr: 'test',
        descriptionEn: 'test',
        icon: 'x',
        color: 'x',
        order: 999,
      },
    })
    const node = await prisma.skillNode.create({
      data: {
        branchId: branch.id,
        nameFr: `PrestigeNode${suffix}`,
        nameEn: `PrestigeNode${suffix}`,
        descriptionFr: 'test',
        descriptionEn: 'test',
        icon: 'x',
        maxLevel: 1,
        effectType: 'LUCK',
        posX: 0,
        posY: 0,
      },
    })
    const equipment = await prisma.equipment.create({
      data: {
        nameFr: `PrestigeEq${suffix}`,
        nameEn: `PrestigeEq${suffix}`,
        ...PRESTIGE,
        rarity: 'COMMON',
        bonuses: { atkFlat: 5 },
      },
    })
    const achievement = await prisma.achievement.create({
      data: {
        key: `prestige-${suffix}`,
        nameFr: 'x',
        nameEn: 'x',
        descriptionFr: 'x',
        descriptionEn: 'x',
        criterion: { type: 'PULL_COUNT', threshold: 999999 },
        isActive: false,
      },
    })
    fixture = { cardId: card.id, nodeId: node.id, equipmentId: equipment.id, achievementId: achievement.id }
  })

  afterAll(async () => {
    await app.close()
  })

  it('GET /prestige : éligible, rang 0', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    const status = await getStatus(u.cookie)
    expect(status.statusCode).toBe(200)
    expect(status.json()).toEqual({
      rank: 0,
      points: 0,
      pointsPerRank: 15,
      blocker: null,
      freeTokens: 0,
      tokenBlocker: null,
    })
  })

  it('POST /prestige : remise à zéro complète', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.userAchievement.create({ data: { userId: u.id, achievementId: fixture.achievementId } })
    const lockedAchievement = await prisma.achievement.create({
      data: {
        key: `prestige_locked_${suffix}`,
        nameFr: 'Verrouillé',
        nameEn: 'Locked',
        descriptionFr: 'Verrouillé',
        descriptionEn: 'Locked',
        criterion: { type: 'PULL_COUNT', threshold: 1000 },
        isActive: true,
      },
    })
    await prisma.userAchievementProgress.createMany({
      data: [
        { userId: u.id, achievementId: fixture.achievementId, progress: 5 },
        { userId: u.id, achievementId: lockedAchievement.id, progress: 400 },
      ],
    })
    const team = await prisma.team.create({
      data: { name: `pteam${suffix}`, slug: `pteam${suffix}`, ownerId: u.id },
    })
    await prisma.teamMember.create({ data: { teamId: team.id, userId: u.id } })

    const res = await post(u.cookie, `  ${u.username} `)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ rank: 1, points: 15, pointsPerRank: 15, blocker: 'LEVEL' })

    const fresh = await registerUser()
    const freshUser = await prisma.user.findUnique({ where: { id: fresh.id } })
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    for (const field of START_FIELDS) {
      expect({ field, value: user[field] }).toEqual({ field, value: freshUser[field] })
    }
    expect(user.tokens).toBe(10)
    // Énergie pleine, au plafond de base : l'arbre vient d'être vidé.
    expect(user.combatPoints).toBe(await (app as any).iocContainer.configService.get('combat.pointsMax'))
    expect(user.skillPoints).toBe(15)
    expect(user.prestigeRank).toBe(1)
    expect(user.streakDays).toBe(9)

    for (const table of WIPED_TABLES) {
      expect({ table, count: await prisma[table].count({ where: { userId: u.id } }) }).toEqual({
        table,
        count: 0,
      })
    }

    const archives = await prisma.prestigeArchive.findMany({ where: { userId: u.id } })
    expect(archives).toHaveLength(1)
    expect(archives[0].rank).toBe(1)
    const snapshot = archives[0].snapshot
    expect(snapshot.userCards).toHaveLength(1)
    expect(snapshot.userEquipment).toHaveLength(1)
    expect(snapshot.user.level).toBe(100)
    expect(snapshot.user.passwordHash).toBeUndefined()
    expect(snapshot.user.emailVerificationToken).toBeUndefined()
    expect(snapshot.user.passwordResetToken).toBeUndefined()

    expect(await prisma.teamMember.count({ where: { userId: u.id } })).toBe(1)
    expect(await prisma.userAchievement.count({ where: { userId: u.id } })).toBe(1)
    // Le compteur du succès débloqué repart de zéro, l'autre garde son avancée.
    const progress = await prisma.userAchievementProgress.findMany({ where: { userId: u.id } })
    expect(progress.map((p: { achievementId: string; progress: number }) => [p.achievementId, p.progress])).toEqual([
      [lockedAchievement.id, 400],
    ])
  })

  const postWithToken = (cookie: string, username: string) =>
    app.inject({
      method: 'POST',
      url: '/prestige',
      headers: { cookie },
      payload: { username, useFreeToken: true },
    })

  it('prestige offert : lève niveau et campagne, consomme le jeton', async () => {
    const u = await registerUser()
    await prisma.userReward.updateMany({ where: { userId: u.id, claimedAt: null }, data: { claimedAt: new Date() } })
    await prisma.user.update({ where: { id: u.id }, data: { freePrestigeTokens: 1 } })
    expect((await getStatus(u.cookie)).json()).toMatchObject({
      blocker: 'LEVEL',
      tokenBlocker: null,
      freeTokens: 1,
    })
    const res = await postWithToken(u.cookie, u.username)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ rank: 1, points: 15, freeTokens: 0 })
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    expect(user.prestigeRank).toBe(1)
    expect(user.skillPoints).toBe(15)
  })

  it('prestige offert sans jeton → 409 prestige.noFreeToken', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    expectBlocked(await postWithToken(u.cookie, u.username), 'prestige.noFreeToken')
    await expectUntouched(u.id)
  })

  it('prestige offert alors que déjà éligible → le jeton est consommé', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.user.update({ where: { id: u.id }, data: { freePrestigeTokens: 1 } })
    expect((await postWithToken(u.cookie, u.username)).statusCode).toBe(200)
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    expect(user.prestigeRank).toBe(1)
    expect(user.freePrestigeTokens).toBe(0)
  })

  it('prestige classique avec un jeton offert → le jeton est consommé, pas de second prestige', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.user.update({ where: { id: u.id }, data: { freePrestigeTokens: 1 } })
    expect((await post(u.cookie, u.username)).statusCode).toBe(200)
    expect((await prisma.user.findUnique({ where: { id: u.id } })).freePrestigeTokens).toBe(0)
    expectBlocked(await postWithToken(u.cookie, u.username), 'prestige.noFreeToken')
  })

  it('prestige offert : une récompense en attente bloque toujours', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.user.update({ where: { id: u.id }, data: { level: 5, freePrestigeTokens: 1 } })
    const reward = await prisma.reward.create({ data: { tokens: 1 } })
    await prisma.userReward.create({
      data: { userId: u.id, rewardId: reward.id, source: 'ADMIN', sourceId: `pt${suffix}` },
    })
    expectBlocked(await postWithToken(u.cookie, u.username), 'prestige.blocked.pendingRewards')
    await expectUntouched(u.id, 5)
    expect((await prisma.user.findUnique({ where: { id: u.id } })).freePrestigeTokens).toBe(1)
  })

  it('POST /prestige/gift-notice/ack efface le message', async () => {
    const u = await registerUser()
    await prisma.user.update({ where: { id: u.id }, data: { prestigeGiftNoticePending: true } })
    const res = await app.inject({
      method: 'POST',
      url: '/prestige/gift-notice/ack',
      headers: { cookie: u.cookie },
    })
    expect(res.statusCode).toBe(204)
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    expect(user.prestigeGiftNoticePending).toBe(false)
  })

  it('correction du rang : exposée par /auth/me, effacée par le même acquittement', async () => {
    const u = await registerUser()
    await prisma.user.update({ where: { id: u.id }, data: { prestigeCorrectionNoticePending: true } })
    const me = (await app.inject({ method: 'GET', url: '/auth/me', headers: { cookie: u.cookie } })).json()
    expect(me.prestigeCorrectionNoticePending).toBe(true)
    const res = await app.inject({ method: 'POST', url: '/prestige/gift-notice/ack', headers: { cookie: u.cookie } })
    expect(res.statusCode).toBe(204)
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    expect(user.prestigeCorrectionNoticePending).toBe(false)
  })

  it('mauvais pseudo → 400, rien ne change', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    const res = await post(u.cookie, u.username.toUpperCase())
    expect(res.statusCode).toBe(400)
    await expectUntouched(u.id)
  })

  it('niveau 99 → 409 prestige.blocked.level', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.user.update({ where: { id: u.id }, data: { level: 99 } })
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.level')
    expect((await getStatus(u.cookie)).json().blocker).toBe('LEVEL')
    await expectUntouched(u.id, 99)
  })

  it('20-9 → 409 prestige.blocked.campaign', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await prisma.userCampaignProgress.update({ where: { userId: u.id }, data: { highestIndex: 9 } })
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.campaign')
    expect((await getStatus(u.cookie)).json().blocker).toBe('CAMPAIGN')
    await expectUntouched(u.id)
  })

  it('UserReward non réclamée → 409 prestige.blocked.pendingRewards, rien ne change', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    const reward = await prisma.reward.create({ data: { tokens: 1 } })
    await prisma.userReward.create({
      data: { userId: u.id, rewardId: reward.id, source: 'ADMIN', sourceId: `p${suffix}` },
    })
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.pendingRewards')
    expect((await getStatus(u.cookie)).json().blocker).toBe('PENDING_REWARDS')
    await expectUntouched(u.id)
  })

  async function addQuestReward(userId: string, sourceId: string) {
    const reward = await prisma.reward.create({ data: { tokens: 1 } })
    await prisma.userReward.create({ data: { userId, rewardId: reward.id, source: 'QUEST', sourceId } })
  }

  it('récompense de quête d’une semaine passée non réclamée → ne bloque pas', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    const lastWeek = mondayOfUtcWeek(new Date(Date.now() - 7 * 86_400_000))
    await addQuestReward(u.id, `weekly-bonus:${lastWeek}`)
    expect((await getStatus(u.cookie)).json().blocker).toBeNull()
    const res = await post(u.cookie, u.username)
    expect(res.statusCode).toBe(200)
  })

  it('récompense de quête de la semaine courante non réclamée → 409 prestige.blocked.pendingRewards', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    await addQuestReward(u.id, `weekly-bonus:${mondayOfUtcWeek(new Date())}`)
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.pendingRewards')
    await expectUntouched(u.id)
  })

  it('après un prestige, les quêtes uniques se refont', async () => {
    await (app as any).iocContainer.questsDomain.bootstrap()
    const u = await registerUser()
    await makeEligible(u.id)
    const quest = await prisma.quest.findFirst({ where: { key: 'first_pull' } })
    await prisma.userQuest.create({
      data: { userId: u.id, questId: quest.id, periodKey: 'oneshot', progress: 1, completed: true, completedAt: new Date() },
    })
    await prisma.userReward.create({
      data: { userId: u.id, rewardId: quest.rewardId, source: 'QUEST', sourceId: 'first_pull:oneshot', claimedAt: new Date() },
    })
    expect((await post(u.cookie, u.username)).statusCode).toBe(200)

    expect(await prisma.userQuest.count({ where: { userId: u.id, periodKey: 'oneshot' } })).toBe(0)
    expect(await prisma.userReward.count({ where: { userId: u.id, sourceId: 'first_pull:oneshot' } })).toBe(0)
  })

  it('après un prestige, les quêtes de la semaine en cours se refont', async () => {
    await (app as any).iocContainer.questsDomain.bootstrap()
    const u = await registerUser()
    await makeEligible(u.id)
    const week = mondayOfUtcWeek(new Date())
    const quest = await prisma.quest.findFirst({ where: { key: 'weekly_pulls_30' } })
    await prisma.userQuest.createMany({
      data: [
        { userId: u.id, questId: quest.id, periodKey: week, progress: 30, completed: true, completedAt: new Date() },
        { userId: u.id, questId: quest.id, periodKey: '2020-01-06', progress: 30, completed: true, completedAt: new Date() },
      ],
    })
    await prisma.userReward.createMany({
      data: [
        { userId: u.id, rewardId: quest.rewardId, source: 'QUEST', sourceId: `weekly_pulls_30:${week}`, claimedAt: new Date() },
        { userId: u.id, rewardId: quest.rewardId, source: 'QUEST', sourceId: `weekly-bonus:${week}`, claimedAt: new Date() },
        { userId: u.id, rewardId: quest.rewardId, source: 'QUEST', sourceId: 'weekly_pulls_30:2020-01-06', claimedAt: new Date() },
      ],
    })
    expect((await post(u.cookie, u.username)).statusCode).toBe(200)

    expect(await prisma.userQuest.count({ where: { userId: u.id, periodKey: week } })).toBe(0)
    expect(await prisma.userReward.count({ where: { userId: u.id, sourceId: { endsWith: `:${week}` } } })).toBe(0)
    // Les semaines passées restent en historique.
    expect(await prisma.userQuest.count({ where: { userId: u.id, periodKey: '2020-01-06' } })).toBe(1)
    expect(await prisma.userReward.count({ where: { userId: u.id, sourceId: 'weekly_pulls_30:2020-01-06' } })).toBe(1)
  })

  it('après un prestige, le palier du niveau 10 est repayé', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    // Palier déjà touché pendant la partie précédente.
    const old = await prisma.reward.create({ data: { tokens: 5, dust: 100 } })
    await prisma.userReward.create({
      data: { userId: u.id, rewardId: old.id, source: 'LEVEL_UP', sourceId: 'level-10', claimedAt: new Date() },
    })
    expect((await post(u.cookie, u.username)).statusCode).toBe(200)

    const xp = await xpThresholds((app as any).iocContainer.configService)
    const boost = await prisma.reward.create({ data: { xp: xp.forLevel(10) } })
    const ur = await prisma.userReward.create({
      data: { userId: u.id, rewardId: boost.id, source: 'ADMIN', sourceId: `xp${suffix}` },
    })
    const res = await app.inject({ method: 'POST', url: `/rewards/${ur.id}/claim`, headers: { cookie: u.cookie } })
    expect(res.statusCode).toBe(200)
    expect(res.json().level).toBe(10)

    const milestone = await prisma.userReward.findFirst({
      where: { userId: u.id, source: 'LEVEL_UP', sourceId: 'p1:level-10', claimedAt: null },
      include: { reward: true },
    })
    expect(milestone).not.toBeNull()
    expect(milestone.reward.tokens).toBe(5)
    expect(milestone.reward.dust).toBe(100)
    // L'ancien palier et le nouveau coexistent : le nouveau n'a pas été avalé par l'upsert.
    expect(await prisma.userReward.count({ where: { userId: u.id, source: 'LEVEL_UP' } })).toBe(2)
  })

  it('duel ACTIVE → 409 prestige.blocked.duel', async () => {
    const u = await registerUser()
    const rival = await registerUser()
    await makeEligible(u.id)
    const team = await prisma.team.create({
      data: { name: `dteam${suffix}`, slug: `dteam${suffix}`, ownerId: rival.id },
    })
    await prisma.duel.create({
      data: {
        teamId: team.id,
        challengerId: rival.id,
        opponentId: u.id,
        status: 'ACTIVE',
        pullCount: 10,
      },
    })
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.duel')
    expect((await getStatus(u.cookie)).json().blocker).toBe('DUEL')
    await expectUntouched(u.id)
  })

  it('mise sur le pari ACTIVE d’un autre → 409 prestige.blocked.bet, rien ne change', async () => {
    const u = await registerUser()
    const bettor = await registerUser()
    const target = await registerUser()
    await makeEligible(u.id)
    const team = await prisma.team.create({
      data: { name: `bteam${suffix}`, slug: `bteam${suffix}`, ownerId: bettor.id },
    })
    const bet = await prisma.bet.create({
      data: {
        teamId: team.id,
        bettorId: bettor.id,
        targetId: target.id,
        minRarity: 'EPIC',
        pullWindow: 10,
        probability: 0.5,
        deadlineAt: new Date(Date.now() + 3600_000),
      },
    })
    await prisma.betEntry.create({ data: { betId: bet.id, userId: u.id, side: 'YES', stake: 10 } })
    const res = await post(u.cookie, u.username)
    expectBlocked(res, 'prestige.blocked.bet')
    expect((await getStatus(u.cookie)).json().blocker).toBe('BET')
    await expectUntouched(u.id)
  })

  it('deux POST simultanés → un seul prestige', async () => {
    const u = await registerUser()
    await makeEligible(u.id)
    const [a, b] = await Promise.all([post(u.cookie, u.username), post(u.cookie, u.username)])
    expect([a.statusCode, b.statusCode].sort()).toEqual([200, 409])
    const user = await prisma.user.findUnique({ where: { id: u.id } })
    expect(user.prestigeRank).toBe(1)
    expect(await prisma.prestigeArchive.count({ where: { userId: u.id } })).toBe(1)
  })

  it('invité au niveau max → peut prestiger', async () => {
    const { cookies } = await createGuest(app)
    const me = (await app.inject({ method: 'GET', url: '/auth/me', headers: { cookie: cookies } })).json()
    await makeEligible(me.id)
    const res = await post(cookies, me.username)
    expect(res.statusCode).toBe(200)
    expect(res.json().rank).toBe(1)
  })

  it('sans session → 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/prestige' })
    expect(res.statusCode).toBe(401)
  })
})
