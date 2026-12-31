import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { type Cell, cellKey } from '../../../main/domain/combat/grid/hex'
import { towerBoard } from '../../../main/domain/content/monsters/encounter-boards'
import { mondayOfUtcWeek } from '../../../main/domain/quests/quest-matching'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'
import {
  TOWER_FIRE_ALL_SETS,
  TOWER_WATER_ALL_SETS,
} from '../../helpers/equipment-fixture-slots'

describe('routes de tour', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let cookies: string
  let userCardId: string
  // Deuxième UserCard du MÊME joueur — sert à distinguer l'équipe de
  // campagne de l'équipe de tour dans le test « la tour de Braise combat
  // avec SON équipe ».
  let otherUserCardId: string
  // Troisième UserCard du MÊME joueur — équipe propre à la tour de l'ONDE
  // (WATER), distincte à la fois de `userCardId` (tour de Braise) et de
  // `otherUserCardId` (campagne). Garde contre une régression qui figerait
  // `towerTeamKey(element)` sur un seul élément.
  let waterUserCardId: string
  let userId: string
  // Cookies d'un joueur inscrit dans ce fichier et n'ayant JAMAIS posé
  // d'équipe (ni tour, ni campagne dont hériter) — sert le test « refuse le
  // combat quand aucune équipe n'est enregistrée ».
  let freshCookies: string

  const suffix = Date.now()
  const email = `tower${suffix}@test.com`
  const password = 'Password123!'
  const username = `toweruser${suffix}`

  // G2 (relecture finale, passe 2) : preuve bout-en-bout qu'un combat de
  // tour alimente les quêtes mais pas les compteurs de progression de
  // campagne. Quête hebdo dédiée + achievement STAGES_CLEARED_COUNT dédié,
  // vérifiés juste après le combat gagnant plus bas dans ce fichier.
  const questKey = `tower_quest_${suffix}`
  const achievementKey = `tower_stages_cleared_${suffix}`
  const periodKey = mondayOfUtcWeek(new Date())
  let questId: string
  let achievementId: string

  // Le drop d'équipement de tour doit alimenter les quêtes équipement.
  // ONESHOT : toutes les quêtes one-shot sont actives, pas de tirage de 3
  // parmi le pool, donc le suivi est déterministe.
  const equipQuestKey = `tower_equip_quest_${suffix}`
  let equipQuestId: string

  beforeAll(async () => {
    app = await buildTestApp()
    // Le lot de farm est un tirage (pièce, poussière ou énergie) : la suite
    // le fige sur « toujours une pièce » pour rester déterministe. La règle
    // du tirage elle-même est couverte par victory-drop.test.ts.
    await (app as any).iocContainer.configService.set('loot.equipmentPct', 100)
    await (app as any).iocContainer.configService.set('loot.dustPct', 0)
    const { postgresOrm } = (app as any).iocContainer

    // Carte + équipe très forte pour garantir la victoire (motif de
    // campaign.test.ts).
    const set = await postgresOrm.prisma.cardSet.create({
      data: { nameFr: `TowerSet${suffix}`, nameEn: `TowerSet${suffix}`, isActive: true },
    })
    const card = await postgresOrm.prisma.card.create({
      data: {
        nameFr: `TowerCard${suffix}`,
        nameEn: `TowerCard${suffix}`,
        rarity: 'LEGENDARY',
        // Carte du roster : sans code, elle ne peut pas combattre.
        code: 'GOB-035',
        dropWeight: 1,
        setId: set.id,
      },
    })

    // La migration crée déjà les étages 1 à 10 : upsert pour imposer ceux du
    // test.
    // Étage 1 de la tour FEU — ennemi très faible, victoire garantie. Le
    // plancher de premier passage ET les poids de farm ne pointent que sur
    // LEGENDARY : le tirage du set (uniforme parmi les 4) reste aléatoire,
    // mais la rareté ne l'est jamais — un seul candidat existe par set dans
    // le pool ci-dessous, donc n'importe quel set tiré résout toujours.
    await postgresOrm.prisma.towerFloor.upsert({
      where: { element_index: { element: 'FIRE', index: 1 } },
      update: {
        element: 'FIRE',
        index: 1,
        labelFr: 'Étage 1',
        labelEn: 'Étage 1',
        order: 1,
        lootTable: {
          firstClear: {
            gold: 200,
            dust: 50,
            xp: 30,
            guaranteedEquipment: { minRarity: 'LEGENDARY' },
          },
          farm: {
            gold: 20,
            dust: 5,
            xp: 3,
            equipmentWeights: { LEGENDARY: 1 },
          },
        },
      },
      create: {
        element: 'FIRE',
        index: 1,
        labelFr: 'Étage 1',
        labelEn: 'Étage 1',
        order: 1,
        lootTable: {
          firstClear: {
            gold: 200,
            dust: 50,
            xp: 30,
            guaranteedEquipment: { minRarity: 'LEGENDARY' },
          },
          farm: {
            gold: 20,
            dust: 5,
            xp: 3,
            equipmentWeights: { LEGENDARY: 1 },
          },
        },
      },
    })

    // Étage 5 — jamais nettoyé, sert au test d'étage verrouillé. N'a pas
    // besoin d'un lootTable exploitable puisque la demande doit échouer
    // avant tout tirage.
    await postgresOrm.prisma.towerFloor.upsert({
      where: { element_index: { element: 'FIRE', index: 5 } },
      update: {
        element: 'FIRE',
        index: 5,
        labelFr: 'Étage 5',
        labelEn: 'Étage 5',
        order: 5,
        lootTable: {
          firstClear: { gold: 0, dust: 0, xp: 0, guaranteedEquipment: null },
          farm: { gold: 0, dust: 0, xp: 0, equipmentWeights: {} },
        },
      },
      create: {
        element: 'FIRE',
        index: 5,
        labelFr: 'Étage 5',
        labelEn: 'Étage 5',
        order: 5,
        lootTable: {
          firstClear: { gold: 0, dust: 0, xp: 0, guaranteedEquipment: null },
          farm: { gold: 0, dust: 0, xp: 0, equipmentWeights: {} },
        },
      },
    })

    // Pool de drop garanti — slot GLOVES (tour FEU), TOUS les setKeys en
    // LEGENDARY (cf. equipment-fixture-slots.ts pour le pourquoi : le tirage
    // pioche le set uniformément, un set absent fait échouer le combat).
    for (const reservation of TOWER_FIRE_ALL_SETS) {
      await postgresOrm.prisma.equipment.create({
        data: {
          nameFr: `TowerEq-${reservation.setKey}-${suffix}`,
          nameEn: `TowerEq-${reservation.setKey}-${suffix}`,
          ...reservation,
          rarity: 'LEGENDARY',
          bonuses: { atkFlat: 50 },
          dropWeight: 1,
        },
      })
    }

    // Étage 1 de la tour de l'ONDE (WATER) — GARDE contre une régression qui
    // figerait `towerTeamKey(element)` sur une seule valeur : sans un second
    // élément qui combat réellement, la suite resterait verte même si toutes
    // les tours finissaient par lire la même équipe (voir le test plus bas).
    await postgresOrm.prisma.towerFloor.upsert({
      where: { element_index: { element: 'WATER', index: 1 } },
      update: {
        element: 'WATER',
        index: 1,
        labelFr: 'Étage 1',
        labelEn: 'Étage 1',
        order: 1,
        lootTable: {
          firstClear: {
            gold: 200,
            dust: 50,
            xp: 30,
            guaranteedEquipment: { minRarity: 'LEGENDARY' },
          },
          farm: {
            gold: 20,
            dust: 5,
            xp: 3,
            equipmentWeights: { LEGENDARY: 1 },
          },
        },
      },
      create: {
        element: 'WATER',
        index: 1,
        labelFr: 'Étage 1',
        labelEn: 'Étage 1',
        order: 1,
        lootTable: {
          firstClear: {
            gold: 200,
            dust: 50,
            xp: 30,
            guaranteedEquipment: { minRarity: 'LEGENDARY' },
          },
          farm: {
            gold: 20,
            dust: 5,
            xp: 3,
            equipmentWeights: { LEGENDARY: 1 },
          },
        },
      },
    })

    // Pool de drop garanti — slot BOOTS (tour de l'ONDE), TOUS les setKeys.
    for (const reservation of TOWER_WATER_ALL_SETS) {
      await postgresOrm.prisma.equipment.create({
        data: {
          nameFr: `TowerEq-${reservation.setKey}-${suffix}`,
          nameEn: `TowerEq-${reservation.setKey}-${suffix}`,
          ...reservation,
          rarity: 'LEGENDARY',
          bonuses: { defFlat: 50 },
          dropWeight: 1,
        },
      })
    }

    // Quête hebdo STAGE_CLEARED (comme les vraies, quests.ts:128) — doit
    // compter le combat de tour ci-dessous puisqu'elle ne filtre que sur
    // `kind` (quest-matching.ts). Créée AVANT tout combat de la suite pour
    // que le cache process-level de QuestsDomain (vide au boot, TTL 60s)
    // la charge dès le premier trackInTx — même motif que
    // quest-progress.test.ts.
    const quest = await postgresOrm.prisma.quest.create({
      data: {
        key: questKey,
        nameFr: `Quête tour ${suffix}`,
        nameEn: `Quête tour ${suffix}`,
        descriptionFr: 'Test: un combat de tour compte pour une quête',
        descriptionEn: 'Test: un combat de tour compte pour une quête',
        period: 'WEEKLY',
        criterion: { event: 'STAGE_CLEARED', target: 1 },
        isActive: true,
      },
    })
    questId = quest.id

    const equipQuest = await postgresOrm.prisma.quest.create({
      data: {
        key: equipQuestKey,
        nameFr: `Quête butin tour ${suffix}`,
        nameEn: `Quête butin tour ${suffix}`,
        descriptionFr: 'Test: un drop de tour compte pour une quête équipement',
        descriptionEn: 'Test: un drop de tour compte pour une quête équipement',
        period: 'ONESHOT',
        criterion: { event: 'EQUIPMENT_OBTAINED', target: 1 },
        isActive: true,
      },
    })
    equipQuestId = equipQuest.id

    // Achievement STAGES_CLEARED_COUNT — compteur de progression de
    // CAMPAGNE : un combat de tour ne doit JAMAIS créer de ligne de
    // progression pour lui (G2 : source: 'TOWER' fait renvoyer 0 à
    // stageClearedDelta, donc achievements.domain.ts#evaluate court-circuite
    // avant l'upsert de userAchievementProgress).
    const achievement = await postgresOrm.prisma.achievement.create({
      data: {
        key: achievementKey,
        nameFr: `Étages franchis (test tour) ${suffix}`,
        nameEn: `Étages franchis (test tour) ${suffix}`,
        descriptionFr: 'Test: un combat de tour ne compte pas ici',
        descriptionEn: 'Test: un combat de tour ne compte pas ici',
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
      data: { emailVerifiedAt: new Date(), combatPoints: 100 },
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

    // Une ligne UserCard par (joueur, carte) : les deux autres équipes
    // reposent sur des cartes distinctes, aux stats de base identiques.
    const createTwin = (name: string, code: string) =>
      postgresOrm.prisma.card.create({
        data: {
          nameFr: `${name}${suffix}`,
          nameEn: `${name}${suffix}`,
          rarity: 'LEGENDARY',
          code,
          dropWeight: 1,
          setId: set.id,
        },
      })
    const card2 = await createTwin('TowerCard2', 'ANG-029')
    const uc2 = await postgresOrm.prisma.userCard.create({
      data: {
        userId: user.id,
        cardId: card2.id,
        finishes: ['HOLOGRAPHIC'],
        displayedFinish: 'HOLOGRAPHIC',
        quantity: 1,
        level: 1,
        palier: 1,
      },
    })
    otherUserCardId = uc2.id

    // Équipe dédiée à la tour de l'ONDE, niveau et vernis affiché distincts
    // des deux autres (30/BRILLIANT vs 60/NORMAL et 1/HOLOGRAPHIC) pour
    // qu'aucune paire ne puisse se confondre.
    const card3 = await createTwin('TowerCard3', 'DRA-029')
    const uc3 = await postgresOrm.prisma.userCard.create({
      data: {
        userId: user.id,
        cardId: card3.id,
        finishes: ['BRILLIANT'],
        displayedFinish: 'BRILLIANT',
        quantity: 1,
        level: 30,
        palier: 4,
      },
    })
    waterUserCardId = uc3.id

    const loginRes = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email, password },
    })
    cookies = loginRes.headers['set-cookie'] as string

    // Joueur neuf, jamais passé par PUT /combat/teams/:key : sert le test
    // « refuse le combat quand aucune équipe n'est enregistrée ».
    const freshEmail = `tower-fresh${suffix}@test.com`
    const freshReg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: {
        username: `towerfresh${suffix}`,
        email: freshEmail,
        password,
      },
    })
    expect(freshReg.statusCode).toBe(201)
    await postgresOrm.prisma.user.update({
      where: { email: freshEmail },
      data: { emailVerifiedAt: new Date() },
    })
    const freshLogin = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: freshEmail, password },
    })
    freshCookies = freshLogin.headers['set-cookie'] as string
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

  it('GET /tower exige une session', async () => {
    const res = await app.inject({ method: 'GET', url: '/tower' })
    expect(res.statusCode).toBe(401)
  })

  it('GET /tower/:element exige une session', async () => {
    const res = await app.inject({ method: 'GET', url: '/tower/FIRE' })
    expect(res.statusCode).toBe(401)
  })

  it('POST .../battle exige une session', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
    })
    expect(res.statusCode).toBe(401)
  })

  it('GET /tower liste les 4 tours avec leur progression et leur slot', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      towers: {
        element: string
        slot: string
        highestFloor: number
        totalFloors: number
      }[]
    }
    expect(body.towers).toHaveLength(4)
    expect(body.towers.map((t) => t.element).sort()).toEqual([
      'EARTH',
      'FIRE',
      'NATURE',
      'WATER',
    ])
    const fire = body.towers.find((t) => t.element === 'FIRE')
    expect(fire?.highestFloor).toBe(0)
    expect(fire?.totalFloors).toBe(25)
    expect(fire?.slot).toBe('GLOVES')
  })

  it('GET /tower/LIGHT refuse un élément hors du cycle', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/LIGHT',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })

  it('GET /tower/DARK refuse un élément hors du cycle', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/DARK',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })

  it('POST /tower/LIGHT/1/battle refuse un élément hors du cycle', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/LIGHT/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })

  it('refuse un étage verrouillé (au niveau domaine, pas seulement l’équipe vide)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/5/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })

  // Les cas de validation de la composition d'équipe (vide, doublons, plus de
  // 3 cartes) vivent désormais sur PUT /combat/teams/:key — déjà couverts par
  // team.test.ts — puisque `setForKey` est le SEUL point d'écriture d'une
  // équipe. Ici, on ne teste plus que l'ABSENCE d'équipe.
  it('refuse le combat quand aucune équipe n’est enregistrée', async () => {
    // Joueur neuf : ni équipe de tour, ni équipe de campagne dont hériter.
    // 'accept-language': 'fr' — le message vérifié plus bas est le texte
    // français d'origine (task-6-brief.md « reprends les messages à
    // l'identique ») ; depuis le catalogue bilingue (tâche 6), une requête
    // sans en-tête reçoit l'anglais (locale par défaut).
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
      headers: { cookie: freshCookies, 'accept-language': 'fr' },
    })
    expect(res.statusCode).toBe(400)
    // Épingle la RAISON du refus : un 400 générique (énergie insuffisante,
    // étage verrouillé) ne prouverait rien sur l'absence d'équipe. Ce joueur
    // neuf a 60 points de combat par défaut (largement assez) et l'étage 1
    // n'est jamais verrouillé pour un premier passage — seule l'absence
    // d'équipe peut expliquer ce refus.
    expect(res.json().message).toContain('équipe')
  })

  it('GET /tower/FIRE — étage 1 disponible, étage 5 verrouillé', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/FIRE',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      element: string
      highestFloor: number
      floors: { index: number; status: string; label: string }[]
    }
    expect(body.element).toBe('FIRE')
    expect(body.highestFloor).toBe(0)
    expect(body.floors.find((f) => f.index === 1)?.status).toBe('current')
    // Chaque étage annonce son propre plateau.
    expect(
      (body.floors as unknown as { index: number; boardId: string }[]).every(
        (f) => f.boardId === towerBoard('FIRE', f.index).id,
      ),
    ).toBe(true)
    expect(body.floors.find((f) => f.index === 5)?.status).toBe('locked')
  })

  // Le domaine calculait `rewardPreview` mais le schéma Zod de réponse ne le
  // déclarait pas : fastify-type-provider-zod retire les clés non déclarées,
  // la fenêtre de préparation recevait `undefined` et plantait sur
  // `rp.rarityWeights`. Le test interroge la ROUTE, seul endroit où le
  // filtrage de sérialisation se produit — un test du domaine seul serait
  // passé au vert tout du long.
  it('GET /tower/:element — chaque étage annonce son butin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/FIRE',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      floors: {
        index: number
        rewardPreview?: {
          gold: number
          dust: number
          xp: number
          guaranteedMinRarity: string | null
          rarityWeights: Record<string, number>
        }
      }[]
    }
    for (const floor of body.floors) {
      expect(floor.rewardPreview).toBeDefined()
    }
    // Étage 1 jamais franchi : un plancher de rareté garanti et AUCUN poids de
    // farm — c'est la branche que la fenêtre de préparation affiche, et celle
    // qui plantait. La rareté exacte vient de la fixture d'étage ci-dessus, on
    // n'y touche pas : ce test porte sur la forme du contrat, pas sur le
    // barème.
    const premier = body.floors.find((f) => f.index === 1)?.rewardPreview
    expect(premier?.gold).toBeGreaterThan(0)
    expect(premier?.guaranteedMinRarity).not.toBeNull()
    expect(premier?.rarityWeights).toEqual({})
  })

  it('POST /tower/FIRE/1/battle — gagne, récompenses de premier passage et pièce garantie', async () => {
    await setCombatTeam(app, cookies, 'tower:FIRE', [userCardId])
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      won: boolean
      log: unknown[]
      rewards: {
        gold: number
        dust: number
        xp: number
        isFirstClear: boolean
        equipmentDrop: { userEquipmentId: string; rarity: string } | null
      } | null
      durationMs: number
      log: { type: string }[]
      teamA: { id: string; cell: { q: number; r: number } }[]
      teamB: { id: string; name?: string; element: string; cell: { q: number; r: number } }[]
    }
    expect(body.won).toBe(true)
    expect(body.rewards?.isFirstClear).toBe(true)
    expect(body.rewards?.gold).toBe(200)
    expect(body.rewards?.dust).toBe(50)
    // 30 XP de table × xp.gainMult 0,75.
    expect(body.rewards?.xp).toBe(23)
    expect(body.rewards?.equipmentDrop?.rarity).toBe('LEGENDARY')
    expect(typeof body.rewards?.equipmentDrop?.userEquipmentId).toBe('string')
    expect(Array.isArray(body.log)).toBe(true)
    // Le combat est celui du moteur de grille : cinq monstres de l'élément
    // de la tour, placés en face.
    expect(body.teamA.map((u) => u.id)).toEqual(['A0'])
    expect(body.teamB).toHaveLength(5)
    expect(body.teamB.every((u) => u.element === 'FIRE' && u.cell.q > 0)).toBe(true)
    expect(body.teamB.every((u) => u.name)).toBe(true)
    // Le plateau de l'étage, au décor de la tour de Feu.
    const board = (res.json() as { board: { id: string; theme: string } }).board
    expect(board.id).toBe(towerBoard('FIRE', 1).id)
    expect(board.theme).toBe('forge')
    expect(body.log.at(-1)?.type).toBe('WIN')
    expect(body.durationMs).toBeGreaterThan(0)
  })

  it('GET /tower/FIRE/2/prep — les équipes sont assises sur le plateau de l’étage', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/FIRE/2/prep',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      board: { id: string; obstacles: Cell[]; holes: Cell[] }
      teamA: { cell: Cell }[]
      teamB: { cell: Cell }[]
    }
    const board = towerBoard('FIRE', 2)
    expect(body.board.id).toBe(board.id)
    expect(body.board.id).not.toBe('plain')
    const cells = new Set(board.cells.map(cellKey))
    expect(body.teamA.length).toBeGreaterThan(0)
    expect(body.teamB).toHaveLength(5)
    for (const unit of [...body.teamA, ...body.teamB]) {
      expect(cells.has(cellKey(unit.cell))).toBe(true)
    }
    expect(
      new Set(body.teamB.map((u) => cellKey(u.cell))).size,
    ).toBe(5)
  })

  it('GET .../prep exige une session et un étage qui existe', async () => {
    expect(
      (await app.inject({ method: 'GET', url: '/tower/FIRE/1/prep' })).statusCode,
    ).toBe(401)
    const res = await app.inject({
      method: 'GET',
      url: '/tower/FIRE/99/prep',
      headers: { cookie: cookies },
    })
    expect([400, 404]).toContain(res.statusCode)
  })

  it('une tour sans équipe propre joue l’équipe de campagne, placement compris', async () => {
    const cell = { q: -3, r: 2 }
    const put = await app.inject({
      method: 'PUT',
      url: '/combat/teams/campaign',
      headers: { cookie: cookies },
      payload: { userCardIds: [userCardId], cells: [cell] },
    })
    expect(put.statusCode).toBe(200)
    await app.inject({
      method: 'DELETE',
      url: '/combat/teams/tower:FIRE',
      headers: { cookie: cookies },
    })
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    expect(
      (res.json() as { teamA: { cell: unknown }[] }).teamA.map((u) => u.cell),
    ).toEqual([cell])
    await setCombatTeam(app, cookies, 'tower:FIRE', [userCardId])
  })

  it('le combat de tour ci-dessus compte pour la quête mais pas pour le compteur de campagne (G2)', async () => {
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
    // Aucune ligne créée : achievements.domain.ts#evaluate court-circuite
    // avant l'upsert dès que stageClearedDelta renvoie 0 (source TOWER).
    expect(progress).toBeNull()
  })

  it('la pièce garantie ci-dessus fait progresser une quête EQUIPMENT_OBTAINED', async () => {
    const { postgresOrm } = (app as any).iocContainer

    const uq = await postgresOrm.prisma.userQuest.findFirst({
      where: { userId, questId: equipQuestId, periodKey: 'oneshot' },
    })
    expect(uq).not.toBeNull()
    expect(uq!.progress).toBe(1)
    expect(uq!.completed).toBe(true)
  })

  it('la tour de Braise combat avec SON équipe, pas celle de la campagne', async () => {
    await setCombatTeam(app, cookies, 'campaign', [otherUserCardId])
    await setCombatTeam(app, cookies, 'tower:FIRE', [userCardId])

    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    // L'identifiant d'unité n'est qu'un label de bataille ('A0', 'A1', …), pas
    // le userCardId — impossible de distinguer les deux équipes dessus. On
    // épingle donc DEUX champs qui divergent entre les deux UserCard de la
    // fixture ci-dessus (mêmes stats de base et rareté — ces champs-là ne
    // distingueraient rien) : `level` (60 contre 1) ET `variant`, le vernis
    // affiché ('NORMAL' contre 'HOLOGRAPHIC'). Un seul champ qui
    // coïnciderait par accident entre les deux fixtures laisserait passer
    // une résolution d'équipe erronée sans que le test ne morde ; les deux
    // ensemble ne peuvent pas coïncider par accident.
    expect(res.json().teamA).toHaveLength(1)
    expect(res.json().teamA[0].level).toBe(60)
    expect(res.json().teamA[0].variant).toBe('NORMAL')
  })

  // GARDE contre une régression de `towerTeamKey` : si cette fonction se
  // figeait un jour sur un élément constant (ex. `towerTeamKey('FIRE')`),
  // TOUTES les tours combattraient avec la même équipe et la fonctionnalité
  // serait vidée de son sens SANS qu'aucun test ne le remarque — le seul
  // autre fichier qui manipule une clé `tower:WATER`
  // (`combat/team.test.ts` / `combat/team-per-mode.test.ts`) ne déclenche
  // jamais de combat. Trois équipes distinctes sont en jeu au moment de ce
  // test : campagne = `otherUserCardId` (niveau 1, HOLOGRAPHIC),
  // `tower:FIRE` = `userCardId` (niveau 60, NORMAL, posée par les deux tests
  // ci-dessus), `tower:WATER` = `waterUserCardId` (niveau 30, BRILLIANT,
  // posée juste en dessous). Un combat WATER qui lirait FIRE ou la campagne
  // par erreur ferait mordre CETTE assertion.
  it("la tour de l'Onde combat avec SA PROPRE équipe (ni le Feu, ni la campagne)", async () => {
    await setCombatTeam(app, cookies, 'tower:WATER', [waterUserCardId])

    const res = await app.inject({
      method: 'POST',
      url: '/tower/WATER/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().teamA).toHaveLength(1)
    expect(res.json().teamA[0].level).toBe(30)
    expect(res.json().teamA[0].variant).toBe('BRILLIANT')
  })

  it('GET /tower/FIRE après la victoire — étage 1 franchi, étage 5 toujours verrouillé', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/tower/FIRE',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      highestFloor: number
      floors: { index: number; status: string }[]
    }
    expect(body.highestFloor).toBe(1)
    expect(body.floors.find((f) => f.index === 1)?.status).toBe('cleared')
    expect(body.floors.find((f) => f.index === 5)?.status).toBe('locked')
  })

  it('POST /tower/FIRE/1/battle — rejoué, récompenses de farm (plus jamais premier passage)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json() as {
      won: boolean
      rewards: { isFirstClear: boolean; gold: number; dust: number; xp: number } | null
    }
    expect(body.won).toBe(true)
    expect(body.rewards?.isFirstClear).toBe(false)
    expect(body.rewards?.gold).toBe(20)
    // Le lot de farm est une pièce (tirage figé) : pas de poussière.
    expect(body.rewards?.dust).toBe(0)
    // 3 XP farm × xp.gainMult 0,75.
    expect(body.rewards?.xp).toBe(2)
  })

  it('POST .../sweep exige une session', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/sweep',
      headers: { 'content-type': 'application/json' },
      payload: { runs: 3 },
    })
    expect(res.statusCode).toBe(401)
  })

  it('refuse de balayer un étage jamais franchi', async () => {
    // L'étage 5 n'a jamais été nettoyé : on ne balaye que ce qu'on a déjà
    // battu, comme la campagne. C'est 403 et non 400 (le verrou d'étage du
    // combat) : l'étage existe et serait jouable un jour, il n'est juste pas
    // encore acquis.
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/5/sweep',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { runs: 3 },
    })
    expect(res.statusCode).toBe(403)
  })

  it('POST /tower/FIRE/1/sweep — 3 passages de farm, 3 pièces garanties', async () => {
    const { postgresOrm } = (app as any).iocContainer
    const before = await postgresOrm.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { xp: true, level: true },
    })
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/sweep',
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
      equipmentDrops: {
        userEquipmentId: string
        rarity: string
        slot: string
        substats: { key: string; value: number }[]
      }[]
      runLots: {
        outcome: string
        dust: number
        energy: number
        equipmentIndex: number | null
        cardIndex: number | null
      }[]
      energySpent: number
      energyRefunded: number
    }
    expect(body.runs).toBe(3)
    // Butin de FARM (20/5/3), jamais celui de premier passage (200/50/30) :
    // un étage déjà franchi ne redonne pas sa prime de découverte.
    expect(body.totalGold).toBe(60)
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
    // La tour garantit UNE pièce par passage — pas un tirage à chance comme
    // la campagne : autant de pièces que de passages, jamais moins.
    expect(body.equipmentDrops).toHaveLength(3)
    for (const drop of body.equipmentDrops) {
      expect(drop.rarity).toBe('LEGENDARY')
      // Slot de la tour FEU, jamais un slot de campagne (§5/§6 design spec).
      expect(drop.slot).toBe('GLOVES')
      // Charge utile complète, celle que la fiche de récompense consomme.
      expect(drop.userEquipmentId).toEqual(expect.any(String))
      expect(drop.substats.length).toBeGreaterThan(0)
    }
    // Détail combat par combat : un lot par passage, dans l'ordre, chaque
    // pièce pointée par son index dans `equipmentDrops`.
    expect(body.runLots).toEqual([
      { outcome: 'WIN', dust: 0, energy: 0, equipmentIndex: 0, cardIndex: null },
      { outcome: 'WIN', dust: 0, energy: 0, equipmentIndex: 1, cardIndex: null },
      { outcome: 'WIN', dust: 0, energy: 0, equipmentIndex: 2, cardIndex: null },
    ])
    expect(body.energySpent).toBeGreaterThan(0)
    expect(body.energyRefunded).toBe(0)
  })

  it('refuse un balayage que le joueur ne peut pas payer', async () => {
    const { postgresOrm } = (app as any).iocContainer
    await postgresOrm.prisma.user.update({
      where: { id: userId },
      data: { combatPoints: 0, lastCombatPointAt: new Date() },
    })
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/1/sweep',
      headers: { cookie: cookies, 'content-type': 'application/json' },
      payload: { runs: 5 },
    })
    expect(res.statusCode).toBe(402)
    await postgresOrm.prisma.user.update({
      where: { id: userId },
      data: { combatPoints: 100 },
    })
  })

  it('refuse toujours un étage verrouillé après avoir franchi le 1', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/tower/FIRE/5/battle',
      headers: { cookie: cookies },
    })
    expect(res.statusCode).toBe(400)
  })
})
