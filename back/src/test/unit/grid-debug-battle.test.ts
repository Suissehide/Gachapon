import { describe, expect, it } from '@jest/globals'

import { runGridDebugBattle } from '../../main/domain/combat/grid/grid-debug-battle'

const team = (codes: string[], sign: 1 | -1) =>
  codes.map((code, i) => ({
    code,
    cell: { q: sign * -(1 + (i % 3)), r: sign * (i - 1) },
    level: 1,
  }))

const INPUT = {
  teamA: team(['HUM-030', 'HUM-037', 'HUM-035'], 1),
  teamB: team(['HUM-036', 'HUM-038'], -1),
  seed: 'graine',
}

describe('runGridDebugBattle', () => {
  it('rend les unités telles qu’elles entrent, leur sort décrit, et le journal', () => {
    const res = runGridDebugBattle(INPUT)
    expect(res.units.map((u) => u.id)).toEqual(['A0', 'A1', 'A2', 'B0', 'B1'])
    const aldric = res.units[1]
    expect(aldric).toMatchObject({
      side: 'A',
      code: 'HUM-037',
      rarity: 'LEGENDARY',
      cell: INPUT.teamA[1]?.cell,
      spellCost: expect.any(Number),
    })
    expect(aldric?.hp).toBeGreaterThan(0)
    expect(aldric?.spell.nameFr.length).toBeGreaterThan(2)
    expect(aldric?.spell.linesFr.length).toBeGreaterThan(0)
    expect(aldric?.spell.linesEn).toHaveLength(aldric?.spell.linesFr.length ?? 0)
    expect(res.log.at(-1)?.type).toMatch(/WIN|TIMEOUT/)
    expect(res.durationMs).toBeGreaterThan(0)
  })

  it('est déterministe à graine égale', () => {
    expect(runGridDebugBattle(INPUT)).toEqual(runGridDebugBattle(INPUT))
  })

  it('un boss entre avec quatre fois ses PV', () => {
    const plain = runGridDebugBattle(INPUT).units[3]
    const boss = runGridDebugBattle({
      ...INPUT,
      teamB: INPUT.teamB.map((u, i) => ({ ...u, boss: i === 0 })),
    }).units[3]
    expect(boss).toMatchObject({ boss: true, hp: (plain?.hp ?? 0) * 4 })
  })

  it('refuse une carte inconnue et une case hors de la zone de son camp', () => {
    expect(() =>
      runGridDebugBattle({ ...INPUT, teamA: team(['XXX-999'], 1) }),
    ).toThrow(/inconnue/)
    expect(() =>
      runGridDebugBattle({ ...INPUT, teamA: team(['HUM-030'], -1) }),
    ).toThrow()
  })
})
