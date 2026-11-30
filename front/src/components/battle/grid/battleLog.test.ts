import { describe, expect, it } from 'vitest'

import type { GridLogEntry, GridUnit } from '../../../api/combat.api.ts'
import { battleLogLines } from './battleLog.ts'

const unit = (id: string, name: string, spellName?: string) =>
  ({ id, name, spellName }) as GridUnit

const teamA = [unit('A0', 'Aria', 'Éclat')]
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
      actor: { name: 'Aria', side: 'A' },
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
