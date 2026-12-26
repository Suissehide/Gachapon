import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'
import { testCardCode } from '../../helpers/card-code'
import { raceDuring } from '../../helpers/race'
import { createPlayer } from '../../helpers/session'

const DAY = 24 * 60 * 60 * 1000

/**
 * Audit de concurrence : la même action envoyée deux fois en même temps ne
 * doit jamais payer deux fois, débiter deux fois, ni répondre 500.
 */
describe('Double requête', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let ioc: any
  let player: Awaited<ReturnType<typeof createPlayer>>
  let nodeId: string
  let wishCardId: string

  const post = (url: string, payload?: object) =>
    app.inject({
      method: 'POST',
      url,
      headers: { cookie: player.cookie },
      ...(payload ? { payload } : {}),
    })
  const get = (url: string) =>
    app.inject({ method: 'GET', url, headers: { cookie: player.cookie } })
  const me = () => prisma.user.findUniqueOrThrow({ where: { id: player.id } })
  const statuses = (responses: Array<{ statusCode: number }>) =>
    responses.map((r) => r.statusCode).sort((a, b) => a - b)

  beforeAll(async () => {
    app = await buildTestApp()
    ioc = (app as any).iocContainer
    prisma = ioc.postgresOrm.prisma

    const set = await prisma.cardSet.create({
      data: { nameFr: 'Sécurité', nameEn: 'Security', isActive: true },
    })
    for (let i = 0; i < 6; i++) {
      const card = await prisma.card.create({
        data: {
          code: testCardCode(),
          nameFr: `Sécurité ${i}`,
          nameEn: `Security ${i}`,
          rarity: 'COMMON',
          element: 'FIRE',
          dropWeight: 10,
          setId: set.id,
        },
      })
      wishCardId = card.id
    }

    const branch = await prisma.skillBranch.create({
      data: {
        nameFr: 'Audit',
        nameEn: 'Audit',
        descriptionFr: 'Audit',
        descriptionEn: 'Audit',
        icon: 'Star',
        color: '#888888',
        order: 50,
      },
    })
    const node = await prisma.skillNode.create({
      data: {
        branchId: branch.id,
        nameFr: 'Audit',
        nameEn: 'Audit',
        descriptionFr: 'Audit',
        descriptionEn: 'Audit',
        icon: 'Star',
        maxLevel: 5,
        effectType: 'DUST_HARVEST',
        posX: 0,
        posY: 0,
        levels: {
          create: [1, 2, 3, 4, 5].map((level) => ({ level, effect: level })),
        },
      },
    })
    nodeId = node.id
  })

  beforeEach(async () => {
    player = await createPlayer(app, { dust: 100_000, lastLoginAt: new Date() })
  })

  afterAll(async () => {
    await app.close()
  })

  describe('tirages et récompenses', () => {
    it('deux tirages avec un seul jeton : une carte, un refus', async () => {
      for (let round = 0; round < 5; round++) {
        player = await createPlayer(app, { tokens: 1 })
        const res = await Promise.all([post('/pulls'), post('/pulls')])
        expect(statuses(res)).toEqual([201, 402])
        expect((await me()).tokens).toBe(0)
        expect(
          await prisma.gachaPull.count({ where: { userId: player.id } }),
        ).toBe(1)
      }
    })

    it('deux lots de dix avec dix jetons : dix cartes, un refus', async () => {
      await prisma.user.update({
        where: { id: player.id },
        data: { tokens: 10 },
      })
      const res = await Promise.all([
        post('/pulls/batch', { count: 10 }),
        post('/pulls/batch', { count: 10 }),
      ])
      expect(statuses(res)).toEqual([201, 402])
      expect((await me()).tokens).toBe(0)
      expect(
        await prisma.gachaPull.count({ where: { userId: player.id } }),
      ).toBe(10)
    })

    it('la même récompense réclamée trois fois à la fois : payée une fois', async () => {
      const reward = await prisma.reward.create({ data: { gold: 500 } })
      const pending = await prisma.userReward.create({
        data: {
          userId: player.id,
          rewardId: reward.id,
          source: 'ADMIN',
          sourceId: 'audit',
        },
      })
      const res = await Promise.all([
        post(`/rewards/${pending.id}/claim`),
        post(`/rewards/${pending.id}/claim`),
        post('/rewards/claim-all'),
      ])
      expect(res.every((r) => r.statusCode < 500)).toBe(true)
      expect((await me()).gold).toBe(500)
    })

    it('réclamation rejouée pendant qu’une autre attend : payée une fois', async () => {
      const reward = await prisma.reward.create({ data: { gold: 500 } })
      const pending = await prisma.userReward.create({
        data: {
          userId: player.id,
          rewardId: reward.id,
          source: 'ADMIN',
          sourceId: 'audit',
        },
      })
      await raceDuring({
        target: ioc.userRepository,
        method: 'findByIdOrThrowInTx',
        when: 'after',
        first: () => post(`/rewards/${pending.id}/claim`),
        rival: () => post('/rewards/claim-all'),
      }).then((res) => expect(res.statusCode).toBeLessThan(500))
      expect((await me()).gold).toBe(500)
    })
  })

  describe('boutiques', () => {
    it('le même article du jour acheté deux fois : une carte, un débit', async () => {
      const shop = (await get('/daily-shop')).json()
      const item = shop.items[0]
      const buy = () => post(`/daily-shop/${item.id}/buy`)
      const before = (await me()).dust

      const late = await raceDuring({
        target: ioc.postgresOrm,
        method: 'executeWithTransactionClient',
        when: 'before',
        first: buy,
        rival: async () => expect((await buy()).statusCode).toBe(200),
      })

      expect(late.statusCode).toBe(400)
      expect((await me()).dust).toBe(before - item.dustPrice)
      const owned = await prisma.userCard.findUniqueOrThrow({
        where: { userId_cardId: { userId: player.id, cardId: item.card.id } },
      })
      expect(owned.quantity).toBe(1)
    })

    it('deux achats du jour simultanés : aucun 500', async () => {
      for (let round = 0; round < 5; round++) {
        player = await createPlayer(app, { dust: 100_000 })
        const shop = (await get('/daily-shop')).json()
        const res = await Promise.all(
          shop.items
            .slice(0, 2)
            .map((item: any) => post(`/daily-shop/${item.id}/buy`)),
        )
        expect(statuses(res)).toEqual([200, 200])
      }
    })

    it('deux achats de vœu simultanés : deux cartes, deux débits, aucun 500', async () => {
      for (let round = 0; round < 5; round++) {
        player = await createPlayer(app, { dust: 100_000 })
        await prisma.userWishlistCard.create({
          data: { userId: player.id, cardId: wishCardId },
        })
        const { wishlistDomain } = ioc
        const res: any[] = await Promise.all([
          wishlistDomain.purchase(player.id, wishCardId),
          wishlistDomain.purchase(player.id, wishCardId),
        ])
        expect((await me()).dust).toBe(100_000 - 2 * res[0].dustSpent)
      }
    })
  })

  describe('arbre de compétences', () => {
    const invest = () => post(`/skills/${nodeId}/invest`)
    const investBatch = (levels: number) =>
      post('/skills/invest-batch', { allocations: [{ nodeId, levels }] })
    const reset = () => post('/skills/reset')
    /** Points disponibles + points placés : rien ne doit le faire bouger. */
    const totalPoints = async () => {
      const [user, skills] = await Promise.all([
        me(),
        prisma.userSkill.findMany({ where: { userId: player.id } }),
      ])
      return (
        user.skillPoints +
        skills.reduce((sum: number, s: { level: number }) => sum + s.level, 0)
      )
    }
    const waitingAtTransaction = (
      first: () => ReturnType<typeof post>,
      rival: () => Promise<unknown>,
    ) =>
      raceDuring({
        target: ioc.postgresOrm,
        method: 'executeWithTransactionClient',
        when: 'before',
        first,
        rival,
      })

    beforeEach(async () => {
      await prisma.user.update({
        where: { id: player.id },
        data: { skillPoints: 1 },
      })
      await prisma.userSkill.create({
        data: { userId: player.id, nodeId, level: 4 },
      })
    })

    it('deux remises à zéro : les points ne sont rendus qu’une fois', async () => {
      const before = (await me()).dust
      const late = await waitingAtTransaction(reset, async () =>
        expect((await reset()).statusCode).toBe(200),
      )
      expect(late.statusCode).toBe(400)
      expect(await totalPoints()).toBe(5)
      const { resetCostPerPoint } =
        await ioc.skillTreeRepository.getSkillConfig()
      expect((await me()).dust).toBe(before - 4 * resetCostPerPoint)
    })

    it('remise à zéro pendant un investissement : le niveau 5 ne coûte pas 1 point', async () => {
      await waitingAtTransaction(invest, async () =>
        expect((await reset()).statusCode).toBe(200),
      )
      expect(await totalPoints()).toBe(5)
    })

    it('remise à zéro pendant un investissement groupé : aucun point créé', async () => {
      await waitingAtTransaction(
        () => investBatch(1),
        async () => expect((await reset()).statusCode).toBe(200),
      )
      expect(await totalPoints()).toBe(5)
    })

    it('deux investissements sur le même nœud : aucun point perdu', async () => {
      await prisma.user.update({
        where: { id: player.id },
        data: { skillPoints: 2 },
      })
      await prisma.userSkill.updateMany({
        where: { userId: player.id },
        data: { level: 2 },
      })
      const res = await waitingAtTransaction(invest, invest)
      expect(res.statusCode).toBeLessThan(500)
      expect(await totalPoints()).toBe(4)
    })
  })

  describe('connexion du jour', () => {
    it('un coffre de retour déjà réclamé ne revient pas', async () => {
      player = await createPlayer(app, {
        lastLoginAt: new Date(Date.now() - 5 * DAY),
      })
      const claimed: number[] = []
      const claim = async () =>
        claimed.push((await post('/return-bonus/claim')).statusCode)

      await raceDuring({
        target: ioc.userRepository,
        method: 'findByIdOrThrowInTx',
        when: 'after',
        first: () => get('/auth/me'),
        rival: async () => {
          expect((await get('/auth/me')).json().returnChest).not.toBeNull()
          await claim()
        },
      })
      await claim()

      expect(claimed).toEqual([200, 404])
    })
  })

  describe('plafond d’équipes', () => {
    const create = (tag: string) =>
      post('/teams', { name: `Audit ${tag} ${player.username}` })

    it('créer des équipes en parallèle ne dépasse pas trois', async () => {
      const late = await raceDuring({
        target: ioc.postgresOrm,
        method: 'executeWithTransactionClient',
        when: 'before',
        first: () => create('tardive'),
        rival: async () => {
          for (const tag of ['un', 'deux', 'trois']) {
            expect((await create(tag)).statusCode).toBe(201)
          }
        },
      })
      expect(late.statusCode).toBe(403)
      expect(
        await prisma.teamMember.count({ where: { userId: player.id } }),
      ).toBe(3)
    })

    it('accepter une invitation en parallèle ne dépasse pas trois', async () => {
      const owner = await createPlayer(app)
      const team = await prisma.team.create({
        data: {
          name: `Hôte ${owner.username}`,
          slug: `hote-${owner.username}`,
          ownerId: owner.id,
          members: { create: { userId: owner.id, role: 'OWNER' } },
        },
      })
      const invitation = await prisma.invitation.create({
        data: {
          teamId: team.id,
          invitedById: owner.id,
          invitedUserId: player.id,
          expiresAt: new Date(Date.now() + DAY),
        },
      })
      const late = await raceDuring({
        target: ioc.postgresOrm,
        method: 'executeWithTransactionClient',
        when: 'before',
        first: () => post(`/invitations/${invitation.token}/accept`),
        rival: async () => {
          for (const tag of ['un', 'deux', 'trois']) {
            expect((await create(tag)).statusCode).toBe(201)
          }
        },
      })
      expect(late.statusCode).toBe(403)
      expect(
        await prisma.teamMember.count({ where: { userId: player.id } }),
      ).toBe(3)
    })

    it('une candidature acceptée en parallèle ne dépasse ni l’équipe pleine ni trois équipes', async () => {
      const owner = await createPlayer(app)
      const team = await prisma.team.create({
        data: {
          name: `Recrute ${owner.username}`,
          slug: `recrute-${owner.username}`,
          ownerId: owner.id,
          recruiting: true,
          members: { create: { userId: owner.id, role: 'OWNER' } },
        },
      })
      const request = await prisma.joinRequest.create({
        data: {
          teamId: team.id,
          userId: player.id,
          expiresAt: new Date(Date.now() + DAY),
        },
      })
      await expect(
        raceDuring({
          target: ioc.postgresOrm,
          method: 'executeWithTransactionClient',
          when: 'before',
          first: () => ioc.recruitmentDomain.accept(request.id, owner.id),
          rival: async () => {
            for (const tag of ['un', 'deux', 'trois']) {
              expect((await create(tag)).statusCode).toBe(201)
            }
          },
        }),
      ).rejects.toMatchObject({ output: { statusCode: 409 } })
      expect(
        await prisma.teamMember.count({ where: { userId: player.id } }),
      ).toBe(3)
    })
  })

  describe('énergie', () => {
    beforeAll(async () => {
      await ioc.configService.set('combat.sweepCost', 6)
      // Le lot de farm peut rendre de l'énergie, assez pour payer la seconde
      // dépense : figé sur « toujours une pièce ».
      await ioc.configService.set('loot.equipmentPct', 100)
      await ioc.configService.set('loot.dustPct', 0)
    })

    it('deux dépenses avec l’énergie d’une seule : une passe, une est refusée', async () => {
      for (let round = 0; round < 5; round++) {
        player = await createPlayer(app, {
          combatPoints: 6,
          lastCombatPointAt: new Date(),
        })
        const stage = await prisma.campaignStage.upsert({
          where: { chapter_index: { chapter: 1, index: 1 } },
          update: {},
          create: {
            chapter: 1,
            index: 1,
            labelFr: 'Audit',
            labelEn: 'Audit',
            order: 1,
            lootTable: {
              firstClear: { gold: 0, dust: 0, xp: 0 },
              farm: {
                gold: 10,
                dust: 0,
                xp: 0,
                equipmentDropChance: 0,
                equipmentWeights: {},
                cardChance: 0,
              },
            },
          },
        })
        await prisma.userCampaignProgress.create({
          data: { userId: player.id, highestChapter: 1, highestIndex: 1 },
        })
        const sweep = () =>
          post(`/campaign/stages/${stage.id}/sweep`, { runs: 1 })
        const res = await Promise.all([sweep(), sweep()])
        expect(statuses(res)).toEqual([200, 402])
        expect((await me()).combatPoints).toBe(0)
      }
    })
  })
})
