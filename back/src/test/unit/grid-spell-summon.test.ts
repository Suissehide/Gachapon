import { describe, expect, it } from '@jest/globals'

import type { Board } from '../../main/domain/combat/grid/board'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { hexDistance } from '../../main/domain/combat/grid/hex'
import type {
  Effect,
  Spell,
  SummonTemplate,
} from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell } from './grid-fixtures'

const BIG = 100_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }

const summon = (over: Partial<SummonTemplate> = {}): Effect => ({
  type: 'SUMMON',
  summon: { hpPct: 50, atkPct: 40, range: 2, mobile: false, ...over },
})

const run = (
  teamA: GridUnit[],
  teamB: GridUnit[],
  timeoutMs = 3000,
  board?: Board,
) =>
  simulateGridBattle(
    battle(teamA, teamB, { rules: { timeoutMs }, ...(board && { board }) }),
  ).log

/** Tourelle qui lance à t = 0 puis toutes les deux secondes environ. */
const summoner = (s: Spell, over: Partial<GridUnit> = {}) =>
  dummy('A0', -1, 0, {
    atk: 100,
    range: 2,
    basicAttack: false,
    energyPerSec: 50,
    spell: s,
    ...over,
  })

const TARGET = [dummy('B0', 1, 0, { hp: BIG })]

/** Ennemi qui frappe tout le camp d'en face à chaque lancement. */
const blaster = (atkPct: number, over: Partial<GridUnit> = {}) =>
  dummy('B0', 1, 0, {
    hp: BIG,
    atk: 100,
    basicAttack: false,
    energyPerSec: 50,
    spell: spell('ALL_ENEMIES', [{ type: 'DAMAGE', atkPct }]),
    ...over,
  })

describe('invocation', () => {
  it('pose une unité sur une case voisine du lanceur', () => {
    const log = run([summoner(spell('SELF', [summon()]))], TARGET, 1000)
    const [entry] = ofType(log, 'SUMMON')
    expect(entry).toMatchObject({
      t: 0,
      casterId: 'A0',
      unit: { id: 'A0+1', hp: 500, atk: 40, range: 2, mobile: false },
    })
    expect(entry && hexDistance(entry.cell, { q: -1, r: 0 })).toBe(1)
    expect(entry?.unit.cell).toEqual(entry?.cell)
  })

  it('n’agit qu’une fois le lancement terminé', () => {
    const log = run([summoner(spell('SELF', [summon({ range: 4 })]))], TARGET)
    const hits = ofType(log, 'ATTACK').filter((e) => e.attackerId === 'A0+1')
    expect(hits.length).toBeGreaterThan(0)
    expect(hits.every((e) => e.t >= 500)).toBe(true)
  })

  it('peut être frappée', () => {
    const log = run([summoner(spell('SELF', [summon()]))], [blaster(50)])
    expect(
      ofType(log, 'DAMAGE').some((e) => e.targetId.startsWith('A0+')),
    ).toBe(true)
  })

  it('est remplacée par la suivante', () => {
    const log = run([summoner(spell('SELF', [summon()]))], TARGET)
    const death = log.findIndex((e) => e.type === 'DEATH')
    const second = log.findIndex(
      (e) => e.type === 'SUMMON' && e.unit.id === 'A0+2',
    )
    expect(log[death]).toMatchObject({ unitId: 'A0+1' })
    expect(second).toBeGreaterThan(death)
    expect(log[second]?.t).toBe(log[death]?.t)
  })

  it('meurt avec son lanceur, et le camp perd aussitôt', () => {
    // Premier tir : A0 seul, à 400 PV. Second tir : A0 tombe, l'invocation
    // (1 000 PV) aurait survécu.
    const log = run(
      [
        summoner(spell('SELF', [summon({ hpPct: 100 })], { startEnergy: 0 }), {
          energyPerSec: 100,
        }),
      ],
      [blaster(600)],
    )
    const end = log.at(-1)
    expect(end).toMatchObject({ type: 'WIN', side: 'B' })
    const last = ofType(log, 'DEATH').filter((e) => e.t === end?.t)
    expect(last.map((e) => e.unitId)).toEqual([
      'A0',
      expect.stringMatching(/^A0\+/),
    ])
  })

  it('ne fait rien sans case libre', () => {
    const board: Board = {
      id: 'deux-cases',
      cells: [
        { q: -1, r: 0 },
        { q: 1, r: 0 },
      ],
      deployA: [{ q: -1, r: 0 }],
      deployB: [{ q: 1, r: 0 }],
    }
    const log = run(
      [summoner(spell('SELF', [summon()]))],
      TARGET,
      1000,
      board,
    )
    expect(ofType(log, 'CAST')).toHaveLength(1)
    expect(ofType(log, 'SUMMON')).toHaveLength(0)
  })

  it('une invocation morte ne compte pas comme un allié mort', () => {
    const log = run(
      [
        summoner(
          spell('TARGET', [
            summon(),
            { ...HIT, when: { if: 'ALLY_DEAD' } },
          ]),
        ),
      ],
      TARGET,
      5000,
    )
    expect(ofType(log, 'DEATH').length).toBeGreaterThan(0)
    expect(ofType(log, 'DAMAGE')).toHaveLength(0)
  })

  it('une tourelle invoquée charge son sort avec le temps', () => {
    const log = run(
      [
        summoner(
          spell('SELF', [
            summon({
              range: 6,
              basicAttack: false,
              energyPerSec: 100,
              spell: spell('ALL_ENEMIES', [HIT], { startEnergy: 0 }),
            }),
          ]),
          { energyPerSec: 1 },
        ),
      ],
      TARGET,
    )
    const casts = ofType(log, 'CAST').filter((e) => e.casterId === 'A0+1')
    expect(casts.length).toBeGreaterThan(0)
    expect(casts[0]?.t).toBeGreaterThanOrEqual(1500)
    expect(
      ofType(log, 'DAMAGE').find((e) => e.sourceId === 'A0+1'),
    ).toMatchObject({ targetId: 'B0', damage: 40 })
  })
})

describe('validation de l’invocation', () => {
  it.each<[string, Partial<SummonTemplate>, RegExp]>([
    ['sans PV', { hpPct: 0 }, /invocation invalide/],
    ['plus forte que le lanceur', { atkPct: 120 }, /invocation invalide/],
    ['sans portée', { range: 0 }, /invocation invalide/],
    ['sans attaque ni sort', { basicAttack: false }, /sans attaque/],
    [
      'qui invoque',
      { spell: spell('SELF', [summon()]) },
      /invocation qui invoque/,
    ],
    [
      'au sort invalide',
      { spell: spell('TARGET', [{ type: 'DAMAGE', atkPct: -1 }]) },
      /sort d’invocation/,
    ],
  ])('refuse une invocation %s', (_name, over, message) => {
    expect(() =>
      run([summoner(spell('SELF', [summon(over)]))], TARGET),
    ).toThrow(message)
  })
})
