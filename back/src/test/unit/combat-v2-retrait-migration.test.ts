import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from '@jest/globals'

import { CARD_ROSTER } from '../../main/domain/content/card-roster'

// Jest tourne depuis `back/`.
const sql = readFileSync(
  resolve(
    process.cwd(),
    'prisma/migrations/20261129120000_combat_v2_retrait_ancien_monde/migration.sql',
  ),
  'utf8',
)
// Le SQL sans ses commentaires : seules les instructions comptent.
const statements = sql
  .split('\n')
  .filter((line) => !line.trimStart().startsWith('--'))
  .join('\n')
  .trim()

const ELEMENTS = ['FIRE', 'WATER', 'NATURE', 'EARTH', 'LIGHT', 'DARK']
const ARCHETYPES = [
  'TANK',
  'SUPPORT',
  'FIGHTER',
  'BALANCED',
  'RANGER',
  'ASSASSIN',
  'MAGE',
]
const RARITIES = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC', 'LEGENDARY']

describe('migration du retrait de l’ancien combat', () => {
  it('s’arrête sur une carte possédée sans code avant toute autre instruction', () => {
    expect(statements.startsWith('DO $$')).toBe(true)
    const guard = statements.slice(0, statements.indexOf('END $$;'))
    expect(guard).toMatch(/"UserCard"/)
    expect(guard).toMatch(/"code" IS NULL/)
    expect(guard).toMatch(/RAISE EXCEPTION/)
    expect(guard).not.toMatch(/ALTER TABLE|UPDATE|DELETE/)
  })

  it('aligne des cartes du roster, chacune une fois, avec des valeurs bien formées', () => {
    // La migration est figée à sa livraison : on n'exige pas qu'elle suive
    // le roster d'après, seulement qu'elle soit cohérente avec elle-même.
    const rows = [...statements.matchAll(/^ {2}\('([A-Z]+-\d+)', '(\w+)', '(\w+)', '(\w+)'\),?$/gm)]
    expect(rows.length).toBeGreaterThan(500)
    expect(new Set(rows.map(([, code]) => code)).size).toBe(rows.length)
    for (const [, , element, archetype, rarity] of rows) {
      expect(ELEMENTS).toContain(element)
      expect(ARCHETYPES).toContain(archetype)
      expect(RARITIES).toContain(rarity)
    }
    // Une carte qui change de rareté change de poids de tirage avec elle.
    expect(statements).toMatch(/"dropWeight" = CASE/)
  })

  it('supprime les huit colonnes de l’ancien combat', () => {
    const dropped = (table: string) => {
      const alters = [
        ...statements.matchAll(
          new RegExp(`ALTER TABLE "${table}"([^;]*);`, 'g'),
        ),
      ]
      return alters
        .flatMap(([, body]) => [...(body ?? '').matchAll(/DROP COLUMN "(\w+)"/g)])
        .map(([, column]) => column)
        .sort()
    }
    expect(dropped('Card')).toEqual([
      'baseAtk',
      'baseDef',
      'baseHp',
      'baseSpd',
      'passiveKey',
    ])
    expect(dropped('CampaignStage')).toEqual(['enemyTeam'])
    expect(dropped('TowerFloor')).toEqual(['enemyTeam'])
    expect(dropped('RaidBoss')).toEqual(['spec'])
  })

  it('efface les cinq clés de configuration de l’ancien combat', () => {
    const [, keys] =
      statements.match(/DELETE FROM "GlobalConfig"\s+WHERE "key" IN \(([^)]*)\)/) ?? []
    expect((keys ?? '').match(/'[^']+'/g)?.sort()).toEqual([
      "'combat.defMitigationRef'",
      "'combat.elementAdvantageCritBonus'",
      "'combat.elementAdvantageMult'",
      "'combat.elementDisadvantageMult'",
      "'raid.timeoutTurns'",
    ])
  })
})
