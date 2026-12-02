import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { weeklyModifiers } from '../../../main/domain/campaign/weekly-challenge-rules'
import { CAMPAIGN_TEAM_KEY } from '../../../main/domain/combat/combat-team-keys'
import { raidWeekKey } from '../../../main/domain/raid/raid-rules'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'
import { randomTestIpv6 } from '../../helpers/guest'

describe('défi de la semaine', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  const suffix = Date.now()
  let seq = 0
  // Chapitre réservé à ce fichier ; son niveau 1 tombe devant cinq cartes
  // de niveau 70, quels que soient les modificateurs de la semaine.
  const chapter = 4
  let stageId = ''
  const cardIds: string[] = []

  async function registerUser() {
    seq++
    const name = `wkc${seq}x${suffix}`
    const email = `${name}@test.com`
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: { username: name, email, password: 'Password123!' },
    })
    const user = await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    })
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload: { email, password: 'Password123!' },
    })
    return {
      id: user.id as string,
      cookie: login.headers['set-cookie'] as unknown as string,
    }
  }

  async function registerFighter() {
    const u = await registerUser()
    await prisma.userCampaignProgress.create({
      data: { userId: u.id, highestChapter: chapter, highestIndex: 1 },
    })
    const owned = []
    for (const cardId of cardIds) {
      owned.push(
        await prisma.userCard.create({
          data: { userId: u.id, cardId, quantity: 1, level: 70, palier: 7 },
        }),
      )
    }
    await setCombatTeam(
      app,
      u.cookie,
      CAMPAIGN_TEAM_KEY,
      owned.map((uc) => uc.id),
    )
    return u
  }

  const view = (cookie: string) =>
    app.inject({
      method: 'GET',
      url: '/campaign/weekly-challenge',
      headers: { cookie },
    })
  const fight = (cookie: string) =>
    app.inject({
      method: 'POST',
      url: '/campaign/weekly-challenge/battle',
      headers: { cookie },
    })
  const astral = async (userId: string) =>
    (
      await prisma.userCapsule.findUnique({
        where: { userId_type: { userId, type: 'ASTRAL' } },
      })
    )?.quantity ?? 0

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma
    const mine = { chapter }
    const stale = (
      await prisma.campaignStage.findMany({ where: mine, select: { id: true } })
    ).map((row: { id: string }) => row.id)
    await prisma.wanderingMonster.deleteMany({ where: { stageId: { in: stale } } })
    await prisma.battleResult.deleteMany({ where: { stageId: { in: stale } } })
    await prisma.campaignStage.deleteMany({ where: mine })
    const farm = {
      gold: 1,
      dust: 1,
      xp: 1,
      equipmentDropChance: 0,
      equipmentWeights: {},
      cardChance: 0,
    }
    stageId = (
      await prisma.campaignStage.create({
        data: {
          chapter,
          index: 1,
          labelFr: `${chapter}-1`,
          labelEn: `${chapter}-1`,
          isBoss: false,
          order: chapter * 100 + 1,
          lootTable: { firstClear: { gold: 1, dust: 1, xp: 1 }, farm },
        },
      })
    ).id
    const set = await prisma.cardSet.create({
      data: { nameFr: `WkcSet${suffix}`, nameEn: `WkcSet${suffix}`, isActive: true },
    })
    for (const code of ['DEM-032', 'ANG-030', 'DRE-033', 'ELF-034', 'DRY-034']) {
      const card = await prisma.card.create({
        data: {
          nameFr: `WkcCard${code}${suffix}`,
          nameEn: `WkcCard${code}${suffix}`,
          rarity: 'COMMON',
          code,
          dropWeight: 1,
          setId: set.id,
        },
      })
      cardIds.push(card.id)
    }
  })

  afterAll(async () => {
    await app.close()
  })

  it('sans niveau battu : pas de défi, combat refusé', async () => {
    const u = await registerUser()
    const res = await view(u.cookie)
    expect(res.statusCode).toBe(200)
    expect(res.json().challenge).toBeNull()
    expect((await fight(u.cookie)).statusCode).toBe(403)
  })

  it('le défi de la semaine : niveau le plus avancé, modificateurs communs', async () => {
    const u = await registerFighter()
    const { challenge } = (await view(u.cookie)).json()
    expect(challenge.stageId).toBe(stageId)
    expect(challenge.modifiers).toEqual(weeklyModifiers(raidWeekKey(new Date())))
    expect(challenge.cleared).toBeNull()
    expect(challenge.reward).toEqual({ capsules: 3, flawlessBonus: 2 })
  })

  it('la première victoire paie une fois, même sur deux combats simultanés', async () => {
    const u = await registerFighter()
    const results = (await Promise.all([fight(u.cookie), fight(u.cookie)])).map(
      (r) => {
        expect(r.statusCode).toBe(200)
        return r.json()
      },
    )
    expect(results.every((r) => r.won)).toBe(true)
    const paid = results.filter((r) => r.reward !== null)
    expect(paid).toHaveLength(1)
    const capsules = paid[0].reward.capsules
    expect(capsules).toBe(paid[0].flawless ? 5 : 3)
    expect(await astral(u.id)).toBe(capsules)

    const again = (await fight(u.cookie)).json()
    expect(again.won).toBe(true)
    expect(again.reward).toBeNull()
    expect(await astral(u.id)).toBe(capsules)

    const { challenge } = (await view(u.cookie)).json()
    expect(challenge.cleared).toEqual({ flawless: paid[0].flawless, capsules })
  })
})
