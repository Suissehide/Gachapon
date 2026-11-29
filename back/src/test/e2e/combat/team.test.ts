import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { gridBaseStats } from '../../../main/domain/combat/grid/grid-card-stats'
import { buildTestApp } from '../../helpers/build-test-app'

describe('Combat team routes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userCard1Id: string
  let userCard2Id: string
  let otherUserCardId: string

  const suffix = Date.now()
  const email = `team${suffix}@test.com`
  const password = 'Password123!'
  const username = `teamuser${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    const { postgresOrm } = (app as any).iocContainer

    const set = await postgresOrm.prisma.cardSet.create({
      data: { nameFr: `TeamSet${suffix}`, nameEn: `TeamSet${suffix}`, isActive: false },
    })
    const card1 = await postgresOrm.prisma.card.create({
      data: {
        nameFr: `TeamCard1${suffix}`,
        nameEn: `TeamCard1${suffix}`,
        rarity: 'RARE',
        // Carte du roster (rare, Mage) : l'aperçu montre ses stats de grille.
        code: 'DEM-022',
        dropWeight: 10,
        setId: set.id,
        baseHp: 200,
        baseAtk: 20,
        baseDef: 10,
        baseSpd: 100,
      },
    })
    const card2 = await postgresOrm.prisma.card.create({
      data: {
        nameFr: `TeamCard2${suffix}`,
        nameEn: `TeamCard2${suffix}`,
        rarity: 'EPIC',
        dropWeight: 5,
        setId: set.id,
        baseHp: 320,
        baseAtk: 32,
        baseDef: 16,
        baseSpd: 105,
        passiveKey: 'BANNER',
      },
    })

    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password },
    })
    expect(reg.statusCode).toBe(201)
    const user = await postgresOrm.prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    })

    const uc1 = await postgresOrm.prisma.userCard.create({
      data: {
        userId: user.id,
        cardId: card1.id,
        quantity: 1,
        level: 1,
        palier: 1,
      },
    })
    const uc2 = await postgresOrm.prisma.userCard.create({
      data: {
        userId: user.id,
        cardId: card2.id,
        finishes: ['HOLOGRAPHIC'],
        displayedFinish: 'HOLOGRAPHIC',
        quantity: 1,
        level: 5,
        palier: 2,
      },
    })
    userCard1Id = uc1.id
    userCard2Id = uc2.id

    // Other user
    const other = await postgresOrm.prisma.user.create({
      data: {
        email: `team-other${suffix}@test.com`,
        username: `team-other${suffix}`,
        emailVerifiedAt: new Date(),
      },
    })
    const otherUc = await postgresOrm.prisma.userCard.create({
      data: {
        userId: other.id,
        cardId: card1.id,
        quantity: 1,
        level: 1,
        palier: 1,
      },
    })
    otherUserCardId = otherUc.id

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

  it('GET /combat/teams/:key — empty by default', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ team: [], inherited: false })
  })

  it('PUT /combat/teams/:key — sets 2 owned cards and returns full team with stats', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { userCardIds: [userCard1Id, userCard2Id] },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      team: {
        userCardId: string
        stats: { hp: number; atk: number }
        archetype: string
      }[]
    }
    expect(body.team).toHaveLength(2)
    // La carte du roster a l'archétype du roster ; l'autre, sans code, garde
    // celui de la base.
    expect(body.team.map((u) => u.archetype)).toEqual(['MAGE', 'BALANCED'])
    for (const unit of body.team) {
      // Ni passif ni ultime d'archétype : le combat de grille n'en a pas.
      for (const gone of [
        'passiveKey',
        'passiveLabel',
        'ultimateLabel',
        'ultimateDescription',
      ]) {
        expect(unit).not.toHaveProperty(gone)
      }
    }
    expect(body.team[0].userCardId).toBe(userCard1Id)
    expect(body.team[1].userCardId).toBe(userCard2Id)
    // Rare, Mage, niveau 1, palier 1 : les stats de base de grille.
    const base = gridBaseStats('RARE', 'MAGE')
    expect(body.team[0].stats.hp).toBe(base.hp)
    expect(body.team[0].stats.atk).toBe(base.atk)
    // Sans code de roster, la carte garde les stats de sa ligne en base :
    // épique niveau 5, palier 2, holographique.
    expect(body.team[1].stats.hp).toBeGreaterThan(550)
  })

  it('GET /combat/teams/:key — returns the team set in the previous test', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as { team: { userCardId: string }[] }
    expect(body.team.map((u) => u.userCardId)).toEqual([
      userCard1Id,
      userCard2Id,
    ])
  })

  it('PUT /combat/teams/:key — refuses empty array', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { userCardIds: [] },
    })
    expect(res.statusCode).toBe(400)
  })

  it('PUT /combat/teams/:key — refuse plus de 5 cartes', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: {
        userCardIds: Array.from({ length: 6 }, () => userCard1Id),
      },
    })
    expect(res.statusCode).toBe(400)
  })

  it('PUT /combat/teams/:key — accepte 5 cartes et 5 cases', async () => {
    const prisma = app.iocContainer.postgresOrm.prisma
    const owner = await prisma.userCard.findUniqueOrThrow({
      where: { id: userCard1Id },
    })
    const first = await prisma.card.findUniqueOrThrow({
      where: { id: owner.cardId },
    })
    // La base de test ne porte que les cartes que ce fichier crée.
    const cards = await Promise.all(
      [1, 2, 3, 4].map((n) =>
        prisma.card.create({
          data: {
            setId: first.setId,
            nameFr: `Renfort ${n} ${suffix}`,
            nameEn: `Backup ${n} ${suffix}`,
            rarity: 'COMMON',
          },
        }),
      ),
    )
    const extra = await Promise.all(
      cards.map((card) =>
        prisma.userCard.create({
          data: { userId: owner.userId, cardId: card.id },
        }),
      ),
    )
    const userCardIds = [userCard1Id, ...extra.map((uc) => uc.id)]
    const cells = [
      { q: -1, r: 0 },
      { q: -1, r: 1 },
      { q: -2, r: 0 },
      { q: -2, r: 1 },
      { q: -3, r: 1 },
    ]
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/raid',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { userCardIds, cells },
    })
    expect(res.statusCode).toBe(200)
    const team = (res.json() as { team: { cell: unknown }[] }).team
    expect(team).toHaveLength(5)
    expect(team.map((u) => u.cell)).toEqual(cells)
  })

  it('PUT /combat/teams/:key — refuses duplicates', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { userCardIds: [userCard1Id, userCard1Id] },
    })
    expect(res.statusCode).toBe(400)
  })

  it("PUT /combat/teams/:key — refuses other user's card", async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { userCardIds: [otherUserCardId] },
    })
    expect(res.statusCode).toBe(400)
  })

  describe('placement', () => {
    type Placed = { team: { userCardId: string; cell: { q: number; r: number } }[] }
    const put = (payload: unknown) =>
      app.inject({
        method: 'PUT',
        url: '/combat/teams/campaign',
        headers: { cookie: cookies, 'content-type': 'application/json' },
        payload: payload as object,
      })
    const row = () =>
      app.iocContainer.postgresOrm.prisma.userCombatTeam.findFirstOrThrow({
        where: { userCardIds: { has: userCard1Id }, key: 'campaign' },
      })
    const cells = [
      { q: -2, r: 0 },
      { q: -1, r: 1 },
    ]

    it('sans placement envoyé, rend le placement par défaut et n’enregistre rien', async () => {
      const res = await put({ userCardIds: [userCard1Id, userCard2Id] })
      expect(res.statusCode).toBe(200)
      const got = (res.json() as Placed).team.map((u) => u.cell)
      expect(got).toHaveLength(2)
      expect(got.every((c) => c.q < 0)).toBe(true)
      expect(new Set(got.map((c) => `${c.q},${c.r}`)).size).toBe(2)
      expect((await row()).cells).toBeNull()
    })

    it('enregistre un placement valide et le rend, au PUT comme au GET', async () => {
      const res = await put({ userCardIds: [userCard1Id, userCard2Id], cells })
      expect(res.statusCode).toBe(200)
      expect((res.json() as Placed).team.map((u) => u.cell)).toEqual(cells)
      expect((await row()).cells).toEqual(cells)
      const get = await app.inject({
        method: 'GET',
        url: '/combat/teams/campaign',
        headers: { cookie: cookies },
      })
      expect((get.json() as Placed).team.map((u) => u.cell)).toEqual(cells)
    })

    it.each([
      ['mauvaise longueur', [{ q: -1, r: 0 }]],
      ['case du camp adverse', [{ q: 1, r: 0 }, { q: -1, r: 0 }]],
      ['case en double', [{ q: -1, r: 0 }, { q: -1, r: 0 }]],
    ])('refuse un placement : %s', async (_name, bad) => {
      const res = await put({
        userCardIds: [userCard1Id, userCard2Id],
        cells: bad,
      })
      expect(res.statusCode).toBe(400)
      expect((await row()).cells).toEqual(cells)
    })

    it('un placement corrompu en base ne casse pas la lecture', async () => {
      const saved = await row()
      await app.iocContainer.postgresOrm.prisma.userCombatTeam.update({
        where: { id: saved.id },
        data: { cells: [{ q: -1, r: 0 }] },
      })
      const get = await app.inject({
        method: 'GET',
        url: '/combat/teams/campaign',
        headers: { cookie: cookies },
      })
      expect(get.statusCode).toBe(200)
      expect((get.json() as Placed).team).toHaveLength(2)
    })

    it('changer les cartes sans placement efface le placement enregistré', async () => {
      await put({ userCardIds: [userCard1Id, userCard2Id], cells })
      const res = await put({ userCardIds: [userCard2Id, userCard1Id] })
      expect(res.statusCode).toBe(200)
      expect((await row()).cells).toBeNull()
    })
  })
})
