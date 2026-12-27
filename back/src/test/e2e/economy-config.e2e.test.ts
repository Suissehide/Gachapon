import { afterAll, beforeAll, describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { buildTestApp } from '../helpers/build-test-app'

describe('GET /economy/config', () => {
  let app: Awaited<ReturnType<typeof buildTestApp>>

  beforeAll(async () => {
    app = await buildTestApp()
    // Reset combat config to canonical defaults — combat-points tests override
    // these values and don't restore them (tests run --runInBand, shared DB).
    const { configService } = (app as any).iocContainer
    await configService.set('combat.battleCost', 5)
    await configService.set('combat.sweepCost', 5)
  })
  afterAll(async () => {
    await app.close()
  })

  it('returns the economy parameters consumed by the front', async () => {
    const res = await app.inject({ method: 'GET', url: '/economy/config' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    // Ce test GÈLE volontairement le contrat exposé au front : il doit casser
    // si la config change, c'est son rôle.
    expect(body.xp.base).toBe(1000)
    expect(body.xp.slope).toBe(440)
    expect(body.xp.levelCap).toBe(100)
    expect(body.xp.skillPointsPerLevel).toBe(1)
    expect(body.xp.milestones).toHaveLength(5)
    expect(body.xp.milestones[0]).toEqual({
      level: 10,
      bonusPoints: 2,
      tokens: 5,
      dust: 100,
    })
    expect(body.xp.milestones[4]).toEqual({
      level: 100,
      bonusPoints: 2,
      tokens: 30,
      dust: 3000,
    })
    expect(body.gacha.pullTokenCost).toBe(1)
    expect(body.gacha.pityThreshold).toBe(300)
    expect(body.recycle.LEGENDARY).toBe(800)
    expect(body.card.rarityMult.EPIC).toBe(2.3)
    expect(body.card.maxPalier).toBe(7)
    expect(body.combat.battleCost).toBe(5)
    expect(body.prestige).toEqual({ pointsPerRank: 15 })
    // Valeurs de base des stats de stuff (§5 de la spec) — le front en a
    // besoin pour afficher critRate/critDmg/armorPen/lifesteal sans équipement.
    expect(body.combat.baseCritRate).toBe(5)
    expect(body.combat.baseCritDmg).toBe(150)
    expect(body.combat.baseArmorPen).toBe(0)
    expect(body.combat.baseLifesteal).toBe(0)
    // Seuil K de la réduction de dégâts : le front affiche DEF / (K + DEF).
    expect(body.combat.defenseK).toBe(DEFAULT_GRID_RULES.defenseK)
    expect(body.equip.goldCostBase).toBe(25)
    expect(body.equip.goldCostExp).toBe(1.35)
    expect(body.equip.levelScale).toBe(0.1)
    expect(body.equip.maxLevel).toBe(12)
    expect(body.equip.substatMilestone).toBe(3)
    expect(body.equip.maxSubstats).toBe(4)
    expect(body.equip.initialSubstatsByRarity).toEqual({
      COMMON: 0,
      UNCOMMON: 1,
      RARE: 2,
      EPIC: 3,
      LEGENDARY: 4,
    })
    expect(body.equip.salvageGold.LEGENDARY).toBe(800)
    // substatRanges est désormais dérivé de SUBSTAT_KEYS (11 clés) : une
    // plage par clé, plus de "pct" partagé.
    expect(body.equip.substatRanges.hpFlat).toEqual({ min: 60, max: 180 })
    expect(body.equip.substatRanges.hpPct).toEqual({ min: 3, max: 8 })
    // La DEF a sa propre plage, plus haute que les autres stats en %.
    expect(body.equip.substatRanges.defPct).toEqual({ min: 6, max: 16 })
    expect(body.equip.substatRanges.critRatePct).toEqual({ min: 2, max: 5 })
    expect(body.equip.substatRanges.critDmgPct).toEqual({ min: 4, max: 10 })
    expect(body.equip.substatRanges.armorPenPct).toEqual({ min: 2, max: 6 })
    expect(body.equip.substatRanges.lifestealPct).toEqual({ min: 1, max: 2 })
  })

  it('sert les règles élémentaires du moteur, quoi que dise la base', async () => {
    const { postgresOrm } = (app as any).iocContainer
    // Une ligne de configuration de l'ancien combat, restée en base : elle
    // ne doit ni gêner le démarrage ni changer ce que le jeu annonce.
    const stale = { key: 'combat.elementAdvantageMult', value: '9' }
    await postgresOrm.prisma.globalConfig.upsert({
      where: { key: stale.key },
      create: stale,
      update: { value: stale.value },
    })
    try {
      await (app as any).iocContainer.configService.bootstrap()
      const res = await app.inject({ method: 'GET', url: '/economy/config' })
      expect(res.statusCode).toBe(200)
      expect(res.json().combat).toMatchObject({
        elementAdvantageMult: DEFAULT_GRID_RULES.elementAdvantageMult,
        elementAdvantageCritBonus: DEFAULT_GRID_RULES.elementAdvantageCritBonus,
        elementDisadvantageMult: DEFAULT_GRID_RULES.elementDisadvantageMult,
        defenseK: DEFAULT_GRID_RULES.defenseK,
      })
    } finally {
      await postgresOrm.prisma.globalConfig.delete({ where: { key: stale.key } })
    }
  })

  it('expose les tunables de raid', async () => {
    const res = await app.inject({ method: 'GET', url: '/economy/config' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.raid).toEqual({
      attacksPerDay: 2,
      minMembers: 10,
      levelHpBonusPct: 100,
      levelRewardPct: 50,
    })
  })

  it('expose les tunables de duel et de pari', async () => {
    const res = await app.inject({ method: 'GET', url: '/economy/config' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.duel).toEqual({ pullCount: 5 })
    expect(body.bet).toEqual({ pullWindow: 10, minStake: 50, maxStake: 2000 })
  })

  it("expose les tunables d'équipe (plafond, délai de recrutement, bonus)", async () => {
    const { configService } = (app as any).iocContainer
    const cfg = await configService.getMany(
      'team.maxMembers',
      'team.recruitDays',
      'teamPerk.loot.perRank',
      'teamPerk.loot.unlockLevel',
      'teamPerk.loot.maxRank',
      'teamPerk.raid.perRank',
      'teamPerk.raid.unlockLevel',
      'teamPerk.raid.maxRank',
      'teamPerk.xp.perRank',
      'teamPerk.xp.unlockLevel',
      'teamPerk.xp.maxRank',
      'teamPerk.forge.perRank',
      'teamPerk.forge.unlockLevel',
      'teamPerk.forge.maxRank',
    )

    const res = await app.inject({ method: 'GET', url: '/economy/config' })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.team).toEqual({
      maxMembers: cfg['team.maxMembers'],
      recruitDays: cfg['team.recruitDays'],
      perks: {
        loot: {
          perRank: cfg['teamPerk.loot.perRank'],
          unlockLevel: cfg['teamPerk.loot.unlockLevel'],
          maxRank: cfg['teamPerk.loot.maxRank'],
        },
        raid: {
          perRank: cfg['teamPerk.raid.perRank'],
          unlockLevel: cfg['teamPerk.raid.unlockLevel'],
          maxRank: cfg['teamPerk.raid.maxRank'],
        },
        xp: {
          perRank: cfg['teamPerk.xp.perRank'],
          unlockLevel: cfg['teamPerk.xp.unlockLevel'],
          maxRank: cfg['teamPerk.xp.maxRank'],
        },
        forge: {
          perRank: cfg['teamPerk.forge.perRank'],
          unlockLevel: cfg['teamPerk.forge.unlockLevel'],
          maxRank: cfg['teamPerk.forge.maxRank'],
        },
      },
    })
  })
})
