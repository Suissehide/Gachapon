import { describe, expect, it } from 'vitest'

import type { GridLogEntry, GridUnit } from '../../../api/combat.api.ts'
import { battleLogLines, roundPct } from './battleLog.ts'

const unit = (id: string, name: string, spellName?: string, element?: string) =>
  ({ id, name, spellName, element }) as GridUnit

const teamA = [unit('A0', 'Aria', 'Éclat', 'FIRE')]
const teamB = [unit('B0', 'Gobelin')]
const hit = { targetId: 'B0', damage: 120, targetHp: 0 }
const log = [
  {
    t: 0,
    type: 'MOVE',
    unitId: 'A0',
    from: { q: -1, r: 0 },
    to: { q: 0, r: 0 },
    durationMs: 300,
  },
  { t: 500, type: 'ATTACK', attackerId: 'A0', crit: true, ...hit },
  {
    t: 900,
    type: 'CAST',
    casterId: 'A0',
    spellId: 's',
    targetIds: ['B0'],
    durationMs: 400,
  },
  { t: 1000, type: 'DAMAGE', sourceId: 'A0', kind: 'SPELL', ...hit },
  {
    t: 1200,
    type: 'HEAL',
    sourceId: 'A0',
    targetId: 'A0',
    healed: 40,
    targetHp: 100,
  },
  { t: 1500, type: 'DEATH', unitId: 'B0' },
  { t: 1500, type: 'WIN', side: 'A' },
] as GridLogEntry[]

describe('journal de combat', () => {
  it('ne garde que ce qui se raconte, avec le nom et le camp de chacun', () => {
    const lines = battleLogLines(log, teamA, teamB, 2000)
    expect(lines.map((l) => l.kind)).toEqual([
      'attack',
      'cast',
      'damage',
      'heal',
      'death',
      'win',
    ])
    expect(lines[0]).toMatchObject({
      t: 500,
      actor: { name: 'Aria', side: 'A', element: 'FIRE' },
      target: { name: 'Gobelin', side: 'B' },
      amount: 120,
      crit: true,
    })
    expect(lines[1]?.spell).toBe('Éclat')
    expect(lines[3]?.amount).toBe(40)
    expect(lines[5]?.side).toBe('A')
  })

  it('s’arrête à l’instant du combat demandé', () => {
    expect(battleLogLines(log, teamA, teamB, 950).map((l) => l.kind)).toEqual([
      'attack',
      'cast',
    ])
  })

  it('nomme une invocation à partir de son entrée', () => {
    const summon = [
      {
        t: 100,
        type: 'SUMMON',
        casterId: 'A0',
        unit: unit('A9', 'Loup'),
        cell: { q: -1, r: 0 },
      },
      { t: 200, type: 'DEATH', unitId: 'A9' },
    ] as GridLogEntry[]
    const lines = battleLogLines(summon, teamA, teamB, 500)
    expect(lines[0]).toMatchObject({ kind: 'summon', target: { name: 'Loup' } })
    expect(lines[1]?.actor).toMatchObject({ name: 'Loup', side: 'A' })
  })
})

describe('journal de combat : statuts et éléments', () => {
  const entries = [
    {
      t: 100,
      type: 'STATUS',
      sourceId: 'A0',
      targetId: 'B0',
      status: 'STUN',
      durationMs: 1000,
    },
    {
      t: 200,
      type: 'STATUS',
      sourceId: 'A0',
      targetId: 'A0',
      status: 'SHIELD',
      amount: 80,
      durationMs: 1000,
    },
    {
      t: 300,
      type: 'STATUS',
      sourceId: 'A0',
      targetId: 'B0',
      status: 'ATK_DOWN',
      pct: 20,
      durationMs: 1000,
    },
    {
      t: 400,
      type: 'STATUS',
      sourceId: 'A0',
      targetId: 'B0',
      status: 'FREEZE',
      durationMs: 0,
      resisted: 'IMMUNITY',
    },
    { t: 500, type: 'STATUS_END', targetId: 'B0', status: 'STUN' },
    {
      t: 600,
      type: 'DAMAGE',
      sourceId: 'A0',
      kind: 'DOT',
      ...hit,
      elementMult: 1.25,
    },
    {
      t: 700,
      type: 'ATTACK',
      attackerId: 'B0',
      crit: false,
      targetId: 'A0',
      damage: 10,
      targetHp: 5,
      elementMult: 0.8,
    },
  ] as GridLogEntry[]
  const lines = battleLogLines(entries, teamA, teamB, 1000)

  it('raconte un statut posé, avec son montant, et un statut résisté', () => {
    expect(lines.slice(0, 4)).toMatchObject([
      { kind: 'status', status: 'STUN', target: { name: 'Gobelin' } },
      { kind: 'status', status: 'SHIELD', amount: 80 },
      { kind: 'status', status: 'ATK_DOWN', pct: 20 },
      { kind: 'status', status: 'FREEZE', resisted: true },
    ])
  })

  it('tait la fin d’un statut', () => {
    expect(lines).toHaveLength(6)
  })

  it('dit d’où vient un dégât et si l’élément a pesé', () => {
    expect(lines[4]).toMatchObject({
      kind: 'damage',
      via: 'DOT',
      edge: 'strong',
    })
    expect(lines[5]).toMatchObject({ kind: 'attack', edge: 'weak' })
  })
})

describe('roundPct', () => {
  it('arrondit à l’entier dès 10, à une décimale en dessous', () => {
    expect(roundPct(23.2)).toBe(23)
    expect(roundPct(10.8)).toBe(11)
    expect(roundPct(2.36)).toBe(2.4)
  })
})
