import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { buildTestApp } from '../../helpers/build-test-app'

/** Édition admin d'un nœud : coût et malus par niveau, effets récents, 15 niveaux. */
describe('Admin skill nodes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let adminCookies: string
  let branchId: string
  let nodeId: string
  const suffix = Date.now()
  const email = `skilladmin${suffix}@test.com`

  beforeAll(async () => {
    app = await buildTestApp()
    prisma = (app as any).iocContainer.postgresOrm.prisma
    await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username: `skilladmin${suffix}`, email, password: 'Password123!' },
    })
    await prisma.user.update({
      where: { email },
      data: { role: 'SUPER_ADMIN', emailVerifiedAt: new Date() },
    })
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password: 'Password123!' },
    })
    adminCookies = loginRes.headers['set-cookie'] as string
    const branch = await prisma.skillBranch.create({
      data: {
        nameFr: `Admin${suffix}`,
        nameEn: `Admin${suffix}`,
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        icon: 'Zap',
        color: '#888888',
        order: 98,
      },
    })
    branchId = branch.id
  })

  afterAll(async () => {
    await prisma.skillNode.deleteMany({ where: { branchId } })
    await prisma.skillBranch.delete({ where: { id: branchId } })
    await app.close()
  })

  const levels = Array.from({ length: 15 }, (_, i) => ({
    level: i + 1,
    effect: i + 1,
    cost: i < 10 ? 1 : 2,
    malus: i === 14 ? 5 : null,
  }))

  it('crée puis modifie un nœud en gardant coût et malus', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/admin/skills/nodes',
      headers: { cookie: adminCookies },
      payload: {
        branchId,
        nameFr: 'Vétéran test',
        nameEn: 'Veteran test',
        descriptionFr: 'Test',
        descriptionEn: 'Test',
        icon: 'Star',
        maxLevel: 15,
        effectType: 'UNLOCK_ALCHEMY',
        posX: 0,
        posY: 0,
        levels,
      },
    })
    expect(created.statusCode).toBe(200)
    nodeId = created.json().id

    const updated = await app.inject({
      method: 'PUT',
      url: `/admin/skills/nodes/${nodeId}`,
      headers: { cookie: adminCookies },
      payload: { levels },
    })
    expect(updated.statusCode).toBe(200)

    const saved = await prisma.skillNodeLevel.findMany({
      where: { nodeId },
      orderBy: { level: 'asc' },
    })
    expect(saved).toHaveLength(15)
    expect(saved[14]).toMatchObject({ cost: 2, malus: 5 })
    expect(saved[0]).toMatchObject({ cost: 1, malus: null })
  })

  it('sans coût fourni, un niveau coûte 1', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/admin/skills/nodes/${nodeId}`,
      headers: { cookie: adminCookies },
      payload: { levels: [{ level: 1, effect: 1 }] },
    })
    expect(res.statusCode).toBe(200)
    const saved = await prisma.skillNodeLevel.findMany({ where: { nodeId } })
    expect(saved).toEqual([expect.objectContaining({ cost: 1, malus: null })])
  })
})
