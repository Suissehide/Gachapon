import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { cardBaseStats } from '../../../main/domain/combat/grid/grid-card-power'
import { buildTestApp } from '../../helpers/build-test-app'

describe('Code de carte', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userId: string
  let setId: string
  const suffix = Date.now()
  const email = `codeadmin${suffix}@test.com`

  const prisma = () => app.iocContainer.postgresOrm.prisma
  const codeOf = async (id: string) =>
    (await prisma().card.findUniqueOrThrow({ where: { id } })).code

  async function createCard(
    name: string,
    imageUrl: string,
    extra: Record<string, string> = {},
  ) {
    const FormData = (await import('form-data')).default
    const form = new FormData()
    form.append('nameFr', name)
    form.append('nameEn', name)
    form.append('setId', setId)
    form.append('rarity', 'COMMON')
    form.append('dropWeight', '10')
    form.append('archetype', 'MAGE')
    form.append('imageUrl', imageUrl)
    for (const [field, value] of Object.entries(extra)) {
      form.append(field, value)
    }
    return app.inject({
      method: 'POST',
      url: '/admin/cards',
      headers: { ...form.getHeaders(), cookie: cookies },
      payload: form.getBuffer(),
    })
  }
  const patchImage = (id: string, imageUrl: string) =>
    app.inject({
      method: 'PATCH',
      url: `/admin/cards/${id}`,
      headers: { cookie: cookies },
      payload: { imageUrl },
    })

  beforeAll(async () => {
    app = await buildTestApp()
    const payload = {
      username: `codeadmin${suffix}`,
      email,
      password: 'Password123!',
    }
    await app.inject({ method: 'POST', url: '/auth/register', payload })
    const user = await prisma().user.update({
      where: { email },
      data: { role: 'SUPER_ADMIN', emailVerifiedAt: new Date() },
    })
    userId = user.id
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: payload.password },
    })
    cookies = login.headers['set-cookie'] as string
    const set = await app.inject({
      method: 'POST',
      url: '/admin/sets',
      headers: { cookie: cookies },
      payload: { nameFr: `Code${suffix}`, nameEn: `Code${suffix}`, isActive: false },
    })
    setId = set.json().id
  })

  afterAll(async () => {
    // Ces cartes portent des noms de fichier du roster : laissées en base,
    // elles rendraient ambigus les codes d'image que d'autres tests lisent.
    const mine = { setId }
    try {
      await prisma().userCard.deleteMany({ where: { card: mine } })
      await prisma().card.deleteMany({ where: mine })
    } finally {
      await app.close()
    }
  })

  it('pose le code d’une carte créée avec une image du roster, et le sert', async () => {
    const res = await createCard(`Roster${suffix}`, 'cards/humans/HUM-001.png')
    expect(res.statusCode).toBe(201)
    const id = res.json().id as string
    expect(await codeOf(id)).toBe('HUM-001')

    const catalog = await app.inject({
      method: 'GET',
      url: `/cards?setId=${setId}`,
      headers: { cookie: cookies },
    })
    expect(
      catalog.json().cards.find((c: { id: string }) => c.id === id).code,
    ).toBe('HUM-001')

    await prisma().userCard.create({ data: { userId, cardId: id } })
    const owned = await app.inject({
      method: 'GET',
      url: `/users/${userId}/collection`,
      headers: { cookie: cookies },
    })
    expect(
      owned.json().cards.find((c: { card: { id: string } }) => c.card.id === id)
        .card.code,
    ).toBe('HUM-001')
  })

  it('garde le code quand l’illustration est remplacée par un fichier au nom libre', async () => {
    const card = await prisma().card.findFirstOrThrow({
      where: { code: 'HUM-001' },
    })
    const res = await patchImage(card.id, 'https://img.test/cards/libre/autre.png')
    expect(res.statusCode).toBe(200)
    expect(await codeOf(card.id)).toBe('HUM-001')
  })

  it('laisse sans code une carte hors roster, et le pose quand son image en devient une', async () => {
    const res = await createCard(`Libre${suffix}`, 'cards/libre/x.png')
    expect(res.statusCode).toBe(201)
    const id = res.json().id as string
    expect(await codeOf(id)).toBeNull()

    expect((await patchImage(id, 'https://img.test/cards/humans/HUM-002.png')).statusCode).toBe(
      200,
    )
    expect(await codeOf(id)).toBe('HUM-002')
  })

  it('donne à une carte du roster son élément, son archétype et sa rareté, quoi qu’on envoie', async () => {
    // CEN-026 : rare, Mage, Terre au roster ; le formulaire envoie COMMON et
    // MAGE (défauts de `createCard`), on y ajoute un autre élément.
    const res = await createCard(`Centaure${suffix}`, 'cards/centaurs/CEN-026.png', {
      element: 'FIRE',
      archetype: 'TANK',
    })
    expect(res.statusCode).toBe(201)
    const created = res.json()
    expect(created).toMatchObject({
      code: 'CEN-026',
      inRoster: true,
      rarity: 'RARE',
      // Le poids de tirage envoyé valait pour une commune : la carte prend
      // celui de sa vraie rareté.
      dropWeight: 16,
      archetype: 'MAGE',
      element: 'EARTH',
      ...cardBaseStats('CEN-026'),
    })

    const patched = await app.inject({
      method: 'PATCH',
      url: `/admin/cards/${created.id}`,
      headers: { cookie: cookies },
      payload: { rarity: 'LEGENDARY', archetype: 'TANK', element: 'WATER', nameFr: `Centaure bis ${suffix}` },
    })
    expect(patched.statusCode).toBe(200)
    expect(patched.json()).toMatchObject({
      nameFr: `Centaure bis ${suffix}`,
      inRoster: true,
      rarity: 'RARE',
      archetype: 'MAGE',
      element: 'EARTH',
    })

    const list = await app.inject({
      method: 'GET',
      url: `/admin/cards?setId=${setId}`,
      headers: { cookie: cookies },
    })
    expect(
      list.json().cards.find((c: { id: string }) => c.id === created.id).inRoster,
    ).toBe(true)
  })

  it('laisse l’élément, l’archétype et la rareté d’une carte hors roster à l’administration, et ignore les stats envoyées', async () => {
    const res = await createCard(`HorsRoster${suffix}`, 'cards/libre/y.png', {
      element: 'FIRE',
      baseHp: '999',
      passiveKey: 'BANNER',
    })
    expect(res.statusCode).toBe(201)
    const created = res.json()
    expect(created).toMatchObject({
      code: null,
      inRoster: false,
      rarity: 'COMMON',
      archetype: 'MAGE',
      element: 'FIRE',
      baseHp: 0,
    })
    expect(created).not.toHaveProperty('passiveKey')

    const patched = await app.inject({
      method: 'PATCH',
      url: `/admin/cards/${created.id}`,
      headers: { cookie: cookies },
      payload: { rarity: 'EPIC', baseHp: 999, passiveKey: 'BANNER' },
    })
    expect(patched.statusCode).toBe(200)
    expect(patched.json()).toMatchObject({ rarity: 'EPIC', baseHp: 0, inRoster: false })
    expect(patched.json()).not.toHaveProperty('passiveKey')
  })

  it('refuse une seconde carte au même code', async () => {
    const res = await createCard(`Double${suffix}`, 'cards/humans/HUM-001.png')
    expect(res.statusCode).toBe(409)
  })
})
