import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { CAMPAIGN_TEAM_KEY } from '../../../main/domain/combat/combat-team-keys'
import { mondayOfUtcWeek } from '../../../main/domain/quests/quest-matching'
import { CARD_ROSTER } from '../../../main/domain/content/card-roster'
import {
  campaignEncounter,
  encounterPower,
  stageSize,
} from '../../../main/domain/content/monsters/encounters'
import { cardSpell } from '../../../main/domain/content/spells/catalog'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'
import {
  CAMPAIGN,
  CAMPAIGN_SLOT_FILTER_CLASSIC,
  CAMPAIGN_SLOT_FILTER_TOWER,
} from '../../helpers/equipment-fixture-slots'

describe('Campaign routes', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userCardId: string
  let stage1Id: string
  let stage2Id: string
  let stage3Id: string
  let towerSlotPieceId: string
  let userId: string
  let questId: string
  let achievementId: string

  const suffix = Date.now()
  const email = `camp${suffix}@test.com`
  const password = 'Password123!'
  const username = `campuser${suffix}`

  // G2 (relecture finale, passe 2) : pendant de tower.test.ts — un combat de
  // campagne DOIT toujours faire progresser STAGES_CLEARED_COUNT (source
  // 'CAMPAIGN'), contrairement à un combat de tour.
  const questKey = `campaign_quest_${suffix}`
  // Les trois chemins de drop de campagne (premier passage, ferme d'un
  // combat rejoué, ferme d'un balayage) doivent tous alimenter les quêtes
  // équipement. Cible volontairement haute : une quête complétée cesse de
  // compter (`#applyIncrement` sort tôt sur `existing.completed`), et ce
  // fichier vérifie l'accumulation sur les trois chemins.
  const equipQuestKey = `campaign_equip_quest_${suffix}`
  let equipQuestId: string
  const achievementKey = `campaign_stages_cleared_${suffix}`
  const periodKey = mondayOfUtcWeek(new Date())

  beforeAll(async () => {
    app = await buildTestApp()
    // Le lot de farm est un tirage (pièce, poussière ou énergie) : la suite
    // le fige sur « toujours une pièce » pour rester déterministe. La règle
    // du tirage elle-même est couverte par victory-drop.test.ts.
    await (app as any).iocContainer.configService.set('loot.equipmentPct', 100)
    await (app as any).iocContainer.configService.set('loot.dustPct', 0)
    const { postgresOrm } = (app as any).iocContainer

    // Clean campaign-related tables that aren't in globalSetup TRUNCATE
    await postgresOrm.prisma.battleResult.deleteMany({})
    await postgresOrm.prisma.userCampaignProgress.deleteMany({})
    await postgresOrm.prisma.campaignStage.deleteMany({})

    // Card set + 1 high-stat card so player wins
    const set = await postgresOrm.prisma.cardSet.create({
      data: { nameFr: `CampSet${suffix}`, nameEn: `CampSet${suffix}`, isActive: true },
    })
    const card = await postgresOrm.prisma.card.create({
      data: {
        nameFr: `CampCard${suffix}`,
        nameEn: `CampCard${suffix}`,
        rarity: 'LEGENDARY',
          // Carte du roster : sans code, elle ne peut pas combattre.
          code: 'ANG-030',
        dropWeight: 1,
        setId: set.id,
        // Clé de stockage brute, comme en base : c'est le back qui doit la
        // convertir en URL publique avant de la servir (cf. l'étage 1-3).
        imageUrl: `staging/cards/camp/${suffix}.png`,
      },
    })

    // Some equipment to allow firstClear drop to succeed across rarities.
    // Ces pièces ne sont jamais équipées sur une carte (pool de drop, cf.
    // campaign.domain.ts qui interroge tx.equipment filtré sur
    // CAMPAIGN_EQUIPMENT_SLOTS — d'où le slot classique WEAPON réservé
    // ci-dessous). Slot/setKey réservés dans equipment-fixture-slots.ts
    // (CAMPAIGN).
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `CampEqC${suffix}`,
        nameEn: `CampEqC${suffix}`,
        ...CAMPAIGN,
        rarity: 'COMMON',
        bonuses: { atkFlat: 1 },
        dropWeight: 10,
      },
    })
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `CampEqU${suffix}`,
        nameEn: `CampEqU${suffix}`,
        ...CAMPAIGN,
        rarity: 'UNCOMMON',
        bonuses: { atkFlat: 2 },
        dropWeight: 10,
      },
    })
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `CampEqR${suffix}`,
        nameEn: `CampEqR${suffix}`,
        ...CAMPAIGN,
        rarity: 'RARE',
        bonuses: { atkFlat: 5 },
        dropWeight: 10,
      },
    })
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `CampEqE${suffix}`,
        nameEn: `CampEqE${suffix}`,
        ...CAMPAIGN,
        rarity: 'EPIC',
        bonuses: { atkFlat: 20 },
        dropWeight: 1,
      },
    })
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `CampEqL${suffix}`,
        nameEn: `CampEqL${suffix}`,
        ...CAMPAIGN,
        rarity: 'LEGENDARY',
        bonuses: { atkFlat: 50 },
        dropWeight: 1,
      },
    })

    // Stage 1-1 with very weak enemies so the player wins instantly
    const stage = await postgresOrm.prisma.campaignStage.create({
      data: {
        chapter: 1,
        index: 1,
        labelFr: '1-1',
        labelEn: '1-1',
        isBoss: false,
        order: 1,
        lootTable: {
          firstClear: {
            gold: 200,
            dust: 50,
            xp: 30,
            guaranteedEquipment: { minRarity: 'RARE' },
            guaranteedCard: null,
          },
          farm: {
            gold: 20,
            dust: 3,
            xp: 3,
            equipmentDropChance: 0.0,
            equipmentWeights: { COMMON: 100 },
            cardChance: 0.0,
          },
        },
      },
    })
    stage1Id = stage.id

    // Stage 2 — dédié à la preuve G1 : le pool de drop de campagne ne doit
    // jamais offrir un slot de tour. Catalogue à deux pièces COMMON, une
    // classique (RING) et une de tour (BELT), même dropWeight : si
    // le filtre CAMPAIGN_EQUIPMENT_SLOTS venait à disparaître, la pièce de
    // tour redeviendrait un candidat valide et ce test la verrait sortir.
    await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `SlotFilterClassic${suffix}`,
        nameEn: `SlotFilterClassic${suffix}`,
        ...CAMPAIGN_SLOT_FILTER_CLASSIC,
        rarity: 'COMMON',
        bonuses: { atkFlat: 1 },
        dropWeight: 10,
      },
    })
    const towerPiece = await postgresOrm.prisma.equipment.create({
      data: {
        nameFr: `SlotFilterTower${suffix}`,
        nameEn: `SlotFilterTower${suffix}`,
        ...CAMPAIGN_SLOT_FILTER_TOWER,
        rarity: 'COMMON',
        bonuses: { atkFlat: 1 },
        dropWeight: 10,
      },
    })
    towerSlotPieceId = towerPiece.id

    const stage2 = await postgresOrm.prisma.campaignStage.create({
      data: {
        chapter: 1,
        index: 2,
        labelFr: '1-2',
        labelEn: '1-2',
        isBoss: false,
        order: 2,
        lootTable: {
          firstClear: {
            gold: 10,
            dust: 1,
            xp: 1,
            guaranteedEquipment: null,
            guaranteedCard: null,
          },
          farm: {
            gold: 10,
            dust: 1,
            xp: 1,
            // 100% de chance de drop pour rendre le test déterministe.
            equipmentDropChance: 1.0,
            equipmentWeights: { COMMON: 100 },
            cardChance: 0.0,
          },
        },
      },
    })
    stage2Id = stage2.id

    // Étage 1-3 — le seul à emprunter le chemin du drop de CARTE garanti.
    // `minRarity: 'LEGENDARY'` borne le tirage au sommet de l'échelle, donc à
    // la carte de ce fichier une fois les autres sets désactivés (cf. le test
    // dédié plus bas).
    const stage3 = await postgresOrm.prisma.campaignStage.create({
      data: {
        chapter: 1,
        index: 3,
        labelFr: '1-3',
        labelEn: '1-3',
        isBoss: false,
        order: 3,
        lootTable: {
          firstClear: {
            gold: 10,
            dust: 1,
            xp: 1,
            guaranteedEquipment: null,
            guaranteedCard: { minRarity: 'LEGENDARY' },
          },
          farm: {
            gold: 10,
            dust: 1,
            xp: 1,
            equipmentDropChance: 0.0,
            equipmentWeights: { COMMON: 100 },
            cardChance: 0.0,
          },
        },
      },
    })
    stage3Id = stage3.id

    // Quête hebdo + achievement STAGES_CLEARED_COUNT (pendant du même setup
    // dans tower.test.ts) : preuve G2 qu'un combat de CAMPAGNE, lui,
    // continue de faire progresser les deux. Créés avant tout combat pour
    // que le cache process-level de QuestsDomain les charge (motif
    // quest-progress.test.ts).
    const quest = await postgresOrm.prisma.quest.create({
      data: {
        key: questKey,
        nameFr: `Quête campagne ${suffix}`,
        nameEn: `Quête campagne ${suffix}`,
        descriptionFr: 'Test: un combat de campagne compte pour une quête',
        descriptionEn: 'Test: un combat de campagne compte pour une quête',
        period: 'WEEKLY',
        criterion: { event: 'STAGE_CLEARED', target: 1 },
        isActive: true,
      },
    })
    questId = quest.id

    const equipQuest = await postgresOrm.prisma.quest.create({
      data: {
        key: equipQuestKey,
        nameFr: `Quête butin campagne ${suffix}`,
        nameEn: `Quête butin campagne ${suffix}`,
        descriptionFr: 'Test: les drops de campagne comptent pour une quête',
        descriptionEn: 'Test: les drops de campagne comptent pour une quête',
        period: 'ONESHOT',
        criterion: { event: 'EQUIPMENT_OBTAINED', target: 999 },
        isActive: true,
      },
    })
    equipQuestId = equipQuest.id
    const achievement = await postgresOrm.prisma.achievement.create({
      data: {
        key: achievementKey,
        nameFr: `Étages franchis (test campagne) ${suffix}`,
        nameEn: `Étages franchis (test campagne) ${suffix}`,
        descriptionFr: 'Test: un combat de campagne doit compter ici',
        descriptionEn: 'Test: un combat de campagne doit compter ici',
        criterion: { type: 'STAGES_CLEARED_COUNT', threshold: 100 },
        isActive: true,
      },
    })
    achievementId = achievement.id

    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username, email, password },
    })
    expect(reg.statusCode).toBe(201)
    const user = await postgresOrm.prisma.user.update({
      where: { email },
      // Bump combatPoints to a high value so battle + sweep×3 on stage 1
      // AND battle + sweep×10 on stage 2 (G1 slot-filter proof) never trip
      // the stamina gate, regardless of how the global combat.battleCost /
      // combat.sweepCost configuration evolves.
      data: { emailVerifiedAt: new Date(), combatPoints: 300 },
    })
    userId = user.id

    const uc = await postgresOrm.prisma.userCard.create({
      data: {
        userId: user.id,
        cardId: card.id,
        quantity: 1,
        level: 60,
        palier: 6,
      },
    })
    userCardId = uc.id

    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    })
    cookies = loginRes.headers['set-cookie'] as string

    // Deploy team
    await setCombatTeam(app, cookies, CAMPAIGN_TEAM_KEY, [userCardId])
  })

  afterAll(async () => {
    const { postgresOrm } = (app as any).iocContainer
    // Nettoyage dans l'ordre des FK (motif quest-progress.test.ts).
    await postgresOrm.prisma.userReward.deleteMany({
      where: { userId, source: 'QUEST', sourceId: { startsWith: `${questKey}:` } },
    })
    const bonus = await postgresOrm.prisma.userReward.findFirst({
      where: { userId, source: 'QUEST', sourceId: `weekly-bonus:${periodKey}` },
    })
    if (bonus) {
      await postgresOrm.prisma.userReward.delete({ where: { id: bonus.id } })
      await postgresOrm.prisma.reward.deleteMany({ where: { id: bonus.rewardId } })
    }
    await postgresOrm.prisma.userQuest.deleteMany({ where: { questId } })
    await postgresOrm.prisma.quest.deleteMany({ where: { key: questKey } })
    await postgresOrm.prisma.userQuest.deleteMany({
      where: { questId: equipQuestId },
    })
    await postgresOrm.prisma.quest.deleteMany({ where: { key: equipQuestKey } })
    await postgresOrm.prisma.userAchievementProgress.deleteMany({
      where: { achievementId },
    })
    await postgresOrm.prisma.userAchievement.deleteMany({ where: { achievementId } })
    await postgresOrm.prisma.achievement.deleteMany({ where: { key: achievementKey } })
    await (app as any).iocContainer.configService.set('loot.equipmentPct', 60)
    await (app as any).iocContainer.configService.set('loot.dustPct', 30)
    await app.close()
  })

  it('GET /campaign — returns stage 1-1 as current', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      highestChapter: number
      highestIndex: number
      chapters: { chapter: number; stages: { id: string; status: string }[] }[]
    }
    expect(body.highestChapter).toBe(1)
    expect(body.highestIndex).toBe(0)
    const stage = body.chapters
      .flatMap((c) => c.stages)
      .find((s) => s.id === stage1Id)
    expect(stage?.status).toBe('current')
  })

  it('GET /prep — le plateau et les deux équipes posées, sans débit d’énergie', async () => {
    const prisma = (app as any).iocContainer.postgresOrm.prisma
    const energy = async () =>
      (await prisma.userCard.findUniqueOrThrow({
        where: { id: userCardId },
        include: { user: true },
      })).user.combatPoints
    const before = await energy()
    const res = await app.inject({
      method: 'GET',
      url: `/campaign/stages/${stage1Id}/prep`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      board: { id: string; obstacles: unknown[]; holes: unknown[] }
      teamA: { id: string; cell: { q: number } }[]
      teamB: { id: string; cell: { q: number } }[]
      log?: unknown
    }
    expect(body.board).toMatchObject({ id: 'plain', theme: 'meadow', obstacles: [], holes: [] })
    expect((body.board as unknown as { cells: unknown[] }).cells).toHaveLength(37)
    expect(body.teamA.map((u) => u.id)).toEqual(['A0'])
    expect(body.teamA[0]?.cell.q).toBeLessThan(0)
    expect(body.teamB.length).toBeGreaterThan(0)
    expect(body.teamB.every((u) => u.cell.q > 0)).toBe(true)
    expect(body.log).toBeUndefined()
    expect(await energy()).toBe(before)
  })

  it('GET /prep exige une session', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/campaign/stages/${stage1Id}/prep`,
    })
    expect(res.statusCode).toBe(401)
  })

  it('POST /battle — wins stage 1 with firstClear rewards', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/battle`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      won: boolean
      rewards: { isFirstClear: boolean; gold: number; dust: number; xp: number } | null
      durationMs: number
      teamA: { id: string; cell: { q: number; r: number }; spell?: { id: string }; archetype?: string | null }[]
      teamB: { id: string; name?: string; nameEn?: string; cell: { q: number; r: number } }[]
      log: { type: string }[]
    }
    expect(body.won).toBe(true)
    expect(body.rewards?.isFirstClear).toBe(true)
    expect(body.rewards?.gold).toBe(200)
    expect(body.rewards?.dust).toBe(50)
    // 30 XP de table × xp.gainMult 0,75.
    expect(body.rewards?.xp).toBe(23)
    // Le combat est celui du moteur de grille : la carte du joueur placée,
    // avec le sort et le rôle de sa fiche de roster, face aux monstres du
    // niveau 1-1.
    expect(body.teamA.map((u) => u.id)).toEqual(['A0'])
    expect(body.teamA[0]?.cell.q).toBeLessThan(0)
    expect(body.teamA[0]?.spell?.id).toBe(cardSpell('ANG-030').spell.id)
    // Le sort porte son nom, dans la langue de la requête : l'anglais par défaut.
    expect((body.teamA[0] as { spellName?: string }).spellName).toBe(
      cardSpell('ANG-030').nameEn,
    )
    expect(body.teamA[0]?.archetype).toBe(CARD_ROSTER['ANG-030']?.archetype)
    expect(body.teamB.map((u) => u.id)).toEqual(
      campaignEncounter(1, 1).map((u) => u.id),
    )
    expect(body.teamB).toHaveLength(stageSize(1))
    expect(body.teamB.every((u) => u.cell.q > 0)).toBe(true)
    // Chaque ennemi porte un nom, et un seul : celui de la langue demandée.
    expect(body.teamB.every((u) => u.name && u.nameEn === undefined)).toBe(true)
    // Le chapitre 1 se joue en plaine.
    expect((res.json() as { board: unknown }).board).toMatchObject({ id: 'plain', theme: 'meadow', obstacles: [], holes: [] })
    const list = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    const stages = (
      list.json() as {
        chapters: { theme: string; stages: { chapter: number; boardId: string }[] }[]
      }
    ).chapters.flatMap((c) => c.stages)
    expect(stages.length).toBeGreaterThan(0)
    expect(stages.every((s) => typeof s.boardId === 'string')).toBe(true)
    const first = stages.filter((s) => s.chapter === 1)
    expect(first.length).toBeGreaterThan(0)
    expect(first.every((s) => s.boardId === 'plain')).toBe(true)
    expect((list.json() as { chapters: { theme: string }[] }).chapters[0]?.theme).toBe('meadow')
    // Chaque plateau annoncé se dessine par son identifiant.
    const boards = (
      await app.inject({ method: 'GET', url: '/combat/boards', headers: { cookie: cookies } })
    ).json() as { boards: { id: string; cells: unknown[] }[] }
    const known = new Set(boards.boards.map((b) => b.id))
    expect(stages.every((s) => known.has(s.boardId))).toBe(true)
    expect(boards.boards.every((b) => b.cells.length > 0)).toBe(true)
    expect(body.durationMs).toBeGreaterThan(0)
    expect(body.log.at(-1)?.type).toBe('WIN')
  })

  it('GET /campaign — les ennemis et la puissance d’un niveau viennent du contenu de grille', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    const stage = (
      res.json() as {
        chapters: {
          stages: {
            id: string
            recommendedPower: number
            enemies: { id: string; power: number }[]
          }[]
        }[]
      }
    ).chapters
      .flatMap((c) => c.stages)
      .find((s) => s.id === stage1Id)
    const encounter = campaignEncounter(1, 1)
    expect(stage?.enemies.map((e) => e.id)).toEqual(encounter.map((u) => u.id))
    expect(stage?.recommendedPower).toBe(encounterPower(encounter))
  })

  it('un niveau que le contenu du jeu ne décrit pas n’est ni montré ni jouable', async () => {
    const prisma = (app as any).iocContainer.postgresOrm.prisma
    const stray = await prisma.campaignStage.create({
      data: {
        chapter: 77,
        index: 1,
        labelFr: '77-1',
        labelEn: '77-1',
        isBoss: false,
        order: 7701,
        lootTable: {},
      },
    })
    try {
      const view = await app.inject({
        method: 'GET',
        url: '/campaign',
        headers: { cookie: cookies },
      })
      expect(view.statusCode).toBe(200)
      expect(
        (view.json() as { chapters: { chapter: number }[] }).chapters.map(
          (c) => c.chapter,
        ),
      ).not.toContain(77)
      const fight = await app.inject({
        method: 'POST',
        url: `/campaign/stages/${stray.id}/battle`,
        headers: { cookie: cookies },
      })
      // Verrouillé (403) ou introuvable (404) selon la progression du joueur :
      // dans les deux cas un refus net, jamais une erreur serveur.
      expect([403, 404]).toContain(fight.statusCode)
    } finally {
      await prisma.campaignStage.delete({ where: { id: stray.id } })
    }
  })

  it('POST /battle — une carte sans code de roster est refusée, sans débit d’énergie', async () => {
    const prisma = (app as any).iocContainer.postgresOrm.prisma
    const owner = await prisma.userCard.findUniqueOrThrow({
      where: { id: userCardId },
      include: { card: true },
    })
    // Dans un set inactif : la carte ne doit pas entrer dans le butin.
    const shelf = await prisma.cardSet.create({
      data: { nameFr: `SansCode${suffix}`, nameEn: `NoCode${suffix}`, isActive: false },
    })
    const loose = await prisma.card.create({
      data: {
        nameFr: `SansCode${suffix}`,
        nameEn: `NoCode${suffix}`,
        rarity: 'COMMON',
        setId: shelf.id,
      },
    })
    const uc = await prisma.userCard.create({
      data: { userId: owner.userId, cardId: loose.id },
    })
    await setCombatTeam(app, cookies, CAMPAIGN_TEAM_KEY, [userCardId, uc.id])
    const energy = async () =>
      (await prisma.user.findUniqueOrThrow({ where: { id: owner.userId } }))
        .combatPoints
    const before = await energy()
    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/battle`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().message).toContain(`NoCode${suffix}`)
    expect(await energy()).toBe(before)
    await setCombatTeam(app, cookies, CAMPAIGN_TEAM_KEY, [userCardId])
  })

  it('la pièce de premier passage ci-dessus fait progresser une quête EQUIPMENT_OBTAINED', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const uq = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId: equipQuestId, periodKey: 'oneshot' },
    })
    expect(uq).not.toBeNull()
    expect(uq!.progress).toBe(1)
  })

  it('le combat de campagne ci-dessus compte pour la quête ET pour le compteur STAGES_CLEARED_COUNT (G2)', async () => {
    const { postgresOrm } = (app as any).iocContainer

    const uq = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId, periodKey },
    })
    expect(uq).not.toBeNull()
    expect(uq!.progress).toBe(1)
    expect(uq!.completed).toBe(true)

    const progress = await postgresOrm.prisma.userAchievementProgress.findUnique(
      {
        where: { userId_achievementId: { userId, achievementId } },
      },
    )
    // Contrairement à tower.test.ts : une source CAMPAIGN doit incrémenter
    // STAGES_CLEARED_COUNT.
    expect(progress).not.toBeNull()
    expect(progress!.progress).toBe(1)
  })

  it('GET /campaign after first clear — stage marked cleared', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/campaign',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      highestIndex: number
      chapters: { stages: { id: string; status: string }[] }[]
    }
    expect(body.highestIndex).toBe(1)
    const stage = body.chapters
      .flatMap((c) => c.stages)
      .find((s) => s.id === stage1Id)
    expect(stage?.status).toBe('cleared')
  })

  it('POST /battle on cleared stage — farm rewards', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/battle`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      won: boolean
      rewards: { isFirstClear: boolean; gold: number } | null
    }
    expect(body.won).toBe(true)
    expect(body.rewards?.isFirstClear).toBe(false)
    expect(body.rewards?.gold).toBe(20)
  })

  it('POST /sweep — 3 runs of farm rewards', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const before = await postgresOrm.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { xp: true, level: true },
    })
    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/sweep`,
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { runs: 3 },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      runs: number
      totalGold: number
      totalDust: number
      dustDrops: number[]
      energyDrops: number[]
      totalXp: number
      xpBefore: number
      levelBefore: number
      runLots: {
        outcome: string
        dust: number
        energy: number
        equipmentIndex: number | null
      }[]
      energySpent: number
    }
    expect(body.runs).toBe(3)
    expect(body.totalGold).toBe(60)
    // Le lot de chaque passage est une pièce (tirage figé) : pas de poussière.
    expect(body.totalDust).toBe(0)
    // Un lot par passage : ni poussière ni énergie quand chacun est une pièce.
    expect(body.dustDrops).toEqual([])
    expect(body.energyDrops).toEqual([])
    // 3 XP farm × xp.gainMult 0,75 = 2, × xp.sweepMult 0,5 = 1 par passage.
    expect(body.totalXp).toBe(3)
    // L'état d'AVANT gain voyage avec la réponse : sans lui le front ne peut
    // pas savoir que le balayage a fait passer un niveau, et la célébration
    // ne se jouait qu'au tirage de cartes.
    expect(body.xpBefore).toBe(before.xp)
    expect(body.levelBefore).toBe(before.level)
    // Un lot par passage, dans l'ordre : chacun est une pièce ici.
    expect(body.runLots).toHaveLength(3)
    for (const lot of body.runLots) {
      // Le balayage ne simule pas encore : chaque passage est une victoire.
      expect(lot.outcome).toBe('WIN')
      expect(lot.dust).toBe(0)
      expect(lot.energy).toBe(0)
    }
    expect(body.energySpent).toBeGreaterThan(0)
  })

  it('POST /sweep on stage 2 — never drops a tower-slot equipment (G1)', async () => {
    // Clear stage 2 first (sweep requires a cleared stage).
    const battleRes = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage2Id}/battle`,
      headers: { cookie: cookies },
    })
    expect(battleRes.statusCode).toBe(200)
    expect((battleRes.json() as { won: boolean }).won).toBe(true)

    const sweepRes = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage2Id}/sweep`,
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { runs: 10 },
    })
    expect(sweepRes.statusCode).toBe(200)
    const body = sweepRes.json() as {
      equipmentDrops: { equipmentId: string; rarity: string }[]
    }
    // Lot de farm figé sur une pièce → un drop par passage.
    expect(body.equipmentDrops).toHaveLength(10)

    // Le catalogue de drop de campagne interroge TOUTE la table Equipment
    // (filtrée par slot) : la suite e2e partage la même base, donc d'autres
    // fichiers ont pu créer d'autres pièces COMMON de slot classique. On ne
    // peut donc pas affirmer sur quelle pièce précise le tirage retombe —
    // seulement qu'il ne retombe JAMAIS sur la pièce canari
    // `towerSlotPieceId` (slot BELT), et que chaque pièce tirée est bien
    // sur un slot classique.
    const { postgresOrm } = (app as any).iocContainer
    const droppedIds = [...new Set(body.equipmentDrops.map((d) => d.equipmentId))]
    const droppedPieces = await postgresOrm.prisma.equipment.findMany({
      where: { id: { in: droppedIds } },
      select: { id: true, slot: true },
    })
    for (const drop of body.equipmentDrops) {
      expect(drop.equipmentId).not.toBe(towerSlotPieceId)
    }
    for (const piece of droppedPieces) {
      expect(['WEAPON', 'ARMOR', 'RING']).toContain(piece.slot)
    }
  })

  // 15 = le drop garanti de premier passage de l'étage 1 (vérifié plus haut)
  // + le combat rejoué de l'étage 1 et son balayage de 3 passages (le lot de
  // farm est figé sur une pièce) + les 10 drops du balayage de l'étage 2.
  // Le premier passage de l'étage 2 a `guaranteedEquipment: null`.
  it('les drops de balayage font progresser la quête EQUIPMENT_OBTAINED', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const uq = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId: equipQuestId, periodKey: 'oneshot' },
    })
    expect(uq!.progress).toBe(15)
  })

  // Troisième chemin de drop : un combat REJOUÉ sur un étage déjà franchi
  // passe par la branche ferme d'`#applyRewards`, distincte de celle du
  // premier passage et de celle du balayage.
  it('le drop de ferme d un combat rejoué fait progresser la quête EQUIPMENT_OBTAINED', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const before = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId: equipQuestId, periodKey: 'oneshot' },
    })

    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage2Id}/battle`,
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      won: boolean
      rewards: { isFirstClear: boolean } | null
    }
    expect(body.won).toBe(true)
    expect(body.rewards?.isFirstClear).toBe(false)

    const after = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId: equipQuestId, periodKey: 'oneshot' },
    })
    expect(after!.progress).toBe(before!.progress + 1)
  })

  // Le front nourrit directement un `<img>` avec `rewards.cardDrop.imageUrl`
  // (popup de victoire, battle.$stageId.tsx). Servir la clé de stockage brute
  // au lieu de l'URL publique donne une source relative à la page courante,
  // donc une carte sans illustration — c'est le bug que ce test verrouille.
  it('POST /battle — le drop de carte sort en URL publique, pas en clé de stockage', async () => {
    const { postgresOrm, storageClient } = (app as any).iocContainer

    // Le pool de cartes garanties interroge toute la table Card (filtrée sur
    // les sets actifs) et la suite e2e partage une base : on désactive le
    // temps du combat les sets des autres fichiers pour que le tirage ne
    // puisse retomber que sur la carte de celui-ci.
    const otherSets = await postgresOrm.prisma.cardSet.findMany({
      where: { isActive: true, nameFr: { not: `CampSet${suffix}` } },
      select: { id: true },
    })
    const otherSetIds = otherSets.map((cs: { id: string }) => cs.id)
    await postgresOrm.prisma.cardSet.updateMany({
      where: { id: { in: otherSetIds } },
      data: { isActive: false },
    })

    try {
      // L'étage 1-3 ne se déverrouille qu'après les deux précédents. Les tests
      // ci-dessus les franchissent déjà, mais les refranchir ici (rejouer un
      // étage franchi est sans effet sur la progression) garde ce test
      // exécutable seul, via `-t`.
      for (const id of [stage1Id, stage2Id]) {
        const unlock = await app.inject({
          method: 'POST',
          url: `/campaign/stages/${id}/battle`,
          headers: { cookie: cookies },
        })
        expect(unlock.statusCode).toBe(200)
      }

      const res = await app.inject({
        method: 'POST',
        url: `/campaign/stages/${stage3Id}/battle`,
        headers: { cookie: cookies },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json() as {
        won: boolean
        rewards: {
          isFirstClear: boolean
          cardDrop: { cardId: string; imageUrl: string | null } | null
        } | null
      }
      expect(body.won).toBe(true)
      expect(body.rewards?.isFirstClear).toBe(true)

      const drop = body.rewards?.cardDrop
      expect(drop).not.toBeNull()
      const stored = await postgresOrm.prisma.card.findUnique({
        where: { id: drop!.cardId },
        select: { imageUrl: true },
      })
      expect(stored!.imageUrl).toBe(`staging/cards/camp/${suffix}.png`)
      expect(drop!.imageUrl).toBe(storageClient.publicUrl(stored!.imageUrl))
      expect(drop!.imageUrl).toMatch(/^https?:\/\//)
    } finally {
      await postgresOrm.prisma.cardSet.updateMany({
        where: { id: { in: otherSetIds } },
        data: { isActive: true },
      })
    }
  })

  it('POST /battle — refuses 400 when no team deployed', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const noTeamEmail = `noteam${suffix}@test.com`
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `noTeam${suffix}`,
        email: noTeamEmail,
        password,
      },
    })
    expect(reg.statusCode).toBe(201)
    await postgresOrm.prisma.user.update({
      where: { email: noTeamEmail },
      data: { emailVerifiedAt: new Date() },
    })
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: noTeamEmail, password },
    })
    const noTeamCookies = loginRes.headers['set-cookie'] as string

    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/battle`,
      headers: { cookie: noTeamCookies },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /sweep — refuses uncleared stage with 403', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const noClearEmail = `noclear${suffix}@test.com`
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `noClear${suffix}`,
        email: noClearEmail,
        password,
      },
    })
    expect(reg.statusCode).toBe(201)
    await postgresOrm.prisma.user.update({
      where: { email: noClearEmail },
      data: { emailVerifiedAt: new Date() },
    })
    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: noClearEmail, password },
    })
    const noClearCookies = loginRes.headers['set-cookie'] as string

    const res = await app.inject({
      method: 'POST',
      url: `/campaign/stages/${stage1Id}/sweep`,
      headers: { cookie: noClearCookies, 'content-type': 'application/json' },
      payload: { runs: 1 },
    })
    expect(res.statusCode).toBe(403)
  })

  // L'écran de résultat d'un balayage rend EXACTEMENT les mêmes fiches que
  // l'écran de victoire (pièce avec ses stats et son bouton « détruire »,
  // carte dessinée). Il lui faut donc la même charge utile : ce test fige les
  // champs que le rendu partagé consomme, faute de quoi le balayage
  // retomberait sur l'affichage texte qu'il avait avant.
  it('POST /sweep — les drops portent la même charge utile que le combat', async () => {
    const { postgresOrm, storageClient } = (app as any).iocContainer

    // Balayer l'étage 2 en forçant le drop de carte (sa table de ferme est à
    // cardChance 0), et borner le tirage à la carte de ce fichier en
    // désactivant les sets des autres — même motif que le test d'URL
    // publique ci-dessus, la suite e2e partageant une base.
    const stage = await postgresOrm.prisma.campaignStage.findUnique({
      where: { id: stage2Id },
    })
    const originalLoot = stage.lootTable
    const otherSets = await postgresOrm.prisma.cardSet.findMany({
      where: { isActive: true, nameFr: { not: `CampSet${suffix}` } },
      select: { id: true },
    })
    const otherSetIds = otherSets.map((cs: { id: string }) => cs.id)

    try {
      await postgresOrm.prisma.campaignStage.update({
        where: { id: stage2Id },
        data: {
          lootTable: {
            ...originalLoot,
            farm: { ...originalLoot.farm, cardChance: 1.0 },
          },
        },
      })
      await postgresOrm.prisma.cardSet.updateMany({
        where: { id: { in: otherSetIds } },
        data: { isActive: false },
      })

      const res = await app.inject({
        method: 'POST',
        url: `/campaign/stages/${stage2Id}/sweep`,
        headers: { cookie: cookies, 'content-type': 'application/json' },
        payload: { runs: 1 },
      })
      expect(res.statusCode).toBe(200)
      const body = res.json() as {
        equipmentDrops: {
          userEquipmentId: string
          equipmentId: string
          nameFr: string,
          nameEn: string,
          rarity: string
          slot: string
          setKey: string
          level: number
          bonuses: Record<string, number>
          substats: { key: string; value: number }[]
          baseBoost: number
        }[]
        cardDrops: {
          cardId: string
          nameFr: string,
          nameEn: string,
          rarity: string
          wasDuplicate: boolean
          imageUrl: string | null
          element: string | null
          setName: string
        }[]
      }

      // La pièce : son identifiant d'exemplaire existe vraiment (c'est lui
      // que le bouton « détruire » envoie au salvage), et elle porte de quoi
      // dessiner la fiche — emplacement, set, niveau, substats.
      expect(body.equipmentDrops).toHaveLength(1)
      const equip = body.equipmentDrops[0]!
      const userEquip = await postgresOrm.prisma.userEquipment.findUnique({
        where: { id: equip.userEquipmentId },
      })
      expect(userEquip).not.toBeNull()
      expect(userEquip.equipmentId).toBe(equip.equipmentId)
      expect(['WEAPON', 'ARMOR', 'RING']).toContain(equip.slot)
      expect(typeof equip.setKey).toBe('string')
      expect(equip.level).toBe(userEquip.level)
      expect(Array.isArray(equip.substats)).toBe(true)

      // La carte : illustration en URL publique (jamais la clé de stockage)
      // et extension, les deux étant dessinées par la fiche partagée.
      expect(body.cardDrops).toHaveLength(1)
      const card = body.cardDrops[0]!
      const stored = await postgresOrm.prisma.card.findUnique({
        where: { id: card.cardId },
        select: { imageUrl: true },
      })
      expect(stored.imageUrl).toBe(`staging/cards/camp/${suffix}.png`)
      expect(card.imageUrl).toBe(storageClient.publicUrl(stored.imageUrl))
      expect(card.imageUrl).toMatch(/^https?:\/\//)
      expect(card.setName).toBe(`CampSet${suffix}`)
      expect(typeof card.wasDuplicate).toBe('boolean')
    } finally {
      await postgresOrm.prisma.campaignStage.update({
        where: { id: stage2Id },
        data: { lootTable: originalLoot },
      })
      await postgresOrm.prisma.cardSet.updateMany({
        where: { id: { in: otherSetIds } },
        data: { isActive: true },
      })
    }
  })
})
