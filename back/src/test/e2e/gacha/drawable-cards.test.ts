import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { buildTestApp } from '../../helpers/build-test-app'

// Une carte sans code n'est pas au roster : elle n'a ni stats ni sort, et ne
// peut pas combattre. Aucune source de cartes ne doit la donner.
describe('Cartes sans code : hors de tous les tirages', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let setId: string
  const suffix = Date.now()
  const ids: Record<string, string> = {}

  const prisma = () => app.iocContainer.postgresOrm.prisma
  const repo = () => app.iocContainer.cardRepository

  beforeAll(async () => {
    app = await buildTestApp()
    const set = await prisma().cardSet.create({
      data: { nameFr: `Tirable${suffix}`, nameEn: `Tirable${suffix}`, isActive: true },
    })
    setId = set.id
    const cards = {
      normalCoded: { code: `TST-${suffix}-1`, element: 'FIRE' },
      normalBare: { code: null, element: 'FIRE' },
      astralCoded: { code: `TST-${suffix}-2`, element: 'LIGHT' },
      astralBare: { code: null, element: 'LIGHT' },
    } as const
    for (const [key, { code, element }] of Object.entries(cards)) {
      const card = await prisma().card.create({
        data: {
          nameFr: `${key}${suffix}`,
          nameEn: `${key}${suffix}`,
          imageUrl: `cards/libre/${key}${suffix}.png`,
          rarity: 'LEGENDARY',
          dropWeight: 1,
          setId,
          code,
          element,
        },
      })
      ids[key] = card.id
    }
  })

  afterAll(async () => {
    try {
      await prisma().card.deleteMany({ where: { setId } })
      await prisma().cardSet.delete({ where: { id: setId } })
    } finally {
      await app.close()
    }
  })

  const idsOf = (cards: { id: string }[]) => cards.map((c) => c.id)

  it('le tirage normal ne la propose pas', async () => {
    const pool = idsOf(await repo().findActiveNormal())
    expect(pool).toContain(ids.normalCoded)
    expect(pool).not.toContain(ids.normalBare)
    const forPull = idsOf(
      await prisma().$transaction((tx) => repo().findActiveForPullInTx(tx, true)),
    )
    expect(forPull).toContain(ids.normalCoded)
    expect(forPull).not.toContain(ids.normalBare)
  })

  it('la capsule astrale ne la propose pas', async () => {
    const pool = idsOf(
      await prisma().$transaction((tx) => repo().findActiveAstralInTx(tx)),
    )
    expect(pool).toContain(ids.astralCoded)
    expect(pool).not.toContain(ids.astralBare)
  })

  it('une récompense de carte ne la donne pas', async () => {
    const pool = idsOf(
      await prisma().$transaction((tx) =>
        repo().findActiveByRarityInTx(tx, 'LEGENDARY'),
      ),
    )
    expect(pool).toEqual(expect.arrayContaining([ids.normalCoded, ids.astralCoded]))
    expect(pool).not.toContain(ids.normalBare)
    expect(pool).not.toContain(ids.astralBare)
  })
})
