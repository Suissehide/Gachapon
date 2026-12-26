import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { EN_MESSAGES } from '../../../main/infra/i18n/error-messages'
import { buildTestApp } from '../../helpers/build-test-app'
import { testCardCode } from '../../helpers/card-code'
import { randomTestIpv6 } from '../../helpers/guest'

type Back = {
  code: string
  name: string
  hint: string
  source: string
  owned: boolean
  isNew: boolean
  progress: { current: number; target: number } | null
}

describe('Card backs', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let shopItemId: string
  const suffix = Date.now()
  let seq = 0

  async function register() {
    seq++
    const username = `bck${seq}x${suffix}`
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
      url: '/card-backs',
      headers: { cookie },
    })
    expect(res.statusCode).toBe(200)
    return res.json() as { selected: string | null; backs: Back[] }
  }
  const back = async (cookie: string, code: string) =>
    (await getState(cookie)).backs.find((b) => b.code === code)
  const select = (cookie: string, code: string | null) =>
    app.inject({
      method: 'PUT',
      url: '/card-backs/selected',
      headers: { cookie },
      payload: { code },
    })

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma
    const item = await prisma.shopItem.create({
      data: {
        nameFr: `Dos test ${suffix}`,
        nameEn: `Test back ${suffix}`,
        descriptionFr: 'x',
        descriptionEn: 'x',
        type: 'COSMETIC',
        cost: 1000,
        currency: 'DUST',
        value: { cardBack: 'aurore' },
      },
    })
    shopItemId = item.id
  })

  afterAll(async () => {
    await prisma.purchase.deleteMany({ where: { shopItemId } })
    await prisma.shopItem.delete({ where: { id: shopItemId } })
    await app.close()
  })

  it('exige une session', async () => {
    const res = await app.inject({ method: 'GET', url: '/card-backs' })
    expect(res.statusCode).toBe(401)
  })

  it('montre le catalogue sans la réserve à un compte neuf', async () => {
    const { cookie } = await register()
    const { selected, backs } = await getState(cookie)
    expect(selected).toBeNull()
    expect(backs).toHaveLength(48)
    expect(backs.some((b) => b.owned)).toBe(false)
    expect(backs.find((b) => b.code === 'brasier')).toMatchObject({
      name: 'Blaze',
      hint: 'Ember Tower, floor 20',
      source: 'UNLOCK',
      progress: { current: 0, target: 20 },
    })
  })

  it('montre un dos de réserve à qui le possède', async () => {
    const { id, cookie } = await register()
    await prisma.userCardBack.create({ data: { userId: id, code: 'flocon' } })
    expect(await back(cookie, 'flocon')).toMatchObject({
      owned: true,
      isNew: true,
      source: 'RESERVE',
    })
  })

  it('attribue un dos mérité, une nouveauté jusqu’à ce qu’elle soit vue', async () => {
    const { id, cookie } = await register()
    await prisma.userTowerProgress.create({
      data: { userId: id, element: 'FIRE', highestFloor: 20 },
    })
    expect(await back(cookie, 'brasier')).toMatchObject({
      owned: true,
      isNew: true,
      progress: null,
    })
    const seen = await app.inject({
      method: 'POST',
      url: '/card-backs/seen',
      headers: { cookie },
    })
    expect(seen.statusCode).toBe(204)
    expect(await back(cookie, 'brasier')).toMatchObject({
      owned: true,
      isNew: false,
    })
  })

  it('lit en base la progression des dos rares', async () => {
    const { id, cookie } = await register()
    await prisma.userCampaignProgress.upsert({
      where: { userId: id },
      create: { userId: id, highestChapter: 20, highestIndex: 9 },
      update: { highestChapter: 20, highestIndex: 9 },
    })
    await prisma.weeklyChallengeClear.createMany({
      data: Array.from({ length: 11 }, (_, i) => ({
        userId: id,
        weekKey: `2026-W${i + 10}`,
        flawless: i > 1,
        capsules: 1,
      })),
    })
    expect(await back(cookie, 'sommet')).toMatchObject({
      owned: false,
      progress: { current: 19, target: 20 },
    })
    expect(await back(cookie, 'egide')).toMatchObject({
      owned: false,
      progress: { current: 9, target: 10 },
    })

    const set = await prisma.cardSet.create({
      data: { nameFr: `Dos ${suffix}`, nameEn: `Backs ${suffix}`, isActive: true },
    })
    const card = await prisma.card.create({
      data: {
        nameFr: 'x',
        nameEn: 'x',
        setId: set.id,
        rarity: 'LEGENDARY',
        dropWeight: 1,
        code: testCardCode(),
      },
    })
    await prisma.userCard.create({
      data: { userId: id, cardId: card.id, finishes: ['BRILLIANT'] },
    })
    expect(await back(cookie, 'prisme')).toMatchObject({ owned: false })
    await prisma.userCard.updateMany({
      where: { userId: id },
      data: { finishes: ['BRILLIANT', 'HOLOGRAPHIC'] },
    })
    await prisma.userCampaignProgress.update({
      where: { userId: id },
      data: { highestIndex: 10 },
    })
    await prisma.weeklyChallengeClear.updateMany({
      where: { userId: id },
      data: { flawless: true },
    })
    for (const code of ['prisme', 'sommet', 'egide']) {
      expect(await back(cookie, code)).toMatchObject({ owned: true })
    }
  })

  it('refuse un dos verrouillé ou inconnu, accepte un dos possédé', async () => {
    const { id, cookie } = await register()
    const locked = await select(cookie, 'regne')
    expect(locked.statusCode).toBe(403)
    expect(locked.json().message).toBe(EN_MESSAGES['cardBack.locked'])
    expect((await select(cookie, 'nope')).statusCode).toBe(404)

    await prisma.userCardBack.create({ data: { userId: id, code: 'regne' } })
    expect((await select(cookie, 'regne')).json()).toEqual({
      selected: 'regne',
    })
    const me = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { cookie },
    })
    expect(me.json().cardBack).toBe('regne')
    expect((await select(cookie, null)).statusCode).toBe(200)
    expect((await getState(cookie)).selected).toBeNull()
  })

  it('s’achète une seule fois en boutique', async () => {
    const { id, cookie } = await register()
    await prisma.user.update({ where: { id }, data: { dust: 5000 } })
    const buy = () =>
      app.inject({
        method: 'POST',
        url: `/shop/${shopItemId}/buy`,
        headers: { cookie },
      })
    const first = await buy()
    expect(first.statusCode).toBeLessThan(300)
    expect(first.json().newDustTotal).toBe(4000)
    expect(await back(cookie, 'aurore')).toMatchObject({
      owned: true,
      isNew: false,
    })
    const second = await buy()
    expect(second.statusCode).toBe(409)
    const user = await prisma.user.findUnique({ where: { id } })
    expect(user.dust).toBe(4000)
  })

  it('garde au prestige les dos mérités mais jamais consultés', async () => {
    const { id, username, cookie } = await register()
    await prisma.user.update({
      where: { id },
      data: { freePrestigeTokens: 1 },
    })
    await prisma.userReward.updateMany({
      where: { userId: id, claimedAt: null },
      data: { claimedAt: new Date() },
    })
    await prisma.userTowerProgress.create({
      data: { userId: id, element: 'EARTH', highestFloor: 20 },
    })
    const res = await app.inject({
      method: 'POST',
      url: '/prestige',
      headers: { cookie },
      payload: { username, useFreeToken: true },
    })
    expect(res.statusCode).toBe(200)
    const owned = (await getState(cookie)).backs
      .filter((b) => b.owned)
      .map((b) => b.code)
    expect(owned.sort()).toEqual(['bastion', 'regne'])
  })
})
