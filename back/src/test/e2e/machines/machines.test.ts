import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { EN_MESSAGES } from '../../../main/infra/i18n/error-messages'
import { buildTestApp } from '../../helpers/build-test-app'
import { randomTestIpv6 } from '../../helpers/guest'

type Machine = {
  code: string
  name: string
  hint: string
  source: string
  onSale: boolean
  owned: boolean
  isNew: boolean
  progress: { current: number; target: number } | null
}

describe('Machines', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let stationId: string
  const suffix = Date.now()
  let seq = 0

  async function register() {
    seq++
    const username = `mch${seq}x${suffix}`
    const email = `${username}@test.com`
    const payload = { username, email, password: 'Password123!' }
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload,
    })
    const user = await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    })
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'x-forwarded-for': randomTestIpv6() },
      payload,
    })
    return {
      id: user.id as string,
      username,
      cookie: login.headers['set-cookie'] as unknown as string,
    }
  }

  const getState = async (cookie: string) => {
    const res = await app.inject({
      method: 'GET',
      url: '/machines',
      headers: { cookie },
    })
    expect(res.statusCode).toBe(200)
    return res.json() as { selected: string | null; machines: Machine[] }
  }
  const machine = async (cookie: string, code: string) =>
    (await getState(cookie)).machines.find((m) => m.code === code)
  const select = (cookie: string, code: string | null) =>
    app.inject({
      method: 'PUT',
      url: '/machines/selected',
      headers: { cookie },
      payload: { code },
    })
  const buy = (cookie: string, itemId: string) =>
    app.inject({
      method: 'POST',
      url: `/shop/${itemId}/buy`,
      headers: { cookie },
    })

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma
    // Posé par la migration de données, comme en production.
    const item = await prisma.shopItem.findFirstOrThrow({
      where: { value: { path: ['machineId'], equals: 'station' } },
    })
    stationId = item.id
  })

  afterAll(async () => {
    await app.close()
  })

  it('exige une session', async () => {
    const res = await app.inject({ method: 'GET', url: '/machines' })
    expect(res.statusCode).toBe(401)
  })

  it('montre tout le catalogue, verrouillé, à un compte neuf', async () => {
    const { cookie } = await register()
    const { selected, machines } = await getState(cookie)
    expect(selected).toBeNull()
    expect(machines).toHaveLength(8)
    expect(machines.some((m) => m.owned)).toBe(false)
    expect(machines.find((m) => m.code === 'arcade')).toMatchObject({
      name: 'Arcade cabinet',
      hint: 'Clear campaign chapter 10',
      source: 'UNLOCK',
      onSale: false,
      progress: { current: 0, target: 10 },
    })
  })

  it('attribue une machine méritée après coup, nouveauté jusqu’à ce qu’elle soit vue', async () => {
    const { id, cookie } = await register()
    const progress = { userId: id, highestChapter: 10, highestIndex: 9 }
    await prisma.userCampaignProgress.create({ data: progress })
    expect(await machine(cookie, 'arcade')).toMatchObject({
      owned: false,
      progress: { current: 9, target: 10 },
    })
    await prisma.userCampaignProgress.update({
      where: { userId: id },
      data: { highestIndex: 10 },
    })
    expect(await machine(cookie, 'arcade')).toMatchObject({
      owned: true,
      isNew: true,
      progress: null,
    })
    const seen = await app.inject({
      method: 'POST',
      url: '/machines/seen',
      headers: { cookie },
    })
    expect(seen.statusCode).toBe(204)
    expect(await machine(cookie, 'arcade')).toMatchObject({
      owned: true,
      isNew: false,
    })
    expect(await prisma.userMachine.count({ where: { userId: id } })).toBe(1)
  })

  it('refuse une machine verrouillée ou inconnue, accepte une machine possédée', async () => {
    const { id, cookie } = await register()
    const locked = await select(cookie, 'clockwork')
    expect(locked.statusCode).toBe(403)
    expect(locked.json().message).toBe(EN_MESSAGES['machine.locked'])
    expect((await select(cookie, 'nope')).statusCode).toBe(404)

    await prisma.userMachine.create({ data: { userId: id, code: 'clockwork' } })
    expect((await select(cookie, 'clockwork')).json()).toEqual({
      selected: 'clockwork',
    })
    const me = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { cookie },
    })
    expect(me.json().machine).toBe('clockwork')
    expect((await select(cookie, null)).statusCode).toBe(200)
    expect((await getState(cookie)).selected).toBeNull()
  })

  it('s’achète une seule fois, même en double clic', async () => {
    const { id, cookie } = await register()
    expect((await buy(cookie, stationId)).statusCode).toBe(402)
    await prisma.user.update({ where: { id }, data: { gold: 150_000 } })
    const both = await Promise.all([
      buy(cookie, stationId),
      buy(cookie, stationId),
    ])
    expect(both.map((res) => res.statusCode).sort()).toEqual([200, 409])
    expect((await buy(cookie, stationId)).statusCode).toBe(409)
    const user = await prisma.user.findUnique({ where: { id } })
    expect(user.gold).toBe(90_000)
    expect(await machine(cookie, 'station')).toMatchObject({
      owned: true,
      isNew: false,
    })
    expect((await select(cookie, 'station')).statusCode).toBe(200)
  })

  it('ne vend pas une machine qui se mérite, même mise en vente par erreur', async () => {
    const { id, cookie } = await register()
    await prisma.user.update({ where: { id }, data: { dust: 5000 } })
    const item = await prisma.shopItem.create({
      data: {
        nameFr: `Chat ${suffix}`,
        nameEn: `Cat ${suffix}`,
        descriptionFr: 'x',
        descriptionEn: 'x',
        type: 'MACHINE',
        cost: 10,
        currency: 'DUST',
        value: { machineId: 'cat' },
      },
    })
    expect((await buy(cookie, item.id)).statusCode).toBe(409)
    expect(await machine(cookie, 'cat')).toMatchObject({ owned: false })
    await prisma.shopItem.delete({ where: { id: item.id } })
  })

  it('garde au prestige les machines achetées, choisies et méritées', async () => {
    const { id, username, cookie } = await register()
    await prisma.user.update({
      where: { id },
      data: { freePrestigeTokens: 1, machine: 'station' },
    })
    await prisma.userMachine.create({ data: { userId: id, code: 'station' } })
    await prisma.userReward.updateMany({
      where: { userId: id, claimedAt: null },
      data: { claimedAt: new Date() },
    })
    // Méritée mais jamais consultée : le prestige efface la campagne.
    await prisma.userCampaignProgress.create({
      data: { userId: id, highestChapter: 11, highestIndex: 0 },
    })
    const res = await app.inject({
      method: 'POST',
      url: '/prestige',
      headers: { cookie },
      payload: { username, useFreeToken: true },
    })
    expect(res.statusCode).toBe(200)
    const { selected, machines } = await getState(cookie)
    expect(selected).toBe('station')
    expect(
      machines
        .filter((m) => m.owned)
        .map((m) => m.code)
        .sort(),
    ).toEqual(['arcade', 'clockwork', 'station'])
  })
})
