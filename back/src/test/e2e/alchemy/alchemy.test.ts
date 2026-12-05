import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { mondayOfUtcWeek } from '../../../main/domain/quests/quest-matching'
import type { PostgresPrismaClient } from '../../../main/infra/orm/postgres-client'
import { buildTestApp } from '../../helpers/build-test-app'
import { grantUnlockNode } from '../../helpers/feature-unlock'
import { createGuest, randomTestIpv6 } from '../../helpers/guest'
import { testCardCode } from '../../helpers/card-code'
import { suggestIngredients } from '../../../main/domain/alchemy/alchemy-rules'

const periodKey = mondayOfUtcWeek(new Date())

describe('Alchemy routes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: PostgresPrismaClient
  const suffix = Date.now()

  // Même rengaine que orders.test.ts : une IP distincte par appel évite de
  // se faire bloquer par son propre test sur les quotas register/login.
  async function registerUser(name: string, unlocked = true) {
    const email = `${name}${suffix}@test.com`
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: {
        username: `${name}${suffix}`,
        email,
        password: 'Password123!',
      },
    })
    const user = await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    })
    // Débloquer AVANT la connexion : elle matérialise le tirage hebdo, figé
    // ensuite, et une quête d'alchimie verrouillée n'y entrerait jamais.
    if (unlocked) {
      await grantUnlockNode(prisma, user.id, 'UNLOCK_ALCHEMY')
    }
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: { email, password: 'Password123!' },
    })
    return { id: user.id as string, cookie: login.headers['set-cookie'] as string }
  }

  const getBoard = (cookie: string) =>
    app.inject({ method: 'GET', url: '/alchemy', headers: { cookie } })

  const transmute = (cookie: string, payload: unknown) =>
    app.inject({
      method: 'POST',
      url: '/alchemy/transmute',
      headers: { cookie },
      payload,
    })

  /** Donne à `userId` une pile NORMAL de `cardId` avec la quantité fournie. */
  const giveStack = (userId: string, cardId: string, quantity: number) =>
    prisma.userCard.create({ data: { userId, cardId, quantity } })

  let setId: string
  let commonA: { id: string }
  let commonB: { id: string }
  let uncommonA: { id: string }
  let uncommonB: { id: string }
  let rareA: { id: string }
  let questId: string
  let transmuteQuestId: string
  let pausedQuestIds: string[] = []
  const questKey = `test_alchemy_recycle_${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma

    // QuestsDomain cache le pool de quêtes actives par periodKey (TTL 60 s),
    // vide au boot de l'app. La quête de test doit exister en base AVANT le
    // premier trackInTx (déclenché par la première transmutation), sans quoi
    // le pool mis en cache ne la verra jamais pendant toute la durée du run.
    // Le tirage hebdo ne garde que 3 quêtes du pool : les autres quêtes
    // hebdomadaires sont mises en pause pour que les deux de test soient tirées.
    const activeWeekly = await prisma.quest.findMany({
      where: { period: 'WEEKLY', isActive: true },
      select: { id: true },
    })
    pausedQuestIds = activeWeekly.map((q) => q.id)
    await prisma.quest.updateMany({
      where: { id: { in: pausedQuestIds } },
      data: { isActive: false },
    })
    const quest = await prisma.quest.create({
      data: {
        key: questKey,
        nameFr: 'Test Alchimiste',
        nameEn: 'Test Alchemist',
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        period: 'WEEKLY',
        criterion: { event: 'CARD_RECYCLED', target: 20 },
        isActive: true,
      },
    })
    questId = quest.id
    const transmuteQuest = await prisma.quest.create({
      data: {
        key: `test_alchemy_transmuted_${suffix}`,
        nameFr: 'Test Apprenti',
        nameEn: 'Test Apprentice',
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        period: 'WEEKLY',
        criterion: { event: 'ALCHEMY_TRANSMUTED', target: 5 },
        isActive: true,
      },
    })
    transmuteQuestId = transmuteQuest.id

    const set = await prisma.cardSet.create({
      data: { nameFr: `AlchemySet${suffix}`, nameEn: `AlchemySet${suffix}`, isActive: true },
    })
    setId = set.id
    commonA = await prisma.card.create({
      data: { code: testCardCode(), setId: set.id, nameFr: `AC1${suffix}`, nameEn: `AC1${suffix}`, rarity: 'COMMON', element: 'EARTH' },
    })
    commonB = await prisma.card.create({
      data: { code: testCardCode(), setId: set.id, nameFr: `AC2${suffix}`, nameEn: `AC2${suffix}`, rarity: 'COMMON', element: 'WATER' },
    })
    // dropWeight écrasant : les tirages de cible UNCOMMON de ce test doivent
    // (quasi) toujours tomber sur ces deux cartes, dont la possession est
    // contrôlée par le test (Review Focus 3).
    uncommonA = await prisma.card.create({
      data: { code: testCardCode(),
        setId: set.id, nameFr: `AU1${suffix}`, nameEn: `AU1${suffix}`, rarity: 'UNCOMMON', element: 'FIRE',
        dropWeight: 1_000_000,
      },
    })
    uncommonB = await prisma.card.create({
      data: { code: testCardCode(),
        setId: set.id, nameFr: `AU2${suffix}`, nameEn: `AU2${suffix}`, rarity: 'UNCOMMON', element: 'LIGHT',
        dropWeight: 1_000_000,
      },
    })
    rareA = await prisma.card.create({
      data: { code: testCardCode(), setId: set.id, nameFr: `AR1${suffix}`, nameEn: `AR1${suffix}`, rarity: 'RARE', element: 'EARTH' },
    })
  })

  afterAll(async () => {
    const questIds = [questId, transmuteQuestId]
    await prisma.userQuest.deleteMany({ where: { questId: { in: questIds } } })
    await prisma.quest.deleteMany({ where: { id: { in: questIds } } })
    await prisma.quest.updateMany({
      where: { id: { in: pausedQuestIds } },
      data: { isActive: true },
    })
    await app.close()
  })

  it('verrouillé sans le nœud : GET vide, transmutation en 403, puis débloqué', async () => {
    const { id, cookie } = await registerUser('alclocked', false)
    const res = await app.inject({ method: 'GET', url: '/alchemy', headers: { cookie } })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ locked: true, tiers: [] })
    const transmute = await app.inject({
      method: 'POST',
      url: '/alchemy/transmute',
      headers: { cookie },
      payload: { fromRarity: 'COMMON', picks: [{ userCardId: '00000000-0000-4000-8000-000000000000', amount: 1 }], count: 1 },
    })
    expect(transmute.statusCode).toBe(403)
    await grantUnlockNode(prisma, id, 'UNLOCK_ALCHEMY')
    const unlocked = await app.inject({ method: 'GET', url: '/alchemy', headers: { cookie } })
    expect(unlocked.json().locked).toBe(false)
    expect(unlocked.json().tiers.length).toBeGreaterThan(0)
  })

  it('GET /alchemy — 4 crans C/U/R/E avec les coûts 5/6/8/6 ; cran C plein avec 7 doublons', async () => {
    const { id, cookie } = await registerUser('alcboard')
    await giveStack(id, commonA.id, 8) // available = 7

    const res = await getBoard(cookie)
    expect(res.statusCode).toBe(200)
    const tiers = res.json().tiers
    expect(tiers.map((t: any) => t.fromRarity)).toEqual(['COMMON', 'UNCOMMON', 'RARE', 'EPIC'])
    expect(tiers.map((t: any) => t.cost)).toEqual([5, 6, 8, 6])

    const common = tiers.find((t: any) => t.fromRarity === 'COMMON')
    expect(common.maxTransmutations).toBe(1)
    expect(common.candidates[0]).toMatchObject({ setName: expect.any(String), available: 7 })
    const suggested = suggestIngredients(common.candidates, common.cost)
    expect(suggested).not.toBeNull()
    const total = (suggested ?? []).reduce((s: number, p: any) => s + p.amount, 0)
    expect(total).toBe(5)
  })

  it('POST /alchemy/transmute — COMMON avec la sélection auto consomme les doublons et rend une UNCOMMON', async () => {
    const { id, cookie } = await registerUser('alctrans')
    const stack = await giveStack(id, commonA.id, 6) // available = 5 = cost

    const board = (await getBoard(cookie)).json()
    const commonTier = board.tiers.find((t: any) => t.fromRarity === 'COMMON')
    const picks = suggestIngredients(commonTier.candidates, commonTier.cost)
    expect(picks).toEqual([{ userCardId: stack.id, amount: 5 }])

    const res = await transmute(cookie, { fromRarity: 'COMMON', picks })
    expect(res.statusCode).toBe(200)
    expect(res.json().results.map((r: any) => r.card.rarity)).toEqual(['UNCOMMON'])

    expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(1)
  })

  // Review Focus 3 : le joueur possède déjà toutes les UNCOMMON du set de
  // test en NORMAL — aucune erreur d'unicité, isNew cohérent (false).
  it('POST /alchemy/transmute — pas d’erreur d’unicité quand la cible cran est déjà possédée', async () => {
    const { id, cookie } = await registerUser('alcowned')
    await giveStack(id, commonB.id, 6) // available = 5 = cost
    await giveStack(id, uncommonA.id, 1)
    await giveStack(id, uncommonB.id, 1)

    const before = await prisma.userCard.findMany({
      where: { userId: id, card: { rarity: 'UNCOMMON' } },
    })
    const beforeTotal = before.reduce((s: number, u: any) => s + u.quantity, 0)

    const board = (await getBoard(cookie)).json()
    const commonTier = board.tiers.find((t: any) => t.fromRarity === 'COMMON')
    const picks = suggestIngredients(commonTier.candidates, commonTier.cost)

    const res = await transmute(cookie, { fromRarity: 'COMMON', picks })
    expect(res.statusCode).toBe(200)
    expect(res.json().results.map((r: any) => r.card.rarity)).toEqual(['UNCOMMON'])
    expect(res.json().results[0].isNew).toBe(false)

    const after = await prisma.userCard.findMany({
      where: { userId: id, card: { rarity: 'UNCOMMON' } },
    })
    const afterTotal = after.reduce((s: number, u: any) => s + u.quantity, 0)
    expect(afterTotal - beforeTotal).toBe(1)
  })

  it('POST /alchemy/transmute — ×10 rend 10 UNCOMMON', async () => {
    const { id, cookie } = await registerUser('alcbatch')
    const stackA = await giveStack(id, commonA.id, 31) // available = 30
    const stackB = await giveStack(id, commonB.id, 21) // available = 20

    const tier = (await getBoard(cookie)).json().tiers.find((t: any) => t.fromRarity === 'COMMON')
    expect(tier.maxTransmutations).toBe(10)
    const picks = suggestIngredients(tier.candidates, tier.cost * 10)
    expect(picks.reduce((s: number, p: any) => s + p.amount, 0)).toBe(50)

    // Un lot de 10 exige 10 × cost : 5 exemplaires ne suffisent pas.
    const short = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: stackA.id, amount: 5 }],
      count: 10,
    })
    expect(short.statusCode).toBe(400)

    const res = await transmute(cookie, { fromRarity: 'COMMON', picks, count: 10 })
    expect(res.statusCode).toBe(200)
    const results = res.json().results
    expect(results).toHaveLength(10)
    expect(results.every((r: any) => r.card.rarity === 'UNCOMMON')).toBe(true)
    // Le même tirage deux fois dans le lot : seul le premier est nouveau.
    const newIds = results.filter((r: any) => r.isNew).map((r: any) => r.card.id)
    expect(new Set(newIds).size).toBe(newIds.length)

    for (const stack of [stackA, stackB]) {
      expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(1)
    }
  })

  it('POST /alchemy/transmute — lot ×N, plafonné à 100', async () => {
    const { id, cookie } = await registerUser('alcbulk')
    await giveStack(id, commonA.id, 76) // available = 75
    await giveStack(id, commonB.id, 51) // available = 50

    const tier = (await getBoard(cookie)).json().tiers.find((t: any) => t.fromRarity === 'COMMON')
    expect(tier.maxTransmutations).toBe(25)
    const picks = suggestIngredients(tier.candidates, tier.cost * 25)
    expect(picks.reduce((s: number, p: any) => s + p.amount, 0)).toBe(125)

    const res = await transmute(cookie, { fromRarity: 'COMMON', picks, count: 25 })
    expect(res.statusCode).toBe(200)
    expect(res.json().results).toHaveLength(25)

    const over = await transmute(cookie, { fromRarity: 'COMMON', picks, count: 101 })
    expect(over.statusCode).toBe(400)
  })

  it('PUT /alchemy/reserve — la réserve d\'ascension protège les doublons', async () => {
    const { id, cookie } = await registerUser('alcreserve')
    const stack = await giveStack(id, commonA.id, 8) // 7 doublons
    await prisma.userCard.update({ where: { id: stack.id }, data: { palier: 5 } })

    const put = (reserved: boolean, c = cookie) =>
      app.inject({ method: 'PUT', url: '/alchemy/reserve', headers: { cookie: c }, payload: { userCardId: stack.id, reserved } })
    const candidate = async () =>
      (await getBoard(cookie)).json().tiers.find((t: any) => t.fromRarity === 'COMMON').candidates
        .find((c: any) => c.userCardId === stack.id)

    expect((await candidate()).available).toBe(7)
    expect((await put(true)).statusCode).toBe(204)
    expect(await candidate()).toMatchObject({ reserved: true, reserve: 2, available: 5 })
    // 6 > 5 utilisables : refusé, rien consommé
    const over = await transmute(cookie, { fromRarity: 'COMMON', picks: [{ userCardId: stack.id, amount: 6 }], count: 1 })
    expect(over.statusCode).toBe(400)
    expect((await prisma.userCard.findUnique({ where: { id: stack.id } }))?.quantity).toBe(8)

    expect((await put(false)).statusCode).toBe(204)
    expect((await candidate()).available).toBe(7)

    // La carte d'un autre joueur : 404
    const other = await registerUser('alcreserve2')
    expect((await put(true, other.cookie)).statusCode).toBe(404)
  })

  it('POST /alchemy/transmute — refuse de vider le dernier exemplaire, rien n’est consommé', async () => {
    const { id, cookie } = await registerUser('alclast')
    const stack = await giveStack(id, commonA.id, 5) // available = 4

    const res = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: stack.id, amount: 5 }],
    })
    expect(res.statusCode).toBe(400)
    expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(5)
  })

  it('POST /alchemy/transmute — mauvaise rareté et mauvais total sont rejetés', async () => {
    const { id, cookie } = await registerUser('alcwrong')
    const common = await giveStack(id, commonA.id, 6) // available = 5
    const uncommon = await giveStack(id, uncommonA.id, 2) // available = 1

    const wrongRarity = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: uncommon.id, amount: 5 }],
    })
    expect(wrongRarity.statusCode).toBe(400)

    const wrongTotal = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: common.id, amount: 4 }],
    })
    expect(wrongTotal.statusCode).toBe(400)
  })

  // Review Focus 4 : rareté hors énum, carte d'un autre joueur, montant 0.
  it('POST /alchemy/transmute — LEGENDARY, carte d’un autre joueur et montant 0 sont rejetés', async () => {
    const { cookie } = await registerUser('alcbad4')
    const other = await registerUser('alcother4')
    const otherStack = await giveStack(other.id, commonA.id, 6)

    const legendary = await transmute(cookie, {
      fromRarity: 'LEGENDARY',
      picks: [{ userCardId: otherStack.id, amount: 5 }],
    })
    expect(legendary.statusCode).toBe(400)

    const foreignCard = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: otherStack.id, amount: 5 }],
    })
    expect(foreignCard.statusCode).toBe(400)
    expect((await prisma.userCard.findUnique({ where: { id: otherStack.id } })).quantity).toBe(6)

    const zeroAmount = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: otherStack.id, amount: 0 }],
    })
    expect(zeroAmount.statusCode).toBe(400)
  })

  it('POST /alchemy/transmute — carte engagée dans un duel actif : 409, absente des candidats', async () => {
    const { id, cookie } = await registerUser('alcduel')
    const rival = await registerUser('alcrival')
    const stack = await giveStack(id, commonA.id, 6) // available = 5
    const team = await prisma.team.create({
      data: { name: `AlcDuel${suffix}`, slug: `alc-duel-${suffix}`, ownerId: id },
    })
    await prisma.duel.create({
      data: {
        teamId: team.id,
        challengerId: id,
        opponentId: rival.id,
        status: 'ACTIVE',
        pullCount: 2,
        acceptedAt: new Date(Date.now() - 3600_000),
        deadlineAt: new Date(Date.now() + 3600_000),
      },
    })
    await prisma.gachaPull.create({ data: { userId: id, cardId: commonA.id } })

    const board = (await getBoard(cookie)).json()
    const common = board.tiers.find((t: any) => t.fromRarity === 'COMMON')
    expect(common.candidates.find((c: any) => c.userCardId === stack.id)).toBeUndefined()

    const res = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: stack.id, amount: 5 }],
    })
    expect(res.statusCode).toBe(409)
    expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(6)
  })

  it('POST /alchemy/transmute — avance « Alchimiste » (CARD_RECYCLED) de 5 et « Apprenti Alchimiste » de 1', async () => {
    const { id, cookie } = await registerUser('alcquest')
    const stack = await giveStack(id, commonA.id, 6) // available = 5

    const res = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: stack.id, amount: 5 }],
    })
    expect(res.statusCode).toBe(200)

    const uq = await prisma.userQuest.findFirst({
      where: { userId: id, questId, periodKey },
    })
    expect(uq).not.toBeNull()
    expect(uq.progress).toBe(5)

    const transmuted = await prisma.userQuest.findFirst({
      where: { userId: id, questId: transmuteQuestId, periodKey },
    })
    expect(transmuted?.progress).toBe(1)
  })

  it('POST /alchemy/transmute — renvoie les succès débloqués (CARDS_RECYCLED)', async () => {
    const { id, cookie } = await registerUser('alcach')
    const stack = await giveStack(id, commonA.id, 6) // available = 5
    const achievement = await prisma.achievement.create({
      data: {
        key: `test_alchemy_recycled_${suffix}`,
        nameFr: 'Test Recycleur',
        nameEn: 'Test Recycler',
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        criterion: { type: 'CARDS_RECYCLED', threshold: 5 },
        isActive: true,
      },
    })

    try {
      const res = await transmute(cookie, {
        fromRarity: 'COMMON',
        picks: [{ userCardId: stack.id, amount: 5 }],
      })
      expect(res.statusCode).toBe(200)
      expect(Array.isArray(res.json().unlockedAchievements)).toBe(true)
      expect(res.json().unlockedAchievements.map((a: any) => a.key)).toContain(achievement.key)
    } finally {
      await prisma.userAchievement.deleteMany({ where: { achievementId: achievement.id } })
      await prisma.userAchievementProgress.deleteMany({ where: { achievementId: achievement.id } })
      await prisma.achievement.delete({ where: { id: achievement.id } })
    }
  })

  // Review Focus 2 : deux transmutations concurrentes sur une pile de 6
  // doublons (5 disponibles), 5 picks chacune — une seule réussit.
  it('POST /alchemy/transmute — une seule des deux transmutations concurrentes réussit', async () => {
    const { id, cookie } = await registerUser('alcrace')
    const stack = await giveStack(id, commonA.id, 6) // available = 5

    const payload = { fromRarity: 'COMMON', picks: [{ userCardId: stack.id, amount: 5 }] }
    const [r1, r2] = await Promise.all([transmute(cookie, payload), transmute(cookie, payload)])
    const statuses = [r1.statusCode, r2.statusCode].sort()
    expect(statuses).toEqual([200, 400])

    expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(1)
  })

  // Review Focus 5 : aucune carte active à la rareté cible (EPIC) → 409,
  // ingrédients intacts. dropWeight EPIC restauré dans un finally.
  it('POST /alchemy/transmute — RARE refusé si aucune carte EPIC active n’est tirable', async () => {
    const { id, cookie } = await registerUser('alcnopool')
    const stack = await giveStack(id, rareA.id, 9) // available = 8 = cost RARE

    const epicCards = await prisma.card.findMany({
      where: { rarity: 'EPIC', set: { isActive: true } },
      select: { id: true, dropWeight: true },
    })
    await prisma.card.updateMany({
      where: { id: { in: epicCards.map((c: any) => c.id) } },
      data: { dropWeight: 0 },
    })

    try {
      const res = await transmute(cookie, {
        fromRarity: 'RARE',
        picks: [{ userCardId: stack.id, amount: 8 }],
      })
      expect(res.statusCode).toBe(409)
      expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(9)
    } finally {
      for (const c of epicCards) {
        await prisma.card.update({ where: { id: c.id }, data: { dropWeight: c.dropWeight } })
      }
    }
  })

  it('GET /alchemy — aucune pile LIGHT/DARK parmi les candidats', async () => {
    const { id, cookie } = await registerUser('alcastral')
    const darkCard = await prisma.card.create({
      data: { code: testCardCode(),
        setId,
        nameFr: `ADark${suffix}`,
        nameEn: `ADark${suffix}`,
        rarity: 'COMMON',
        element: 'DARK',
      },
    })
    await giveStack(id, darkCard.id, 8) // available = 7

    const board = (await getBoard(cookie)).json()
    const common = board.tiers.find((t: any) => t.fromRarity === 'COMMON')
    expect(
      common.candidates.find((c: any) => c.cardId === darkCard.id),
    ).toBeUndefined()
  })

  it('POST /alchemy/transmute — refuse un ingrédient LIGHT/DARK, rien n’est consommé', async () => {
    const { id, cookie } = await registerUser('alcastraltrans')
    const lightCard = await prisma.card.create({
      data: { code: testCardCode(),
        setId,
        nameFr: `ALight${suffix}`,
        nameEn: `ALight${suffix}`,
        rarity: 'COMMON',
        element: 'LIGHT',
      },
    })
    const stack = await giveStack(id, lightCard.id, 6) // available = 5 = cost

    const res = await transmute(cookie, {
      fromRarity: 'COMMON',
      picks: [{ userCardId: stack.id, amount: 5 }],
    })
    expect(res.statusCode).toBe(400)
    expect((await prisma.userCard.findUnique({ where: { id: stack.id } })).quantity).toBe(6)
  })

  it('GET /alchemy — accessible à un invité', async () => {
    const { res } = await createGuest(app)
    const cookie = res.headers['set-cookie'] as string
    const board = await getBoard(cookie)
    expect(board.statusCode).toBe(200)
  })

  it('GET /economy/config — expose le bloc alchemy', async () => {
    const res = await app.inject({ method: 'GET', url: '/economy/config' })
    expect(res.json().alchemy).toEqual({
      costCommon: 5,
      costUncommon: 6,
      costRare: 8,
      costEpic: 6,
    })
  })
})
