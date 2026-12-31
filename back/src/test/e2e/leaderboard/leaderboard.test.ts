import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { CAMPAIGN_TEAM_KEY } from '../../../main/domain/combat/combat-team-keys'
import { gridBaseStats } from '../../../main/domain/combat/grid/grid-card-stats'
import { gridUnitPower } from '../../../main/domain/combat/grid/grid-power'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'

describe('Leaderboard routes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string

  const suffix = Date.now()

  beforeAll(async () => {
    app = await buildTestApp()
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `lb${suffix}`,
        email: `lb${suffix}@test.com`,
        password: 'Password123!',
      },
    })
    const { postgresOrm } = (app as any).iocContainer
    await postgresOrm.prisma.user.update({
      where: { email: `lb${suffix}@test.com` },
      data: { emailVerifiedAt: new Date() },
    })
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: `lb${suffix}@test.com`, password: 'Password123!' },
    })
    cookies = loginRes.headers['set-cookie'] as string
  })

  afterAll(() => app.close())

  // ── COLLECTORS ──────────────────────────────────────────────────────────
  it('GET /leaderboard/collectors — top 10 + currentUserEntry shape', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/collectors',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(Array.isArray(body.entries)).toBe(true)
    // Le total couvre tous les classés, pas seulement le top renvoyé.
    expect(body.totalCount).toBeGreaterThanOrEqual(body.entries.length)
    expect(body.entries.length).toBeLessThanOrEqual(10)
    // currentUserEntry is null if user is in entries OR has no cards yet.
    expect(body).toHaveProperty('currentUserEntry')
    for (const e of body.entries) {
      expect(e).toMatchObject({
        rank: expect.any(Number),
        user: {
          id: expect.any(String),
          username: expect.any(String),
          level: expect.any(Number),
        },
        cardPercentage: expect.any(Number),
        variantPercentage: expect.any(Number),
        pulls: expect.any(Number),
        legendaries: expect.any(Number),
      })
    }
  })

  it('GET /leaderboard/collectors — 401 sans auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/collectors',
    })
    expect(res.statusCode).toBe(401)
  })

  // ── TEAMS ───────────────────────────────────────────────────────────────
  it('GET /leaderboard/teams — entries[], currentUserEntry, currentUserTeamId', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/teams',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(Array.isArray(body.entries)).toBe(true)
    // Le total couvre tous les classés, pas seulement le top renvoyé.
    expect(body.totalCount).toBeGreaterThanOrEqual(body.entries.length)
    expect(body).toHaveProperty('currentUserEntry')
    expect(body).toHaveProperty('currentUserTeamId')
    for (const e of body.entries) {
      expect(e).toMatchObject({
        rank: expect.any(Number),
        team: {
          id: expect.any(String),
          name: expect.any(String),
          slug: expect.any(String),
          memberCount: expect.any(Number),
        },
        cardPercentage: expect.any(Number),
        variantPercentage: expect.any(Number),
        pullsTotal: expect.any(Number),
      })
    }
  })

  it('GET /leaderboard/teams — 401 sans auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/teams',
    })
    expect(res.statusCode).toBe(401)
  })

  // ── COMBAT ──────────────────────────────────────────────────────────────
  it('GET /leaderboard/combat — entries[] et maxPalier', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/combat',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(Array.isArray(body.entries)).toBe(true)
    // Le total couvre tous les classés, pas seulement le top renvoyé.
    expect(body.totalCount).toBeGreaterThanOrEqual(body.entries.length)
    expect(body).toHaveProperty('currentUserEntry')
    for (const e of body.entries) {
      expect(e).toMatchObject({
        rank: expect.any(Number),
        user: {
          id: expect.any(String),
          username: expect.any(String),
          level: expect.any(Number),
        },
        palier: expect.any(Number),
        maxPalier: expect.any(Number),
        towers: ['FIRE', 'WATER', 'NATURE', 'EARTH'].map((element) => ({
          element,
          highestFloor: expect.any(Number),
          totalFloors: 25,
        })),
        combatPower: expect.any(Number),
        teamCards: expect.any(Array),
      })
      expect(e.palier).toBeGreaterThanOrEqual(0)
      expect(e.palier).toBeLessThanOrEqual(e.maxPalier)
      if (e.palier === 0) {
        expect(e.stage).toBeNull()
      } else {
        expect(e.stage).toMatch(/^\d+-\d+$/)
      }
    }
  })

  it('GET /leaderboard/combat — 401 sans auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/combat',
    })
    expect(res.statusCode).toBe(401)
  })

  // ── COMBAT : la table UserCombatTeam remplace User.combatTeam ───────────
  // Le classement range sur l'équipe de CAMPAGNE, jamais sur les autres
  // modes — c'est une décision assumée (voir leaderboard.repository.ts) et
  // elle doit être verrouillée par un test, pas seulement par la lecture du
  // code.
  describe('classement combat — bascule sur UserCombatTeam', () => {
    let campaignUserId: string
    let towerOnlyUserId: string
    let cookiesA: string

    beforeAll(async () => {
      const { postgresOrm } = (app as any).iocContainer

      const set = await postgresOrm.prisma.cardSet.create({
        data: { nameFr: `LbCombatSet${suffix}`, nameEn: `LbCombatSet${suffix}`, isActive: false },
      })
      const card = await postgresOrm.prisma.card.create({
        data: {
          nameFr: `LbCombatCard${suffix}`,
          nameEn: `LbCombatCard${suffix}`,
          rarity: 'RARE',
          dropWeight: 10,
          setId: set.id,
          // Carte du roster : sa puissance vient de ses stats de grille.
          code: 'CEN-027',
        },
      })

      // Joueur A : équipe de CAMPAGNE posée via la route par clé.
      const emailA = `lbcombat-a${suffix}@test.com`
      const regA = await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          username: `lbcombata${suffix}`,
          email: emailA,
          password: 'Password123!',
        },
      })
      expect(regA.statusCode).toBe(201)
      const userA = await postgresOrm.prisma.user.update({
        where: { email: emailA },
        data: { emailVerifiedAt: new Date() },
      })
      campaignUserId = userA.id
      const ucA = await postgresOrm.prisma.userCard.create({
        data: {
          userId: userA.id,
          cardId: card.id,
          quantity: 1,
          level: 1,
          palier: 1,
        },
      })
      const loginA = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email: emailA, password: 'Password123!' },
      })
      cookiesA = loginA.headers['set-cookie'] as string
      await setCombatTeam(app, cookiesA, CAMPAIGN_TEAM_KEY, [ucA.id])

      // Joueur B : équipe posée UNIQUEMENT sur la tour de Braise, jamais sur
      // la campagne — écrite directement en base pour ne pas dépendre de la
      // route (Task 6, qui met la tour derrière un contrat différent).
      const emailB = `lbcombat-b${suffix}@test.com`
      const userB = await postgresOrm.prisma.user.create({
        data: {
          email: emailB,
          username: `lbcombatb${suffix}`,
          emailVerifiedAt: new Date(),
        },
      })
      towerOnlyUserId = userB.id
      const ucB = await postgresOrm.prisma.userCard.create({
        data: {
          userId: userB.id,
          cardId: card.id,
          quantity: 1,
          level: 1,
          palier: 1,
        },
      })
      await postgresOrm.prisma.userCombatTeam.create({
        data: { userId: userB.id, key: 'tower:FIRE', userCardIds: [ucB.id] },
      })
    })

    it('donne les étages de chaque tour et l’équipe de campagne', async () => {
      await app.iocContainer.postgresOrm.prisma.userTowerProgress.createMany({
        data: [
          { userId: campaignUserId, element: 'FIRE', highestFloor: 12 },
          { userId: campaignUserId, element: 'WATER', highestFloor: 5 },
        ],
      })
      const res = await app.inject({
        method: 'GET',
        url: '/leaderboard/combat',
        headers: { cookie: cookiesA },
      })
      type Entry = {
        user: { id: string }
        towers: { element: string; highestFloor: number }[]
        teamCards: { name: string; rarity: string; level: number }[]
      }
      const body = res.json() as {
        entries: Entry[]
        currentUserEntry: Entry | null
      }
      const entry =
        body.entries.find((e) => e.user.id === campaignUserId) ??
        body.currentUserEntry
      expect(entry?.towers.map((t) => [t.element, t.highestFloor])).toEqual([
        ['FIRE', 12],
        ['WATER', 5],
        ['NATURE', 0],
        ['EARTH', 0],
      ])
      expect(entry?.teamCards).toEqual([
        expect.objectContaining({
          name: `LbCombatCard${suffix}`,
          rarity: 'RARE',
          variant: 'NORMAL',
          level: 1,
          imageUrl: null,
        }),
      ])
    })

    it('un joueur avec une equipe de CAMPAGNE est classé à la puissance de grille de ses cartes', async () => {
      // Demandé par le joueur lui-même : classé hors de la première page, il
      // se retrouve dans `currentUserEntry`.
      const res = await app.inject({
        method: 'GET',
        url: '/leaderboard/combat',
        headers: { cookie: cookiesA },
      })
      expect(res.statusCode).toBe(200)
      type Entry = { user: { id: string }; combatPower: number }
      const body = res.json() as {
        entries: Entry[]
        currentUserEntry: Entry | null
      }
      const entry =
        body.entries.find((e) => e.user.id === campaignUserId) ??
        body.currentUserEntry
      expect(entry?.user.id).toBe(campaignUserId)
      // CEN-027 : rare, Combattant, niveau 1, sans équipement.
      expect(entry?.combatPower).toBe(
        gridUnitPower({
          ...gridBaseStats('RARE', 'FIGHTER'),
          critRate: 5,
          critDmg: 150,
          armorPen: 0,
          lifesteal: 0,
        }),
      )
    })

    it("un joueur avec SEULEMENT une equipe de tour n'apparait PAS au classement (la campagne fait foi)", async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/leaderboard/combat',
        headers: { cookie: cookies },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json() as { entries: Array<{ user: { id: string } }> }
      expect(
        body.entries.find((e) => e.user.id === towerOnlyUserId),
      ).toBeUndefined()
    })
  })

  // ── PAGINATION ──────────────────────────────────────────────────────────
  // La base est partagée avec les autres fichiers e2e : on ne connaît pas le
  // total, on vérifie donc des invariants qui tiennent quel qu'il soit.
  describe('pagination', () => {
    type Page = {
      entries: Array<{ rank: number; user: { id: string } }>
      currentUserEntry: { rank: number; user: { id: string } } | null
      totalCount: number
      page: number
      pageSize: number
    }
    let myUserId: string

    const fetchPage = async (path: string, page: number) => {
      const res = await app.inject({
        method: 'GET',
        url: `${path}?page=${page}`,
        headers: { cookie: cookies },
      })
      expect(res.statusCode).toBe(200)
      return res.json() as Page
    }

    beforeAll(async () => {
      const { postgresOrm } = (app as any).iocContainer
      const me = await postgresOrm.prisma.user.findUniqueOrThrow({
        where: { email: `lb${suffix}@test.com` },
      })
      myUserId = me.id
      const set = await postgresOrm.prisma.cardSet.create({
        data: { nameFr: `LbPageSet${suffix}`, nameEn: `LbPageSet${suffix}`, isActive: false },
      })
      const card = await postgresOrm.prisma.card.create({
        data: {
          nameFr: `LbPageCard${suffix}`,
          nameEn: `LbPageCard${suffix}`,
          rarity: 'COMMON',
          dropWeight: 10,
          setId: set.id,
        },
      })
      // Douze collectionneurs STRICTEMENT à égalité avec moi (une carte, une
      // variante) : de quoi remplir plus d'une page, et forcer le départage.
      const tied = await Promise.all(
        Array.from({ length: 12 }, (_, i) =>
          postgresOrm.prisma.user.create({
            data: {
              email: `lbpage${i}-${suffix}@test.com`,
              username: `lbpage${i}${suffix}`,
              emailVerifiedAt: new Date(),
            },
          }),
        ),
      )
      await postgresOrm.prisma.userCard.createMany({
        data: [myUserId, ...tied.map((u: { id: string }) => u.id)].map(
          (userId) => ({ userId, cardId: card.id, quantity: 1 }),
        ),
      })
    })

    it('collectionneurs : les pages couvrent tout le classement, sans doublon ni trou', async () => {
      const first = await fetchPage('/leaderboard/collectors', 1)
      expect(first.totalCount).toBeGreaterThan(first.pageSize)
      const pages = Math.ceil(first.totalCount / first.pageSize)
      const seen: Page['entries'] = []
      for (let p = 1; p <= pages; p++) {
        const body = await fetchPage('/leaderboard/collectors', p)
        expect(body.page).toBe(p)
        seen.push(...body.entries)
      }
      expect(seen.map((e) => e.rank)).toEqual(
        Array.from({ length: first.totalCount }, (_, i) => i + 1),
      )
      expect(new Set(seen.map((e) => e.user.id)).size).toBe(first.totalCount)

      // Hors de la page demandée, mon rang (calculé à part) doit tomber
      // exactement là où le parcours des pages m'a trouvé — égalités comprises.
      const myRank = seen.find((e) => e.user.id === myUserId)?.rank
      expect(myRank).toBeDefined()
      const otherPage = Math.ceil((myRank as number) / first.pageSize) === 1 ? 2 : 1
      const other = await fetchPage('/leaderboard/collectors', otherPage)
      expect(other.currentUserEntry?.rank).toBe(myRank)
    })

    it.each([
      '/leaderboard/collectors',
      '/leaderboard/teams',
      '/leaderboard/combat',
    ])('%s — page au-delà du total : liste vide, total inchangé', async (path) => {
      const first = await fetchPage(path, 1)
      const far = await fetchPage(path, 9999)
      expect(far.entries).toEqual([])
      expect(far.totalCount).toBe(first.totalCount)
    })

    describe('répartition et filtre par prestige', () => {
      type Tiered = Page & {
        entries: Array<{ rank: number; user: { id: string; prestigeRank: number } }>
        prestigeTiers: Array<{ prestigeRank: number; count: number }>
      }
      const fetchTiered = async (path: string, query: string) => {
        const res = await app.inject({
          method: 'GET',
          url: `${path}?${query}`,
          headers: { cookie: cookies },
        })
        expect(res.statusCode).toBe(200)
        return res.json() as Tiered
      }
      const fetchAll = async (path: string, query: string) => {
        const first = await fetchTiered(path, `page=1&${query}`)
        const all = [...first.entries]
        const pages = Math.ceil(first.totalCount / first.pageSize)
        for (let p = 2; p <= pages; p++) {
          all.push(...(await fetchTiered(path, `page=${p}&${query}`)).entries)
        }
        return { first, all }
      }

      beforeAll(async () => {
        // Trois des collectionneurs à égalité passent prestige 2 : ils doivent
        // former une tranche à part, en tête du classement « prestige ».
        const { postgresOrm } = (app as any).iocContainer
        await postgresOrm.prisma.user.updateMany({
          where: { username: { in: [0, 1, 2].map((i) => `lbpage${i}${suffix}`) } },
          data: { prestigeRank: 2 },
        })
      })

      it.each(['/leaderboard/collectors', '/leaderboard/combat'])(
        '%s — la répartition couvre tout le classement, du plus haut prestige au plus bas',
        async (path) => {
          const body = await fetchTiered(path, 'page=1')
          const sum = body.prestigeTiers.reduce((n, t) => n + t.count, 0)
          expect(sum).toBe(body.totalCount)
          const ranks = body.prestigeTiers.map((t) => t.prestigeRank)
          expect(ranks).toEqual([...ranks].sort((a, b) => b - a))
        },
      )

      it.each(['/leaderboard/collectors', '/leaderboard/combat'])(
        '%s — un rang filtré est la même tranche que dans le classement « prestige », rangs compris',
        async (path) => {
          const { all: full, first } = await fetchAll(path, 'sort=prestige')
          for (const tier of first.prestigeTiers) {
            const { all: slice, first: f } = await fetchAll(
              path,
              `prestige=${tier.prestigeRank}`,
            )
            expect(f.totalCount).toBe(tier.count)
            const expected = full.filter(
              (e) => e.user.prestigeRank === tier.prestigeRank,
            )
            expect(slice.map((e) => [e.user.id, e.rank])).toEqual(
              expected.map((e) => [e.user.id, e.rank]),
            )
          }
        },
      )

      it("filtré sur un autre prestige que le mien, je n'ai pas de barre « toi »", async () => {
        const body = await fetchTiered('/leaderboard/collectors', 'prestige=2')
        expect(body.entries.some((e) => e.user.id === myUserId)).toBe(false)
        expect(body.currentUserEntry).toBeNull()
      })

      it.each(['-1', 'abc'])('prestige=%s — 400', async (prestige) => {
        const res = await app.inject({
          method: 'GET',
          url: `/leaderboard/collectors?prestige=${prestige}`,
          headers: { cookie: cookies },
        })
        expect(res.statusCode).toBe(400)
      })
    })

    it.each(['0', '-1', 'abc'])('page=%s — 400', async (page) => {
      const res = await app.inject({
        method: 'GET',
        url: `/leaderboard/collectors?page=${page}`,
        headers: { cookie: cookies },
      })
      expect(res.statusCode).toBe(400)
    })
  })

  // ── OLD ENDPOINT IS GONE ────────────────────────────────────────────────
  it('GET /leaderboard — 404 (old endpoint removed)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(404)
  })

  // ── QUESTS (moved to /quests router, new shape) ─────────────────────────
  it('GET /quests — retourne { weekly, weeklyBonus, oneshot }', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/quests',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(Array.isArray(body.weekly)).toBe(true)
    expect(Array.isArray(body.oneshot)).toBe(true)
    expect(body.weeklyBonus).toHaveProperty('completed')
    expect(body.weeklyBonus).toHaveProperty('reward')
  })

  it('GET /quests — 401 sans auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/quests' })
    expect(res.statusCode).toBe(401)
  })
})
