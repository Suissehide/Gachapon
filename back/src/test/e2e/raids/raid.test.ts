import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { gridDamageTo } from '../../../main/domain/combat/grid/grid-damage-log'
import { RAID_TIERS } from '../../../main/domain/content/raid.definitions'
import { MAX_TEAMS_PER_USER } from '../../../main/domain/team/team.domain'
import { DEFAULTS } from '../../../main/infra/config/config.service'
import {
  RAID_BOSS_SIM_HP,
  raidElementForWeek,
  raidWeekKey,
} from '../../../main/domain/raid/raid-rules'
import { buildTestApp } from '../../helpers/build-test-app'
import { setCombatTeam } from '../../helpers/combat-team-fixture'
import { overrideConfig } from '../../helpers/config-overrides'

/**
 * La ligne de boss en base ne donne plus que le nom et l'illustration : le
 * combat joue le boss de raid de l'élément, tel que le contenu le décrit.
 */
const BOSS_APPEARANCE = 'monsters/bosses/BOSS-010'

// PV par membre énormes : aucune attaque de test ne franchit un palier par
// accident. Les paliers sont testés en forçant `hp` directement en base.
const HUGE_HP_PER_MEMBER = 100_000_000

describe('routes de raid', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>
  let restoreConfig: () => Promise<void>
  let prisma: any
  let cookiesA: string
  let cookiesB: string
  let cookiesC: string
  let userIdA: string
  let userIdB: string
  let userIdC: string
  let teamId: string
  let cardIdA: string
  let cardIdB: string
  let cardIdC: string
  let extraCardIdsA: string[]

  const suffix = Date.now()
  const password = 'Password123!'

  async function registerAndLogin(tag: string) {
    const email = `raid${tag}${suffix}@test.com`
    const reg = await app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { username: `raid${tag}${suffix}`, email, password },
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
    return { userId: user.id as string, cookies: login.headers['set-cookie'] as string }
  }

  beforeAll(async () => {
    app = await buildTestApp()
    const { postgresOrm, configService } = (app as any).iocContainer
    prisma = postgresOrm.prisma

    // Cette suite couvre le raid nominal, pas la difficulté progressive
    // (raid-difficulte.test.ts s'en charge) : plancher et bonus neutralisés
    // pour que `maxHp` reste `HUGE_HP_PER_MEMBER × effectif`.
    //
    // `GlobalConfig` est partagée par tout le run : ces quatre clés sont
    // rendues dans l'`afterAll`, faute de quoi `economy-config.e2e.test.ts`
    // tombe ou passe selon l'ordre de Jest — qui dépend de la taille des
    // fichiers, donc bascule dès qu'une suite grossit.
    restoreConfig = await overrideConfig(configService, {
      'raid.baseHpPerMember': HUGE_HP_PER_MEMBER,
      'raid.attacksPerDay': 2,
      'raid.minMembers': 1,
      'raid.levelHpBonusPct': 0,
    })

    const element = raidElementForWeek(raidWeekKey(new Date()))
    await prisma.raidBoss.upsert({
      where: { element },
      create: { element, nameFr: 'Boss de test', nameEn: 'Boss de test', appearance: BOSS_APPEARANCE },
      update: { nameFr: 'Boss de test', nameEn: 'Boss de test', appearance: BOSS_APPEARANCE },
    })
    // Paliers de référence pris sur RAID_TIERS
    // (src/main/domain/content/raid.definitions.ts), pas
    // recopiés : cette suite ne teste pas leur valeur (juste `damage > 0`),
    // et une copie locale divergente réintroduirait la course entre suites
    // sur les lignes `RaidTier` de niveau 0, partagées par toute la base —
    // le premier `beforeAll` à s'exécuter gagne, et un littéral différent
    // du seed aurait fait passer un barème périmé aux suites suivantes.
    for (const t of RAID_TIERS) {
      const existing = await prisma.raidTier.findUnique({
        where: { pct_level: { pct: t.pct, level: 0 } },
      })
      if (!existing) {
        const reward = await prisma.reward.create({
          data: {
            tokens: t.tokens,
            gold: t.gold,
            dust: t.dust,
            cardRarity: t.cardRarity ?? null,
          },
        })
        await prisma.raidTier.create({ data: { pct: t.pct, rewardId: reward.id } })
      }
    }

    const set = await prisma.cardSet.create({
      data: { nameFr: `RaidSet${suffix}`, nameEn: `RaidSet${suffix}`, isActive: true },
    })
    const card = await prisma.card.create({
      data: {
        nameFr: `RaidCard${suffix}`,
        nameEn: `RaidCard${suffix}`,
        rarity: 'LEGENDARY',
        // Carte du roster : sans code, elle ne peut pas combattre.
        code: 'DRE-033',
        dropWeight: 1,
        setId: set.id,
      },
    })

    const a = await registerAndLogin('A')
    const b = await registerAndLogin('B')
    const c = await registerAndLogin('C')
    userIdA = a.userId
    userIdB = b.userId
    cookiesA = a.cookies
    cookiesB = b.cookies
    cookiesC = c.cookies
    userIdC = c.userId

    for (const [uid, setter] of [
      [userIdA, (id: string) => (cardIdA = id)],
      [userIdB, (id: string) => (cardIdB = id)],
      [userIdC, (id: string) => (cardIdC = id)],
    ] as const) {
      const uc = await prisma.userCard.create({
        data: { userId: uid, cardId: card.id, quantity: 1, level: 60, palier: 6 },
      })
      setter(uc.id)
    }

    // Quatre cartes de plus pour A : une équipe de raid en aligne cinq.
    extraCardIdsA = []
    for (const code of ['DEM-031', 'DRA-030', 'DRY-033', 'CEN-035']) {
      const extra = await prisma.card.create({
        data: {
          nameFr: `RaidCard${code}${suffix}`,
          nameEn: `RaidCard${code}${suffix}`,
          rarity: 'LEGENDARY',
          code,
          dropWeight: 1,
          setId: set.id,
        },
      })
      const uc = await prisma.userCard.create({
        data: { userId: userIdA, cardId: extra.id, quantity: 1, level: 60, palier: 6 },
      })
      extraCardIdsA.push(uc.id)
    }

    const team = await app.inject({
      method: 'POST',
      url: '/teams',
      headers: { cookie: cookiesA },
      payload: { name: `RaidTeam${suffix}` },
    })
    expect(team.statusCode).toBe(201)
    teamId = team.json().id
    await prisma.teamMember.create({
      data: { teamId, userId: userIdB, role: 'MEMBER' },
    })
  })

  afterAll(async () => {
    await restoreConfig()
    await app.close()
  })

  it('GET /teams/:id/raid exige une session', async () => {
    const res = await app.inject({ method: 'GET', url: `/teams/${teamId}/raid` })
    expect(res.statusCode).toBe(401)
  })

  it('GET /teams/:id/raid refuse un non-membre', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesC },
    })
    expect(res.statusCode).toBe(403)

    // Le refus doit précéder la création paresseuse : aucune ligne TeamRaid
    // ne doit exister pour cette équipe/semaine après ce rejet.
    const orphan = await prisma.teamRaid.findUnique({
      where: { teamId_weekKey: { teamId, weekKey: raidWeekKey(new Date()) } },
    })
    expect(orphan).toBeNull()
  })

  it('GET /teams/:id/raid crée le raid de la semaine une seule fois', async () => {
    const first = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesA },
    })
    expect(first.statusCode).toBe(200)
    const body = first.json()
    expect(body.weekKey).toBe(raidWeekKey(new Date()))
    expect(body.boss.element).toBe(raidElementForWeek(body.weekKey))
    expect(body.boss.name).toBe('Boss de test')
    expect(body.boss.imageUrl).toContain(BOSS_APPEARANCE)
    expect(body.memberCountAtStart).toBe(2)
    expect(body.maxHp).toBe(HUGE_HP_PER_MEMBER * 2)
    expect(body.hp).toBe(body.maxHp)
    expect(body.damageDone).toBe(0)
    expect(body.killedAt).toBeNull()
    expect(body.tiers.map((t: any) => t.pct)).toEqual([25, 50, 75, 100])
    expect(body.tiers.every((t: any) => t.reached === false)).toBe(true)
    expect(body.tiers[3].reward.cardRarity).toBeNull()
    expect(body.me).toEqual({
      attacksPerDay: 2,
      attacksRemainingToday: 2,
      damage: 0,
      attacks: 0,
    })
    expect(body.contributions).toEqual([])

    const second = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesB },
    })
    expect(second.json().id).toBe(body.id)
  })

  it('une barre au-delà d’un entier 32 bits se lit et s’attaque sans perte', async () => {
    const big = 5_000_000_000
    const raid = await prisma.teamRaid.findFirst({ where: { teamId } })
    await prisma.teamRaid.update({
      where: { id: raid.id },
      data: { maxHp: big, hp: big - 3_000_000_000 },
    })
    const attack = await prisma.raidAttack.create({
      data: {
        raidId: raid.id,
        userId: userIdA,
        damage: 3_000_000_000,
        seed: 'grand-entier',
        userCardIds: [],
      },
    })
    try {
      const view = await app.inject({
        method: 'GET',
        url: `/teams/${teamId}/raid`,
        headers: { cookie: cookiesA },
      })
      expect(view.statusCode).toBe(200)
      expect(view.json().maxHp).toBe(big)
      expect(view.json().hp).toBe(2_000_000_000)
      expect(view.json().damageDone).toBe(3_000_000_000)
      expect(view.json().me.damage).toBe(3_000_000_000)
    } finally {
      await prisma.raidAttack.delete({ where: { id: attack.id } })
      await prisma.teamRaid.update({
        where: { id: raid.id },
        data: { maxHp: HUGE_HP_PER_MEMBER * 2, hp: HUGE_HP_PER_MEMBER * 2 },
      })
    }
  })

  it('GET /teams/:id/raid/contributions renvoie une liste vide au départ', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid/contributions`,
      headers: { cookie: cookiesA },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ contributions: [] })
  })

  it('POST attack : inflige des dégâts, décrémente hp, enregistre la contribution', async () => {
    await setCombatTeam(app, cookiesA, 'raid', [cardIdA, ...extraCardIdsA])
    const walletBefore = await prisma.user.findUniqueOrThrow({
      where: { id: userIdA },
      select: { gold: true, dust: true },
    })
    const res = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesA },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.attackReward).toEqual({
      gold: DEFAULTS['raid.attackGold'],
      dust: DEFAULTS['raid.attackDust'],
    })
    const walletAfter = await prisma.user.findUniqueOrThrow({
      where: { id: userIdA },
      select: { gold: true, dust: true },
    })
    expect(walletAfter.gold - walletBefore.gold).toBe(body.attackReward.gold)
    expect(walletAfter.dust - walletBefore.dust).toBe(body.attackReward.dust)
    expect(body.damage).toBeGreaterThan(0)
    expect(body.hpBefore).toBe(HUGE_HP_PER_MEMBER * 2)
    expect(body.hpAfter).toBe(body.hpBefore - body.damage)
    expect(body.killed).toBe(false)
    expect(body.newTiers).toEqual([])
    expect(body.attacksRemainingToday).toBe(1)
    expect(body.teamA).toHaveLength(5)
    expect(body.teamB).toHaveLength(1)
    expect(body.teamB[0].name).toBe('Boss de test')
    expect(body.teamB[0].boss).toBe(true)
    expect(body.teamB[0].hp).toBe(RAID_BOSS_SIM_HP)
    expect(body.board).toMatchObject({ id: 'plain', theme: 'meadow', obstacles: [], holes: [] })
    expect(body.durationMs).toBeGreaterThan(0)
    expect(body.damage).toBe(
      Math.min(gridDamageTo(body.log, 'B0', { fromSide: 'A' }), body.hpBefore),
    )

    const view = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesA },
    })
    const v = view.json()
    expect(v.hp).toBe(body.hpAfter)
    expect(v.damageDone).toBe(body.damage)
    expect(v.me.attacks).toBe(1)
    expect(v.me.damage).toBe(body.damage)
    expect(v.contributions[0].user.id).toBe(userIdA)
    expect(v.contributions[0].attacks).toBe(1)
  })

  // L'équipe de raid se lit désormais côté serveur (PUT /combat/teams/raid) :
  // un joueur ne peut plus soumettre une carte qui ne lui appartient pas dans
  // le corps de la requête (setForKey valide déjà la propriété à l'écriture,
  // couvert par team.test.ts). Ici, B n'a JAMAIS posé d'équipe de raid — le
  // même 400 se déclenche, mais pour cette raison : aucune équipe à résoudre.
  it('POST attack : refuse quand le joueur n’a pas encore d’équipe de raid', async () => {
    // 'accept-language': 'fr' — motif tower.test.ts : le message vérifié
    // plus bas est le texte français d'origine, et une requête sans en-tête
    // reçoit l'anglais depuis le catalogue bilingue (tâche 6).
    const res = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesB, 'accept-language': 'fr' },
    })
    expect(res.statusCode).toBe(400)
    // Épingle la RAISON du refus (motif tower.test.ts) : sans ça, n'importe
    // quel autre 400 du chemin (raid introuvable, boss déjà vaincu, …) ferait
    // passer ce test à tort.
    expect(res.json().message).toContain('équipe')
  })

  // GARDE contre une régression de `RAID_TEAM_KEY` (motif tower.test.ts) : si
  // l'attaque de raid lisait par erreur `CAMPAIGN_TEAM_KEY`, elle jouerait la
  // carte de campagne de B (niveau 1, HOLOGRAPHIC) plutôt que sa carte de
  // raid (niveau 60, NORMAL) sans qu'aucun autre test ne le remarque — B n'a
  // jamais d'équipe de campagne ailleurs dans ce fichier, la garantie tient
  // sur CE test. Preuve rouge/vert dans final-fixes-report.md : ce test a été
  // vérifié en échec en substituant temporairement `CAMPAIGN_TEAM_KEY` à
  // `RAID_TEAM_KEY` dans raid.domain.ts, puis en succès après restauration.
  it("l'attaque de raid emploie l'équipe RAID, jamais celle de CAMPAGNE", async () => {
    const raidUserCard = await prisma.userCard.findUniqueOrThrow({
      where: { id: cardIdB },
    })
    const raidCard = await prisma.card.findUniqueOrThrow({ where: { id: raidUserCard.cardId } })
    const otherCard = await prisma.card.create({
      data: {
        nameFr: `RaidCampaignCard${suffix}`,
        nameEn: `RaidCampaignCard${suffix}`,
        rarity: 'LEGENDARY',
        dropWeight: 1,
        setId: raidCard.setId,
      },
    })
    const campaignCard = await prisma.userCard.create({
      data: {
        userId: userIdB,
        cardId: otherCard.id,
        finishes: ['HOLOGRAPHIC'],
        displayedFinish: 'HOLOGRAPHIC',
        quantity: 1,
        level: 1,
        palier: 1,
      },
    })
    await setCombatTeam(app, cookiesB, 'campaign', [campaignCard.id])
    await setCombatTeam(app, cookiesB, 'raid', [cardIdB])

    const res = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesB },
    })
    expect(res.statusCode).toBe(200)
    // Même motif de double-épingle que tower.test.ts : `level` ET le vernis
    // affiché (`variant`) divergent entre les deux fixtures (60/NORMAL vs 1/HOLOGRAPHIC), un seul
    // des deux champs pourrait coïncider par accident.
    expect(res.json().teamA).toHaveLength(1)
    expect(res.json().teamA[0].level).toBe(60)
    expect(res.json().teamA[0].variant).toBe('NORMAL')
  })

  it('POST attack : la 3e attaque du jour est refusée (429), quota par équipe', async () => {
    const second = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesA },
    })
    expect(second.statusCode).toBe(200)
    expect(second.json().attacksRemainingToday).toBe(0)

    const third = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesA },
    })
    expect(third.statusCode).toBe(429)

    // Le quota est compté SUR LE RAID attaqué : le boss d'une autre équipe
    // a le sien, intact. Les PV du boss sont calibrés par membre en
    // supposant que chaque membre dispose de ses attaques ; un quota commun
    // aux équipes priverait la seconde de la contribution de ce joueur.
    const team2 = await app.inject({
      method: 'POST',
      url: '/teams',
      headers: { cookie: cookiesA },
      payload: { name: `RaidTeam2${suffix}` },
    })
    const team2Id = team2.json().id
    const other = await app.inject({
      method: 'POST',
      url: `/teams/${team2Id}/raid/attack`,
      headers: { cookie: cookiesA },
    })
    expect(other.statusCode).toBe(200)
    expect(other.json().attacksRemainingToday).toBe(1)

    // …et la vue du raid épuisé continue d'afficher 0, elle aussi comptée
    // par raid et non par joueur.
    const view = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesA },
    })
    expect(view.json().me.attacksRemainingToday).toBe(0)
  })

  it('POST attack : franchir les paliers récompense tous les participants, sans doublon, puis bloque (409)', async () => {
    // On amène le boss au bord de la mort : l’attaque suivante le tue et
    // franchit 100 %. 25/50/75 comptent comme « déjà franchis » sans avoir
    // été distribués (hp forcé en base) : le rattrapage doit les donner
    // aussi, à A (2 attaques plus tôt) comme à B (attaquant).
    const raid = await prisma.teamRaid.findFirst({
      where: { teamId },
      orderBy: { createdAt: 'desc' },
    })
    await prisma.teamRaid.update({ where: { id: raid.id }, data: { hp: 1 } })

    await setCombatTeam(app, cookiesB, 'raid', [cardIdB])
    const res = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesB },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    // PV forcés à 1 avant l'attaque : les dégâts enregistrés sont plafonnés
    // aux PV restants (pas d'overkill comptabilisé), donc damage === 1 même
    // si la simulation a calculé bien plus de dégâts bruts.
    expect(body.damage).toBe(1)
    expect(body.hpAfter).toBe(0)
    expect(body.killed).toBe(true)
    expect(body.newTiers.map((t: any) => t.pct)).toEqual([100])

    for (const uid of [userIdA, userIdB]) {
      const rewards = await prisma.userReward.findMany({
        where: { userId: uid, source: 'RAID', sourceId: { contains: `:${raid.id}:` } },
        orderBy: { sourceId: 'asc' },
      })
      const weekKey = raidWeekKey(new Date())
      expect(rewards.map((r: any) => r.sourceId)).toEqual([
        `${weekKey}:${raid.id}:100`,
        `${weekKey}:${raid.id}:25`,
        `${weekKey}:${raid.id}:50`,
        `${weekKey}:${raid.id}:75`,
      ])
      expect(rewards.every((r: any) => r.claimedAt === null)).toBe(true)
    }

    const view = await app.inject({
      method: 'GET',
      url: `/teams/${teamId}/raid`,
      headers: { cookie: cookiesB },
    })
    expect(view.json().killedAt).not.toBeNull()
    expect(view.json().tiers.every((t: any) => t.reached)).toBe(true)

    // B a encore une attaque, mais le boss est mort et B a déjà frappé.
    const again = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesB },
    })
    expect(again.statusCode).toBe(409)
  })

  it('POST attack : un membre qui n’a jamais frappé peut attaquer le boss mort et reçoit tous les paliers', async () => {
    await prisma.teamMember.create({
      data: { teamId, userId: userIdC, role: 'MEMBER' },
    })
    await setCombatTeam(app, cookiesC, 'raid', [cardIdC])
    const raid = await prisma.teamRaid.findFirst({
      where: { teamId },
      orderBy: { createdAt: 'desc' },
    })

    const res = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesC },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.damage).toBe(0)
    expect(body.hpBefore).toBe(0)
    // Pas un nouveau kill : killedAt ne doit pas être réécrit.
    expect(body.killed).toBe(false)
    expect(body.newTiers.map((t: any) => t.pct).sort()).toEqual([100, 25, 50, 75])
    const after = await prisma.teamRaid.findUnique({ where: { id: raid.id } })
    expect(after.killedAt.toISOString()).toBe(raid.killedAt.toISOString())

    const rewards = await prisma.userReward.findMany({
      where: { userId: userIdC, source: 'RAID', sourceId: { contains: `:${raid.id}:` } },
    })
    expect(rewards).toHaveLength(4)

    // Une seule fois : C est désormais participant, le boss reste mort.
    const again = await app.inject({
      method: 'POST',
      url: `/teams/${teamId}/raid/attack`,
      headers: { cookie: cookiesC },
    })
    expect(again.statusCode).toBe(409)
  })

  it('POST attack : recréer des équipes ne paie pas plus de MAX_TEAMS_PER_USER raids par semaine', async () => {
    // Faille fermée : la clé des lots est par raid et un raid naît avec
    // chaque équipe. Créer, tuer, supprimer, recréer donnait des lots
    // neufs à chaque cycle — le plafond d'équipes ne borne que les
    // équipes simultanées. Les lots sont désormais bornés à
    // MAX_TEAMS_PER_USER raids distincts par semaine et par joueur.
    const d = await registerAndLogin('D')
    const card = await prisma.card.findFirst({ where: { nameFr: `RaidCard${suffix}` } })
    const uc = await prisma.userCard.create({
      data: { userId: d.userId, cardId: card.id, quantity: 1, level: 60, palier: 6 },
    })
    await setCombatTeam(app, d.cookies, 'raid', [uc.id])

    async function cycle(i: number) {
      const team = await app.inject({
        method: 'POST',
        url: '/teams',
        headers: { cookie: d.cookies },
        payload: { name: `Churn${i}${suffix}` },
      })
      expect(team.statusCode).toBe(201)
      const id = team.json().id as string
      await app.inject({ method: 'GET', url: `/teams/${id}/raid`, headers: { cookie: d.cookies } })
      const raid = await prisma.teamRaid.findFirst({ where: { teamId: id } })
      await prisma.teamRaid.update({ where: { id: raid.id }, data: { hp: 1 } })
      const res = await app.inject({
        method: 'POST',
        url: `/teams/${id}/raid/attack`,
        headers: { cookie: d.cookies },
      })
      expect(res.statusCode).toBe(200)
      await prisma.team.delete({ where: { id } })
      return res.json().newTiers.length as number
    }

    for (let i = 0; i < MAX_TEAMS_PER_USER; i++) {
      expect(await cycle(i)).toBe(4)
    }
    expect(await cycle(MAX_TEAMS_PER_USER)).toBe(0)
    const rewards = await prisma.userReward.count({ where: { userId: d.userId, source: 'RAID' } })
    expect(rewards).toBe(4 * MAX_TEAMS_PER_USER)
  })
})
