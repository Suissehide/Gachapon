import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'

describe('GET /leaderboard/prestige', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  const suffix = Date.now()
  const ids: Record<string, string> = {}
  const cookies: Record<string, string> = {}

  // Rangs très hauts : restent en page 1 même avec d'autres joueurs en base.
  const SPEC = {
    a: { prestigeRank: 9_000_002, level: 10 },
    b: { prestigeRank: 9_000_001, level: 90 },
    c: { prestigeRank: 9_000_001, level: 40 },
    d: { prestigeRank: 0, level: 100 },
  }

  beforeAll(async () => {
    app = await buildTestApp()
    const { prisma } = (app as any).iocContainer.postgresOrm
    for (const [key, data] of Object.entries(SPEC)) {
      const email = `pl${key}${suffix}@test.com`
      await app.inject({
        method: 'POST',
        url: '/auth/register',
        payload: {
          username: `pl${key}${suffix}`,
          email,
          password: 'Password123!',
        },
      })
      const user = await prisma.user.update({
        where: { email },
        data: { emailVerifiedAt: new Date(), ...data },
      })
      ids[key] = user.id
      const login = await app.inject({
        method: 'POST',
        url: '/auth/login',
        payload: { email, password: 'Password123!' },
      })
      cookies[key] = login.headers['set-cookie'] as string
    }
  })

  afterAll(() => app.close())

  const get = (key: string, page = 1) =>
    app.inject({
      method: 'GET',
      url: `/leaderboard/prestige?page=${page}`,
      headers: { cookie: cookies[key] },
    })

  it('classe par rang puis niveau, exclut le rang 0', async () => {
    const res = await get('a')
    expect(res.statusCode).toBe(200)
    const mine = res
      .json()
      .entries.filter((e: any) => Object.values(ids).includes(e.user.id))
    expect(mine.map((e: any) => e.user.id)).toEqual([ids.a, ids.b, ids.c])
    expect(mine[0].prestigeRank).toBe(9_000_002)
    expect(mine[0].user.prestigeRank).toBe(9_000_002)
  })

  it('currentUserEntry null pour un joueur sans prestige', async () => {
    const res = await get('d')
    expect(res.statusCode).toBe(200)
    expect(res.json().currentUserEntry).toBeNull()
  })

  it('401 sans auth', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/leaderboard/prestige',
    })
    expect(res.statusCode).toBe(401)
  })

  it('hors page : currentUserEntry porte le rang réel', async () => {
    const body = (await get('c', 10_000)).json()
    expect(body.entries).toEqual([])
    expect(body.currentUserEntry.user.id).toBe(ids.c)
    expect(body.currentUserEntry.rank).toBeGreaterThanOrEqual(3)
  })
})
