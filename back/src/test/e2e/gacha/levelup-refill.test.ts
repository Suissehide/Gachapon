import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'
import { testCardCode } from '../../helpers/card-code'
import { xpThresholds } from '../../helpers/xp-thresholds'

// Les seuils sont DÉRIVÉS de la config (cf. `xpThresholds`) : le joueur part
// 1 XP sous le niveau visé, si bien que n'importe quel gain le fait monter.
// Ce test mesure le refill d'énergie, pas la courbe.
describe('Gacha level-up → refill énergie', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userId: string
  const suffix = Date.now()
  const email = `gachalvl${suffix}@test.com`
  const password = 'Password123!'
  const username = `gachalvl${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    // Le plafond d'énergie est un réglage : ces tests fixent celui qu'ils
    // attendent.
    await (app as any).iocContainer.configService.set('combat.pointsMax', 60)
    const { postgresOrm, configService } = (app as any).iocContainer
    const prisma = postgresOrm.prisma
    const xp = await xpThresholds(configService)

    // Une carte par rareté pour que le tirage puisse toujours piocher,
    // quelle que soit la rareté tirée par le RNG.
    const cardSet = await prisma.cardSet.create({
      data: { nameFr: `RefillSet${suffix}`, nameEn: `RefillSet${suffix}`, isActive: true },
    })
    for (const rarity of [
      'COMMON',
      'UNCOMMON',
      'RARE',
      'EPIC',
      'LEGENDARY',
    ] as const) {
      await prisma.card.create({
        data: {
          code: testCardCode(),
          nameFr: `RefillCard${rarity}${suffix}`,
          nameEn: `RefillCard${rarity}${suffix}`,
          rarity,
          dropWeight: 10,
          setId: cardSet.id,
        },
      })
    }

    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password },
    })
    expect(reg.statusCode).toBe(201)

    // Juste sous le niveau 2, énergie basse, tokens suffisants.
    const user = await prisma.user.update({
      where: { email },
      data: {
        emailVerifiedAt: new Date(),
        xp: xp.justBelow(2),
        tokens: 10,
        lastTokenAt: new Date(),
        combatPoints: 12,
        lastCombatPointAt: new Date(),
      },
    })
    userId = user.id

    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    })
    cookies = loginRes.headers['set-cookie'] as string
  })

  afterAll(async () => {
    await (app as any).iocContainer.configService.set('combat.pointsMax', 120)
    await app.close()
  })

  it('un tirage qui fait level-up remonte combatPoints au cap', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const prisma = postgresOrm.prisma

    const res = await app.inject({
      method: 'POST',
      url: '/pulls',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(201)

    const after = await prisma.user.findUnique({ where: { id: userId } })
    expect(after.level).toBe(2)
    expect(after.combatPoints).toBe(60)
  })

  it('toggle levelup.refillEnergy=0 → pas de refill', async () => {
    const { postgresOrm, configService } = (app as any).iocContainer
    const prisma = postgresOrm.prisma
    const xp = await xpThresholds(configService)

    // Nouvel utilisateur au bord du niveau 3, énergie basse, toggle coupé.
    const suffix2 = `${suffix}b`
    const email2 = `gachalvl${suffix2}@test.com`
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username: `gachalvl${suffix2}`, email: email2, password },
    })
    const u2 = await prisma.user.update({
      where: { email: email2 },
      data: {
        emailVerifiedAt: new Date(),
        // 1 XP sous le niveau 3 : n'importe quel gain du tirage le franchit,
        // volontairement insensible au montant exact.
        xp: xp.justBelow(3),
        tokens: 10,
        lastTokenAt: new Date(),
        combatPoints: 7,
        lastCombatPointAt: new Date(),
      },
    })
    const login2 = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: email2, password },
    })
    const cookies2 = login2.headers['set-cookie'] as string

    await configService.set('levelup.refillEnergy', 0)
    try {
      const res = await app.inject({
        method: 'POST',
        url: '/pulls',
        headers: { cookie: cookies2 },
      })
      expect(res.statusCode).toBe(201)
      const after = await prisma.user.findUnique({ where: { id: u2.id } })
      expect(after.level).toBeGreaterThan(2)
      // Toggle coupé → énergie inchangée (pas remontée à 60).
      expect(after.combatPoints).toBeLessThan(60)
    } finally {
      await configService.set('levelup.refillEnergy', 1)
    }
  })
})
