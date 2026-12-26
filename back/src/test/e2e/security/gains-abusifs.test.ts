import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals'

import { RAID_TIERS } from '../../../main/domain/content/raid.definitions'
import {
  raidElementForWeek,
  raidWeekKey,
} from '../../../main/domain/raid/raid-rules'
import { buildTestApp } from '../../helpers/build-test-app'
import { testCardCode } from '../../helpers/card-code'
import { setCombatTeam } from '../../helpers/combat-team-fixture'
import { createPlayer } from '../../helpers/session'

const HOUR = 60 * 60 * 1000

/**
 * Audit anti-triche : des boucles faites de requêtes valides, une par une,
 * qui rapportaient sans rien coûter.
 */
describe('Gains abusifs', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let ioc: any
  let commonCardId: string
  let fighterCardId: string

  const post = (cookie: string, url: string, payload?: object) =>
    app.inject({
      method: 'POST',
      url,
      headers: { cookie },
      ...(payload ? { payload } : {}),
    })
  const userOf = (id: string) =>
    prisma.user.findUniqueOrThrow({ where: { id } })

  beforeAll(async () => {
    app = await buildTestApp()
    ioc = (app as any).iocContainer
    prisma = ioc.postgresOrm.prisma

    const set = await prisma.cardSet.create({
      data: { nameFr: 'Abus', nameEn: 'Abuse', isActive: true },
    })
    // 90 communes pour 10 rares : la même cote que bets.test.ts.
    for (const [rarity, dropWeight] of [
      ['COMMON', 90],
      ['RARE', 10],
    ] as const) {
      const card = await prisma.card.create({
        data: {
          code: testCardCode(),
          nameFr: `Abus ${rarity}`,
          nameEn: `Abuse ${rarity}`,
          rarity,
          element: 'FIRE',
          dropWeight,
          setId: set.id,
        },
      })
      if (rarity === 'COMMON') {
        commonCardId = card.id
      }
    }
    const reserve = await prisma.cardSet.create({
      data: { nameFr: 'Raid', nameEn: 'Raid', isActive: false },
    })
    fighterCardId = (
      await prisma.card.create({
        data: {
          code: 'DRE-033',
          nameFr: 'Combattant',
          nameEn: 'Fighter',
          rarity: 'LEGENDARY',
          dropWeight: 1,
          setId: reserve.id,
        },
      })
    ).id
  })

  afterAll(async () => {
    await app.close()
  })

  describe('tirage gratuit sans jeton', () => {
    const withFreePull = async (userId: string, run: () => Promise<void>) => {
      const real = await ioc.skillTreeRepository.getEffectsForUser(userId)
      const spy = jest
        .spyOn(ioc.skillTreeRepository, 'getEffectsForUser')
        .mockResolvedValue({ ...real, freePullChance: 100 } as never)
      try {
        await run()
      } finally {
        spy.mockRestore()
      }
    }

    it('à 0 jeton, la chance de tirage gratuit ne se tente pas', async () => {
      const player = await createPlayer(app, { tokens: 0 })
      await withFreePull(player.id, async () => {
        expect((await post(player.cookie, '/pulls')).statusCode).toBe(402)
        expect(
          (await post(player.cookie, '/pulls/batch', { count: 1 })).statusCode,
        ).toBe(402)
      })
      expect(
        await prisma.gachaPull.count({ where: { userId: player.id } }),
      ).toBe(0)
    })

    it('un lot demande tous ses jetons, puis rend ceux des tirages gratuits', async () => {
      const player = await createPlayer(app, { tokens: 3 })
      await withFreePull(player.id, async () => {
        expect(
          (await post(player.cookie, '/pulls/batch', { count: 4 })).statusCode,
        ).toBe(402)
        const res = await post(player.cookie, '/pulls/batch', { count: 3 })
        expect(res.statusCode).toBe(201)
        expect(res.json().tokensRemaining).toBe(3)
      })
    })

    it('sans capsule en stock, la chance ne se tente pas non plus', async () => {
      const player = await createPlayer(app)
      await prisma.userCapsule.create({
        data: { userId: player.id, type: 'FIRE', quantity: 0 },
      })
      await withFreePull(player.id, async () => {
        const res = await post(player.cookie, '/pulls/capsules/FIRE', {
          count: 1,
        })
        expect(res.statusCode).toBe(402)
      })
    })
  })

  describe('raid', () => {
    it('créer, attaquer, dissoudre en boucle ne rapporte pas plus que trois équipes', async () => {
      const element = raidElementForWeek(raidWeekKey(new Date()))
      await prisma.raidBoss.upsert({
        where: { element },
        create: {
          element,
          nameFr: 'Boss',
          nameEn: 'Boss',
          appearance: 'monsters/bosses/BOSS-010',
        },
        update: {},
      })
      for (const tier of RAID_TIERS) {
        const known = await prisma.raidTier.findUnique({
          where: { pct_level: { pct: tier.pct, level: 0 } },
        })
        if (!known) {
          const reward = await prisma.reward.create({ data: { gold: 1 } })
          await prisma.raidTier.create({
            data: { pct: tier.pct, rewardId: reward.id },
          })
        }
      }
      await ioc.configService.set('raid.baseHpPerMember', 100_000_000)

      const player = await createPlayer(app)
      const fighter = await prisma.userCard.create({
        data: { userId: player.id, cardId: fighterCardId, quantity: 1 },
      })
      await setCombatTeam(app, player.cookie, 'raid', [fighter.id])
      const cfg = await ioc.configService.getMany(
        'raid.attacksPerDay',
        'raid.attackGold',
        'raid.attackDust',
        'teamPerk.raid.perRank',
        'teamPerk.raid.maxRank',
      )
      const perTeam =
        cfg['raid.attacksPerDay'] +
        Math.floor(cfg['teamPerk.raid.perRank'] * cfg['teamPerk.raid.maxRank'])
      const cap = 3 * perTeam

      const rounds = cap
      for (let round = 0; round < rounds; round++) {
        const team = await post(player.cookie, '/teams', {
          name: `Boucle ${round} ${player.username}`,
        })
        expect(team.statusCode).toBe(201)
        const { id } = team.json()
        for (let hit = 0; hit < cfg['raid.attacksPerDay']; hit++) {
          const res = await post(player.cookie, `/teams/${id}/raid/attack`)
          expect(res.statusCode).toBe(200)
        }
        const gone = await app.inject({
          method: 'DELETE',
          url: `/teams/${id}`,
          headers: { cookie: player.cookie },
        })
        expect(gone.statusCode).toBe(204)
      }

      const after = await userOf(player.id)
      expect(after.gold).toBe(cap * cfg['raid.attackGold'])
      expect(after.dust).toBe(cap * cfg['raid.attackDust'])
    }, 60_000)
  })

  describe('paris', () => {
    /** Marché échu : A tient le « oui », C a mis 2000 sur le « non ». */
    async function expiredMarket(pulls: number) {
      const [opener, target, accomplice] = await Promise.all([
        createPlayer(app),
        createPlayer(app),
        createPlayer(app),
      ])
      const team = await prisma.team.create({
        data: {
          name: `Paris ${opener.username}`,
          slug: `paris-${opener.username}`,
          ownerId: opener.id,
          members: {
            create: [opener, target, accomplice].map((p) => ({ userId: p.id })),
          },
        },
      })
      const createdAt = new Date(Date.now() - 72 * HOUR)
      const bet = await prisma.bet.create({
        data: {
          teamId: team.id,
          bettorId: opener.id,
          targetId: target.id,
          minRarity: 'RARE',
          pullWindow: 10,
          probability: 1 - 0.9 ** 10,
          entries: {
            create: [
              { userId: opener.id, side: 'YES', stake: 50 },
              { userId: accomplice.id, side: 'NO', stake: 2000 },
            ],
          },
          createdAt,
          deadlineAt: new Date(Date.now() - HOUR),
        },
      })
      for (let i = 0; i < pulls; i++) {
        await prisma.gachaPull.create({
          data: {
            userId: target.id,
            cardId: commonCardId,
            pulledAt: new Date(createdAt.getTime() + HOUR + i),
          },
        })
      }
      await ioc.betDomain.settleBet(bet.id)
      expect(
        (await prisma.bet.findUniqueOrThrow({ where: { id: bet.id } })).status,
      ).toBe('LOST')
      return (await userOf(accomplice.id)).dust
    }

    it('une cible complice qui s’arrête après un tirage ne fait pas payer la fenêtre entière', async () => {
      // P(« non » sur un tirage) = 0,9 : la cote honnête est 1,00, pas 2,58.
      expect(await expiredMarket(1)).toBe(2000)
    })

    it('la cote du « non » suit le nombre de tirages réellement faits', async () => {
      // 0,9 / 0,9^5 = 1,52.
      expect(await expiredMarket(5)).toBe(3040)
    })

    it('la fenêtre complète paie toujours la cote annoncée', async () => {
      expect(await expiredMarket(10)).toBe(5160)
    })
  })
})
