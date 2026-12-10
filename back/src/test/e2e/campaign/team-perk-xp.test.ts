import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { CAMPAIGN_TEAM_KEY } from '../../../main/domain/combat/combat-team-keys'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'

/**
 * E2E : le bonus d'équipe `xp` (task 5, refonte équipe) multiplie l'XP DE
 * CAMPAGNE annoncée ET créditée — jamais l'or, jamais les quêtes (celles-ci
 * passent par rewards.domain.ts, hors périmètre). Deux surfaces observées :
 *
 *  - `GET /campaign` → `rewardPreview.firstClear.xp` / `.farm.xp` (annoncé,
 *    `extractRewardPreview`, résolu une seule fois par requête) ;
 *  - `POST /campaign/stages/:id/battle` → `rewards.xp` (réellement crédité,
 *    `attackStage`).
 *
 * Niveau 1-4, réservé à ce fichier : les ennemis viennent du contenu du jeu,
 * et une carte seule ne bat que les trois monstres du chapitre 1
 * (1-1 à 1-3 = campaign.test.ts, 1-5 =
 * levelup-refill.test.ts) — aucune collision sur `campaignStage`, table
 * partagée par tous les fichiers e2e du dossier.
 */
describe('Bonus équipe `xp` — XP de campagne', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let prisma: any
  let configService: any
  let stageId: string
  let cardId: string
  let xpPct: number
  let gainMult: number
  let sweepMult: number

  const suffix = Date.now()
  const password = 'Password123!'
  const FIRST_CLEAR_XP = 100
  const FARM_XP = 20

  async function registerAndLogin(tag: string) {
    const email = `teamperkxp${tag}${suffix}@test.com`
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username: `tpxp${tag}${suffix}`, email, password },
    })
    expect(reg.statusCode).toBe(201)
    const user = await prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    })
    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    })
    return {
      userId: user.id as string,
      cookies: login.headers['set-cookie'] as string,
    }
  }

  async function makeTeam(ownerTag: string, memberUserId: string) {
    const owner = await prisma.user.create({
      data: {
        username: `tpxpowner${ownerTag}${suffix}`,
        email: `tpxpowner${ownerTag}${suffix}@test.com`,
        emailVerifiedAt: new Date(),
      },
    })
    const team = await prisma.team.create({
      data: {
        name: `TeamPerkXp${ownerTag}${suffix}`,
        slug: `team-perk-xp-${ownerTag}-${suffix}`,
        ownerId: owner.id,
      },
    })
    await prisma.teamMember.create({
      data: { teamId: team.id, userId: memberUserId, role: 'MEMBER' },
    })
    return team.id as string
  }

  /** Carte à stats énormes, déployée seule : gagne le combat à coup sûr contre
   *  l'ennemi quasi nul du niveau 1-4. */
  async function deployWinningTeam(userId: string, cookies: string) {
    const uc = await prisma.userCard.create({
      data: {
        userId,
        cardId,
        quantity: 1,
        level: 60,
        palier: 6,
      },
    })
    await setCombatTeam(app, cookies, CAMPAIGN_TEAM_KEY, [uc.id])
    // Niveau 1-4 = highestIndex(3) + 1 → 'current', attaquable.
    await prisma.userCampaignProgress.upsert({
      where: { userId },
      create: { userId, highestChapter: 1, highestIndex: 3 },
      update: { highestChapter: 1, highestIndex: 3 },
    })
  }

  beforeAll(async () => {
    app = await buildTestApp()
    const container = (app as any).iocContainer
    prisma = container.postgresOrm.prisma
    configService = container.configService

    xpPct = 5 * (await configService.getMany('teamPerk.xp.perRank'))['teamPerk.xp.perRank']
    const xpCfg = await configService.getMany('xp.gainMult', 'xp.sweepMult')
    gainMult = xpCfg['xp.gainMult']
    sweepMult = xpCfg['xp.sweepMult']

    const set = await prisma.cardSet.create({
      data: { nameFr: `TpXpSet${suffix}`, nameEn: `TpXpSet${suffix}`, isActive: false },
    })
    const card = await prisma.card.create({
      data: {
        nameFr: `TpXpCard${suffix}`,
        nameEn: `TpXpCard${suffix}`,
        rarity: 'LEGENDARY',
          // Carte du roster : sans code, elle ne peut pas combattre.
          code: 'ELF-034',
        dropWeight: 1,
        setId: set.id,
      },
    })
    cardId = card.id

    // Le niveau peut exister d'un autre lancement, avec un autre butin : on
    // impose le nôtre dans les deux cas.
    const lootTable = {
      firstClear: {
        gold: 10,
        dust: 5,
        xp: FIRST_CLEAR_XP,
        guaranteedEquipment: null,
        guaranteedCard: null,
      },
      farm: {
        gold: 5,
        dust: 1,
        xp: FARM_XP,
        equipmentDropChance: 0,
        equipmentWeights: {},
        cardChance: 0,
      },
    }
    const stage = await prisma.campaignStage.upsert({
      where: { chapter_index: { chapter: 1, index: 4 } },
      update: { lootTable, isBoss: false },
      create: {
        chapter: 1,
        index: 4,
        labelFr: '1-4 team-perk-xp',
        labelEn: '1-4 team-perk-xp',
        isBoss: false,
        order: 104,
        // Colonne encore obligatoire, plus lue par le combat.
        lootTable,
      },
    })
    stageId = stage.id
  })

  afterAll(async () => {
    await app.close()
  })

  function findOwnStage(campaignBody: any) {
    const chapter = campaignBody.chapters.find((c: any) => c.chapter === 1)
    expect(chapter).toBeDefined()
    const stage = chapter.stages.find((s: any) => s.id === stageId)
    expect(stage).toBeDefined()
    return stage
  }

  it('sans bonus : XP annoncée = XP de la table de loot × xp.gainMult', async () => {
    const { cookies } = await registerAndLogin('PreviewBase')
    const res = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const stage = findOwnStage(res.json())
    expect(stage.rewardPreview.firstClear.xp).toBe(Math.round(FIRST_CLEAR_XP * gainMult))
    expect(stage.rewardPreview.farm.xp).toBe(Math.round(FARM_XP * gainMult))
  })

  it("rang 5 : l'XP annoncée ET l'XP créditée montent du même pourcentage", async () => {
    expect(xpPct).toBeGreaterThan(0)
    const expectedFirstClear = Math.round(FIRST_CLEAR_XP * (1 + xpPct / 100) * gainMult)
    const expectedFarm = Math.round(FARM_XP * (1 + xpPct / 100) * gainMult)

    const { userId, cookies } = await registerAndLogin('Bonus')
    const teamId = await makeTeam('Xp', userId)
    await prisma.teamPerk.create({
      data: { teamId, key: 'xp', rank: 5 },
    })

    // Annoncé.
    const preview = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    expect(preview.statusCode).toBe(200)
    const stage = findOwnStage(preview.json())
    expect(stage.rewardPreview.firstClear.xp).toBe(expectedFirstClear)
    expect(stage.rewardPreview.farm.xp).toBe(expectedFarm)

    // Réellement crédité (premier clear de CE joueur sur 1-4).
    await deployWinningTeam(userId, cookies)
    const battle = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stageId}/battle`,
      headers: { cookie: cookies },
    })
    expect(battle.statusCode).toBe(200)
    const body = battle.json()
    expect(body.won).toBe(true)
    expect(body.rewards.isFirstClear).toBe(true)
    expect(body.rewards.xp).toBe(expectedFirstClear)
  })

  // Site DISTINCT de `attackStage` (revue coordinateur) : `sweepStage` a son
  // propre calcul de l'XP farm bonusée, jamais exercé par le test de combat
  // ci-dessus. Le sweep ne simule aucun combat — pas de `deployWinningTeam`
  // nécessaire — mais exige que le stage soit DÉJÀ marqué comme cleared,
  // donc `userCampaignProgress.highestIndex` est posé directement à 1.
  it('sweep (runs=1) : rang 5 augmente aussi l\'XP farm créditée', async () => {
    expect(xpPct).toBeGreaterThan(0)
    // Le balayage applique en plus xp.sweepMult sur l'XP farm bonusée.
    const expectedFarm = Math.round(
      Math.round(FARM_XP * (1 + xpPct / 100) * gainMult) * sweepMult,
    )

    const { userId, cookies } = await registerAndLogin('Sweep')
    const teamId = await makeTeam('Sweep', userId)
    await prisma.teamPerk.create({
      data: { teamId, key: 'xp', rank: 5 },
    })
    // Niveau 1-4 déjà battu — highestIndex = 4 = index du stage : condition
    // `isAlreadyCleared` de sweepStage, sans passer par un combat.
    await prisma.userCampaignProgress.upsert({
      where: { userId },
      create: { userId, highestChapter: 1, highestIndex: 4 },
      update: { highestChapter: 1, highestIndex: 4 },
    })

    const sweep = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stageId}/sweep`,
      headers: { cookie: cookies },
      payload: { runs: 1 },
    })
    expect(sweep.statusCode).toBe(200)
    expect(sweep.json().totalXp).toBe(expectedFarm)
  })
})
