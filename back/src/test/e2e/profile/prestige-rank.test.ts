import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'

describe('prestigeRank exposé', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  const suffix = Date.now()
  const username = `pr${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    const email = `${username}@test.com`
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password: 'Password123!' },
    })
    await (app as any).iocContainer.postgresOrm.prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date(), prestigeRank: 3 },
    })
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Password123!' },
    })
    cookies = login.headers['set-cookie'] as string
  })

  afterAll(() => app.close())

  it('le profil public expose prestigeRank', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/users/${username}/profile`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().prestigeRank).toBe(3)
  })

  it('/auth/me expose prestigeRank', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().prestigeRank).toBe(3)
  })
})
