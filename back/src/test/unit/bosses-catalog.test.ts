import { describe, expect, it } from '@jest/globals'

import { DEFAULT_GRID_RULES } from '../../main/domain/combat/grid/grid-rules'
import { spellSignature } from '../../main/domain/combat/grid/spell-catalog-rules'
import { BOSS_SPRITE_BY_CHAPTER } from '../../main/domain/content/campaign.definitions'
import {
  type Boss,
  CAMPAIGN_BOSSES,
  RAID_BOSSES,
} from '../../main/domain/content/monsters/bosses.definitions'
import {
  bossSpellProblem,
  totemSpellProblem,
} from '../../main/domain/content/monsters/monster-rules'
import { describeSpell } from '../../main/domain/content/spells/describe-spell'
import { TOWER_ELEMENTS } from '../../main/domain/tower/tower-slots'

const R = DEFAULT_GRID_RULES
const campaign = Object.entries(CAMPAIGN_BOSSES)
const all: Boss[] = [...Object.values(CAMPAIGN_BOSSES), ...Object.values(RAID_BOSSES)]
const within = (value: number, min: number, max: number) =>
  expect(value >= min && value <= max).toBe(true)

describe('boss', () => {
  it('couvre chaque illustration de campagne et chaque élément de raid', () => {
    expect(Object.keys(CAMPAIGN_BOSSES).map(Number).sort((a, b) => a - b)).toEqual(
      [...new Set(BOSS_SPRITE_BY_CHAPTER)].sort((a, b) => a - b),
    )
    expect(Object.keys(RAID_BOSSES).sort()).toEqual([...TOWER_ELEMENTS].sort())
  })

  it.each(all.map((b) => [b.nameFr, b] as const))('%s a un profil et un sort valides', (_n, boss) => {
    const p = boss.profile
    within(p.hp, 2, 8)
    within(p.atk, 0.5, 2)
    within(p.def, 0.5, 4)
    within(p.spd, 60, 160)
    within(p.range, 1, 4)
    expect(bossSpellProblem(boss.spell, p.range, R)).toBeNull()
    expect(describeSpell(boss.spell, 'fr').length).toBeGreaterThan(0)
    expect(boss.spellNameEn).not.toMatch(/[àâçéèêëîïôûùüÿœ]/i)
  })

  it.each(campaign)('le boss %s a deux totems qui comptent chacun', (_sprite, boss) => {
    const totems = boss.totems ?? []
    expect(totems).toHaveLength(2)
    for (const totem of totems) {
      expect(totemSpellProblem(totem.spell, R)).toBeNull()
      within(totem.hpShare, 0.1, 0.4)
      within(totem.energyPerSec, 5, 40)
    }
    // Deux totems identiques : le second ne change rien, le moteur ne cumule
    // ni un même statut ni deux dons d'énergie.
    const given = totems.map((t) =>
      t.spell.effects.map((e) => (e.type === 'STATUS' ? e.status : e.type)),
    )
    expect(given[0]?.some((kind) => given[1]?.includes(kind))).toBe(false)
    // Un statut que le boss se pose déjà lui-même avalerait celui du totem.
    const own = boss.spell.effects.flatMap((e) =>
      e.type === 'STATUS' && (e.to === 'SELF' || boss.spell.shape.type === 'SELF')
        ? [e.status]
        : e.type === 'SHIELD' && (e.to === 'SELF' || boss.spell.shape.type === 'SELF')
          ? ['SHIELD']
          : [],
    )
    expect(given.flat().filter((kind) => own.includes(kind as never))).toEqual([])
  })

  it('les boss de raid se battent seuls', () => {
    expect(Object.values(RAID_BOSSES).every((b) => b.totems === undefined)).toBe(true)
  })

  it('a des noms et des sorts tous différents', () => {
    for (const of of [
      (b: Boss) => b.nameFr,
      (b: Boss) => b.nameEn,
      (b: Boss) => b.spellNameFr,
      (b: Boss) => spellSignature(b.spell),
    ]) {
      expect(new Set(all.map(of)).size).toBe(all.length)
    }
  })

  const bosses = Object.values(CAMPAIGN_BOSSES)
  const has = (boss: Boss, type: string) =>
    boss.spell.effects.some((e) => e.type === type)

  it('compte un cuirassé : une défense très haute', () => {
    expect(bosses.some((b) => b.profile.def >= 2.5)).toBe(true)
  })

  it('compte un empoisonneur : pose un mal durable et frappe plus fort qui en porte', () => {
    expect(
      bosses.some(
        (b) =>
          has(b, 'DOT') &&
          b.spell.effects.some(
            (e) => e.when?.if === 'TARGET_HAS' && e.when.status === 'DOT',
          ),
      ),
    ).toBe(true)
  })

  it('compte un frénétique : très rapide, coups faibles', () => {
    expect(bosses.some((b) => b.profile.spd >= 140 && b.profile.atk <= 0.8)).toBe(true)
  })

  it('compte un colosse : lent, frappe en zone', () => {
    expect(
      bosses.some(
        (b) =>
          b.profile.spd <= 75 &&
          ['RING', 'CONE', 'LINE', 'ALL_ENEMIES', 'TARGET_ADJACENT'].includes(
            b.spell.shape.type,
          ),
      ),
    ).toBe(true)
  })
})
