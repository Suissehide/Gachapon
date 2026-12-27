import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'
import { EQUIPMENT_INITIAL_SUBSTATS } from '../../helpers/equipment-fixture-slots'

const SUBSTAT_RANGES: Record<string, { min: number; max: number }> = {
  hpFlat: { min: 60, max: 180 },
  hpPct: { min: 3, max: 8 },
  atkFlat: { min: 13, max: 38 },
  atkPct: { min: 3, max: 8 },
  defFlat: { min: 15, max: 45 },
  defPct: { min: 6, max: 16 },
  spdFlat: { min: 3, max: 8 },
  critRatePct: { min: 2, max: 5 },
  critDmgPct: { min: 4, max: 10 },
  armorPenPct: { min: 2, max: 6 },
  lifestealPct: { min: 1, max: 2 },
}

describe('Equipment initial substats on grant', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userId: string
  let legendaryId: string
  let commonId: string

  const suffix = Date.now()
  const email = `equipinit${suffix}@test.com`
  const password = 'Password123!'
  const username = `equipinit${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()
    const { postgresOrm } = (app as any).iocContainer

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
    userId = user.id

    // Ni l'une ni l'autre pièce n'est équipée sur une carte : ni le setKey ni
    // le slot n'entrent dans aucun calcul ici. Slot/setKey réservés dans
    // equipment-fixture-slots.ts (EQUIPMENT_INITIAL_SUBSTATS).
    legendaryId = (
      await postgresOrm.prisma.equipment.create({
        data: {
          nameFr: `InitL-${suffix}`,
          nameEn: `InitL-${suffix}`,
          ...EQUIPMENT_INITIAL_SUBSTATS,
          rarity: 'LEGENDARY',
          bonuses: { atkFlat: 40 },
          dropWeight: 1,
        },
      })
    ).id
    commonId = (
      await postgresOrm.prisma.equipment.create({
        data: {
          nameFr: `InitC-${suffix}`,
          nameEn: `InitC-${suffix}`,
          ...EQUIPMENT_INITIAL_SUBSTATS,
          rarity: 'COMMON',
          bonuses: { atkFlat: 5 },
          dropWeight: 50,
        },
      })
    ).id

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

  it('un légendaire naît avec 4 sous-stats distinctes dans leurs ranges', async () => {
    const { equipmentDomain } = (app as any).iocContainer
    const { userEquipmentId } = await equipmentDomain.grantToUser(
      userId,
      legendaryId,
    )

    const res = await app.inject({
      method: 'GET',
      url: '/equipment',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      items: {
        id: string
        level: number
        baseBoost: number
        substats: { key: string; value: number }[]
      }[]
    }
    const item = body.items.find((i) => i.id === userEquipmentId)
    expect(item).toBeDefined()
    expect(item?.level).toBe(0)
    expect(item?.baseBoost).toBe(0)
    expect(item?.substats).toHaveLength(4)
    const keys = item?.substats.map((s) => s.key) ?? []
    expect(new Set(keys).size).toBe(4)
    for (const s of item?.substats ?? []) {
      const range = SUBSTAT_RANGES[s.key]
      expect(range).toBeDefined()
      expect(s.value).toBeGreaterThanOrEqual(range!.min)
      expect(s.value).toBeLessThanOrEqual(range!.max)
    }
  })

  it('une commune naît sans sous-stat', async () => {
    const { equipmentDomain } = (app as any).iocContainer
    const { userEquipmentId } = await equipmentDomain.grantToUser(
      userId,
      commonId,
    )

    const res = await app.inject({
      method: 'GET',
      url: '/equipment',
      headers: { cookie: cookies },
    })
    const body = res.json() as {
      items: { id: string; substats: unknown[] }[]
    }
    const item = body.items.find((i) => i.id === userEquipmentId)
    expect(item?.substats).toEqual([])
  })
})
