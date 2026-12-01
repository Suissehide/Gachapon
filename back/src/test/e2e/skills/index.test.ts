import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'
import { buildTestApp } from '../../helpers/build-test-app'

describe('Skills routes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string

  const suffix = Date.now()
  const email = `skills${suffix}@test.com`
  const password = 'Password123!'
  const username = `skillsuser${suffix}`

  beforeAll(async () => {
    app = await buildTestApp()

    const { postgresOrm } = (app as any).iocContainer
    const prisma = postgresOrm.prisma

    // Seed skill tree data (globalSetup truncates all tables)
    await prisma.skillConfig.upsert({
      where: { id: 1 },
      create: { id: 1, resetCostPerPoint: 50 },
      update: {},
    })

    const flux = await prisma.skillBranch.create({
      data: { nameFr: 'Flux', nameEn: 'Flux', descriptionFr: 'Tokens & Énergie', descriptionEn: 'Tokens & Énergie', icon: 'Zap', color: '#6c47ff', order: 1 },
    })
    const fortune = await prisma.skillBranch.create({
      data: { nameFr: 'Fortune', nameEn: 'Fortune', descriptionFr: 'Gacha & Chance', descriptionEn: 'Gacha & Chance', icon: 'Sparkles', color: '#f59e0b', order: 2 },
    })
    const collection = await prisma.skillBranch.create({
      data: { nameFr: 'Collection', nameEn: 'Collection', descriptionFr: 'Dust & Boutique', descriptionEn: 'Dust & Boutique', icon: 'Gem', color: '#10b981', order: 3 },
    })

    const regen = await prisma.skillNode.create({
      data: {
        branchId: flux.id, nameFr: 'Regen', nameEn: 'Regen', descriptionFr: 'Réduit le délai de régénération des tokens', descriptionEn: 'Réduit le délai de régénération des tokens',
        icon: 'Timer', maxLevel: 3, effectType: 'REGEN', posX: -200, posY: -80,
        levels: { create: [{ level: 1, effect: 2 }, { level: 2, effect: 4 }, { level: 3, effect: 6 }] },
      },
    })
    const multiToken = await prisma.skillNode.create({
      data: {
        branchId: flux.id, nameFr: 'Multi-token', nameEn: 'Multi-token', descriptionFr: 'Chance multi-token', descriptionEn: 'Chance multi-token',
        icon: 'Layers', maxLevel: 3, effectType: 'MULTI_TOKEN_CHANCE', posX: -380, posY: 0,
        levels: { create: [{ level: 1, effect: 0.05 }, { level: 2, effect: 0.1 }, { level: 3, effect: 0.2 }] },
      },
    })
    await prisma.skillEdge.create({
      data: { fromNodeId: regen.id, toNodeId: multiToken.id, minLevel: 1 },
    })

    const luck = await prisma.skillNode.create({
      data: {
        branchId: fortune.id, nameFr: 'Luck', nameEn: 'Luck', descriptionFr: 'Augmente les taux de drop', descriptionEn: 'Augmente les taux de drop',
        icon: 'Star', maxLevel: 3, effectType: 'LUCK', posX: 0, posY: -200,
        levels: { create: [{ level: 1, effect: 0.1 }, { level: 2, effect: 0.25 }, { level: 3, effect: 0.5 }] },
      },
    })
    const bouleDor = await prisma.skillNode.create({
      data: {
        branchId: fortune.id, nameFr: "Boule d'or", nameEn: "Boule d'or", descriptionFr: "Chance d'obtenir une boule en or", descriptionEn: "Chance d'obtenir une boule en or",
        icon: 'Trophy', maxLevel: 3, effectType: 'GOLDEN_BALL_CHANCE', posX: -120, posY: -380,
        levels: { create: [{ level: 1, effect: 0.03 }, { level: 2, effect: 0.07 }, { level: 3, effect: 0.15 }] },
      },
    })
    await prisma.skillEdge.create({
      data: { fromNodeId: luck.id, toNodeId: bouleDor.id, minLevel: 1 },
    })

    const dustPlus = await prisma.skillNode.create({
      data: {
        branchId: collection.id, nameFr: 'Dust+', nameEn: 'Dust+', descriptionFr: 'Plus de dust lors du recyclage', descriptionEn: 'Plus de dust lors du recyclage',
        icon: 'Wind', maxLevel: 3, effectType: 'DUST_HARVEST', posX: 200, posY: -80,
        levels: { create: [{ level: 1, effect: 0.1 }, { level: 2, effect: 0.25 }, { level: 3, effect: 0.5 }] },
      },
    })
    const reduction = await prisma.skillNode.create({
      data: {
        branchId: collection.id, nameFr: 'Réduction', nameEn: 'Réduction', descriptionFr: 'Réduit les prix en boutique', descriptionEn: 'Réduit les prix en boutique',
        icon: 'BadgePercent', maxLevel: 3, effectType: 'SHOP_DISCOUNT', posX: 380, posY: 0,
        levels: { create: [{ level: 1, effect: 0.05 }, { level: 2, effect: 0.1 }, { level: 3, effect: 0.2 }] },
      },
    })
    await prisma.skillEdge.create({
      data: { fromNodeId: dustPlus.id, toNodeId: reduction.id, minLevel: 1 },
    })

    const res = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password },
    })
    expect(res.statusCode).toBe(201)

    await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date(), skillPoints: 10, dust: 99999 },
    })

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

  it('GET /skills — retourne les branches avec skillPoints', async () => {
    const res = await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(Array.isArray(body.branches)).toBe(true)
    // La base e2e est partagée entre suites (la branche « Test déblocages » du
    // helper feature-unlock y reste) : on vérifie les branches de cette suite.
    const names = body.branches.map((b: { nameFr: string }) => b.nameFr)
    expect(names).toEqual(expect.arrayContaining(['Flux', 'Fortune', 'Collection']))
    expect(body.skillPoints).toBe(10)
    expect(body.totalInvested).toBe(0)
  })

  it('POST /skills/:nodeId/invest — investit un point dans un nœud racine', async () => {
    const treeRes = await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    const tree = treeRes.json()
    const rootNode = tree.branches
      .flatMap((b: any) => b.nodes)
      .find((n: any) => n.edgesTo.length === 0)
    expect(rootNode).toBeDefined()

    const res = await app.inject({
      method: 'POST',
      url: `/skills/${rootNode.id}/invest`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.nodeId).toBe(rootNode.id)
    expect(body.newLevel).toBe(1)
    expect(body.skillPoints).toBe(9)
  })

  it('POST /skills/:nodeId/invest — 403 si prérequis non remplis', async () => {
    const treeRes = await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    const tree = treeRes.json()
    const investedNodeIds = new Set((tree.userSkills as any[]).map((s: any) => s.nodeId))
    const allNodes: any[] = tree.branches.flatMap((b: any) => b.nodes)
    // Find a node whose prerequisites are NOT yet met (at least one parent not invested)
    const lockedNode = allNodes.find((n: any) =>
      n.edgesTo.length > 0 &&
      n.edgesTo.some((e: any) => !investedNodeIds.has(e.fromNodeId))
    )
    expect(lockedNode).toBeDefined()

    const res = await app.inject({
      method: 'POST',
      url: `/skills/${lockedNode.id}/invest`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(403)
  })

  it('POST /skills/reset — remet les points à zéro contre du dust', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/skills/reset',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.skillPoints).toBe(10)
    expect(body.dustSpent).toBeGreaterThan(0)
  })

  it('POST /skills/reset — 400 si aucun point investi', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/skills/reset',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /skills/invest-batch — investit plusieurs points en chaîne de façon atomique', async () => {
    const treeRes = await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    const tree = treeRes.json()
    const allNodes: any[] = tree.branches.flatMap((b: any) => b.nodes)
    const root = allNodes.find((n: any) => n.edgesTo.length === 0)
    const child = allNodes.find((n: any) =>
      n.edgesTo.some((e: any) => e.fromNodeId === root.id),
    )
    expect(root).toBeDefined()
    expect(child).toBeDefined()

    const res = await app.inject({
      method: 'POST',
      url: '/skills/invest-batch',
      headers: { cookie: cookies },
      payload: {
        allocations: [
          { nodeId: root.id, levels: 1 },
          { nodeId: child.id, levels: 1 },
        ],
      },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().skillPoints).toBe(8)

    const after = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    expect(after.totalInvested).toBe(2)
    const levels = Object.fromEntries(
      after.userSkills.map((s: any) => [s.nodeId, s.level]),
    )
    expect(levels[root.id]).toBe(1)
    expect(levels[child.id]).toBe(1)
  })

  it('POST /skills/invest-batch — 403 si un prérequis final n’est pas rempli', async () => {
    const tree = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    const investedNodeIds = new Set((tree.userSkills as any[]).map((s: any) => s.nodeId))
    const allNodes: any[] = tree.branches.flatMap((b: any) => b.nodes)
    const lockedNode = allNodes.find(
      (n: any) =>
        n.edgesTo.length > 0 &&
        n.edgesTo.some((e: any) => !investedNodeIds.has(e.fromNodeId)),
    )
    expect(lockedNode).toBeDefined()

    const res = await app.inject({
      method: 'POST',
      url: '/skills/invest-batch',
      headers: { cookie: cookies },
      payload: { allocations: [{ nodeId: lockedNode.id, levels: 1 }] },
    })
    expect(res.statusCode).toBe(403)
  })

  it('POST /skills/invest-batch — 402 si pas assez de points (aucune écriture)', async () => {
    const before = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    const root = before.branches
      .flatMap((b: any) => b.nodes)
      .find((n: any) => n.edgesTo.length === 0)

    const { prisma } = (app as any).iocContainer.postgresOrm
    await prisma.user.update({ where: { email }, data: { skillPoints: 1 } })
    const res = await app.inject({
      method: 'POST',
      url: '/skills/invest-batch',
      headers: { cookie: cookies },
      payload: { allocations: [{ nodeId: root.id, levels: 2 }] },
    })
    await prisma.user.update({
      where: { email },
      data: { skillPoints: before.skillPoints },
    })
    expect(res.statusCode).toBe(402)

    const after = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    expect(after.skillPoints).toBe(before.skillPoints)
    expect(after.totalInvested).toBe(before.totalInvested)
  })

  it('POST /skills/invest-batch — 409 si le niveau demandé dépasse le maximum', async () => {
    const tree = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    const root = tree.branches
      .flatMap((b: any) => b.nodes)
      .find((n: any) => n.edgesTo.length === 0)
    const res = await app.inject({
      method: 'POST',
      url: '/skills/invest-batch',
      headers: { cookie: cookies },
      payload: { allocations: [{ nodeId: root.id, levels: 999 }] },
    })
    expect(res.statusCode).toBe(409)
  })

  it('POST /skills/invest-batch — sans cookie → 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/skills/invest-batch',
      payload: { allocations: [{ nodeId: 'x', levels: 1 }] },
    })
    expect(res.statusCode).toBe(401)
  })

  it('GET /skills — sans cookie → 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/skills' })
    expect(res.statusCode).toBe(401)
  })

  it("POST /skills/:nodeId/invest — un point de stockage ne s'applique pas au temps déjà écoulé", async () => {
    const { postgresOrm, configService } = (app as any).iocContainer
    const prisma = postgresOrm.prisma
    const { tokenMaxStock } = await configService.getMany('tokenMaxStock')

    const branch = await prisma.skillBranch.create({
      data: { nameFr: `Vault${suffix}`, nameEn: `Vault${suffix}`, descriptionFr: 'Test', descriptionEn: 'Test', icon: 'Zap', color: '#6c47ff', order: 9 },
    })
    const vault = await prisma.skillNode.create({
      data: {
        branchId: branch.id, nameFr: 'Coffre', nameEn: 'Vault', descriptionFr: 'Stockage', descriptionEn: 'Storage',
        icon: 'Package', maxLevel: 1, effectType: 'TOKEN_VAULT', posX: 0, posY: 0,
        levels: { create: [{ level: 1, effect: 3 }] },
      },
    })

    // Au plafond depuis une semaine : le coffre agrandi ne doit pas se
    // remplir avec la régénération de cette semaine-là.
    await prisma.user.update({
      where: { email },
      data: {
        skillPoints: { increment: 1 },
        tokens: tokenMaxStock - 1,
        lastTokenAt: new Date(Date.now() - 7 * 24 * 3600 * 1000),
      },
    })

    const res = await app.inject({
      method: 'POST',
      url: `/skills/${vault.id}/invest`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)

    const balance = await app.inject({
      method: 'GET',
      url: '/tokens/balance',
      headers: { cookie: cookies },
    })
    expect(balance.json().maxStock).toBe(tokenMaxStock + 3)
    expect(balance.json().tokens).toBe(tokenMaxStock)

    await prisma.userSkill.deleteMany({ where: { nodeId: vault.id } })
    await prisma.skillNode.delete({ where: { id: vault.id } })
    await prisma.skillBranch.delete({ where: { id: branch.id } })
  })

  it('expose le message de remise à zéro et son acquittement est idempotent', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const prisma = postgresOrm.prisma
    await prisma.user.update({
      where: { email },
      data: { skillTreeResetNoticePending: true },
    })

    const me = await app.inject({ method: 'GET', url: '/auth/me', headers: { cookie: cookies } })
    expect(me.json().skillTreeResetNoticePending).toBe(true)

    for (let i = 0; i < 2; i++) {
      const ack = await app.inject({
        method: 'POST',
        url: '/skills/reset-notice/ack',
        headers: { cookie: cookies },
      })
      expect(ack.statusCode).toBe(204)
    }

    const after = await app.inject({ method: 'GET', url: '/auth/me', headers: { cookie: cookies } })
    expect(after.json().skillTreeResetNoticePending).toBe(false)
  })

  it('deux investissements simultanés ne rendent jamais le solde négatif', async () => {
    const { prisma } = (app as any).iocContainer.postgresOrm
    const user = await prisma.user.findUnique({ where: { email } })
    await prisma.userSkill.deleteMany({ where: { userId: user.id } })
    await prisma.user.update({ where: { email }, data: { skillPoints: 1 } })
    const tree = (
      await app.inject({ method: 'GET', url: '/skills', headers: { cookie: cookies } })
    ).json()
    const roots = tree.branches
      .flatMap((b: any) => b.nodes)
      .filter((n: any) => n.edgesTo.length === 0)
      .slice(0, 2)
    expect(roots).toHaveLength(2)

    const results = await Promise.all(
      roots.map((n: any) =>
        app.inject({
          method: 'POST',
          url: `/skills/${n.id}/invest`,
          headers: { cookie: cookies },
        }),
      ),
    )
    const ok = results.filter((r) => r.statusCode === 200).length
    expect(ok).toBeLessThanOrEqual(1)
    const after = await prisma.user.findUnique({ where: { email } })
    expect(after.skillPoints).toBe(1 - ok)
  })
})
