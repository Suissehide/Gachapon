import { describe, expect, it } from '@jest/globals'

import type { Board } from '../../main/domain/combat/grid/board'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect, Spell } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000
const revive = (hpPct = 30): Effect => ({ type: 'REVIVE', hpPct })

const run = (
  teamA: GridUnit[],
  teamB: GridUnit[],
  timeoutMs = 8000,
  board?: Board,
) =>
  simulateGridBattle(
    battle(teamA, teamB, { rules: { timeoutMs }, ...(board && { board }) }),
  ).log

const raise = (effects: Effect[] = [revive()], over: Partial<Spell> = {}) =>
  spell({ type: 'DEAD_ALLY' }, effects, { cost: 200, ...over })

/** Soigneur à l'écart, qui ne fait que relever. */
const reviver = (s: Spell = raise(), over: Partial<GridUnit> = {}) =>
  dummy('A0', -2, 1, {
    hp: BIG,
    basicAttack: false,
    energyPerSec: 100,
    spell: s,
    ...over,
  })

const victim = (id = 'A1', q = -1, r = 0) => unit(id, q, r, { hp: 100 })
const KILLER = [unit('B0', 1, 0, { hp: BIG, atk: 200 })]

const actsOf = (log: ReturnType<typeof run>, id: string) =>
  log.filter(
    (e) =>
      (e.type === 'ATTACK' && e.attackerId === id) ||
      (e.type === 'MOVE' && e.unitId === id),
  )

describe('résurrection', () => {
  it('relève l’allié mort avec une part de ses PV, et il rejoue', () => {
    const log = run([reviver(), victim()], KILLER)
    const [entry] = ofType(log, 'REVIVE')
    const death = ofType(log, 'DEATH')[0]
    expect(entry).toMatchObject({ casterId: 'A0', targetId: 'A1', hp: 30 })
    expect(entry?.t).toBeGreaterThanOrEqual(death?.t as number)
    const after = actsOf(log, 'A1').filter((e) => e.t > (entry?.t as number))
    expect(after.length).toBeGreaterThan(0)
    expect(after[0]?.t).toBeGreaterThanOrEqual((entry?.t as number) + 500)
  })

  it('attend tant que personne n’est mort', () => {
    const log = run(
      [reviver(), dummy('A1', -1, 0)],
      [dummy('B0', 1, 0)],
      3000,
    )
    expect(ofType(log, 'CAST')).toHaveLength(0)
  })

  it('ne relève un allié qu’une fois', () => {
    const log = run([reviver(), victim()], KILLER)
    const deaths = ofType(log, 'DEATH').filter((e) => e.unitId === 'A1')
    expect(deaths).toHaveLength(2)
    expect(ofType(log, 'REVIVE')).toHaveLength(1)
  })

  it('choisit le mort le plus récent', () => {
    const log = run(
      [
        reviver(raise([revive()], { startEnergy: 0 }), { energyPerSec: 40 }),
        victim('A1', -1, 0),
        victim('A2', -1, 1),
      ],
      KILLER,
    )
    const [entry] = ofType(log, 'REVIVE')
    const before = ofType(log, 'DEATH').filter(
      (e) => e.t <= (entry?.t as number),
    )
    expect(before).toHaveLength(2)
    expect(entry?.targetId).toBe(before[1]?.unitId)
  })

  it('ne relève pas une invocation', () => {
    const log = run(
      [
        reviver(),
        dummy('A1', -1, 0, {
          basicAttack: false,
          energyPerSec: 50,
          spell: spell('SELF', [
            {
              type: 'SUMMON',
              summon: { hpPct: 50, atkPct: 50, range: 1, mobile: false },
            },
          ]),
        }),
      ],
      [dummy('B0', 1, 0)],
      3000,
    )
    expect(ofType(log, 'DEATH').map((e) => e.unitId)).toEqual(['A1+1'])
    expect(ofType(log, 'REVIVE')).toHaveLength(0)
  })

  it('applique les lignes suivantes à l’allié relevé', () => {
    const log = run(
      [
        reviver(
          raise([
            revive(),
            { type: 'SHIELD', maxHpPct: 20, durationMs: LONG },
          ]),
        ),
        victim(),
      ],
      KILLER,
    )
    const [entry] = ofType(log, 'REVIVE')
    expect(
      ofType(log, 'STATUS').find((e) => e.status === 'SHIELD'),
    ).toMatchObject({ t: entry?.t, targetId: 'A1', amount: 20 })
  })
})

describe('résurrection et place sur le plateau', () => {
  // A1 meurt en (-1, 0) ; l'invocation d'A2 prend sa case avant le retour.
  const cells = [
    { q: -2, r: 1 },
    { q: -2, r: 0 },
    { q: -1, r: 0 },
  ]
  const board = (spare: boolean): Board => ({
    id: 'etroit',
    cells: [...cells, { q: 1, r: 0 }, ...(spare ? [{ q: -3, r: 2 }] : [])],
    deployA: cells,
    deployB: [{ q: 1, r: 0 }],
  })
  const crowded = (spare: boolean) =>
    run(
      [
        reviver(raise([revive()], { startEnergy: 0 }), { energyPerSec: 50 }),
        dummy('A1', -1, 0, { hp: 100 }),
        dummy('A2', -2, 0, {
          hp: BIG,
          basicAttack: false,
          energyPerSec: 50,
          spell: spell(
            'SELF',
            [
              {
                type: 'SUMMON',
                summon: { hpPct: 100, atkPct: 50, range: 1, mobile: false },
              },
            ],
            { startEnergy: 0 },
          ),
        }),
      ],
      [unit('B0', 1, 0, { hp: BIG, atk: 200, range: 2, mobile: false })],
      5000,
      board(spare),
    )

  it('revient sur la case libre la plus proche si la sienne est prise', () => {
    const log = crowded(true)
    expect(ofType(log, 'SUMMON')[0]?.cell).toEqual({ q: -1, r: 0 })
    expect(ofType(log, 'REVIVE')).toMatchObject([
      { targetId: 'A1', cell: { q: -3, r: 2 } },
    ])
  })

  it('attend quand le plateau est plein', () => {
    const log = crowded(false)
    expect(ofType(log, 'SUMMON')[0]?.cell).toEqual({ q: -1, r: 0 })
    expect(ofType(log, 'REVIVE')).toHaveLength(0)
  })
})

describe('validation de la résurrection', () => {
  const check = (s: Spell) => () => run([reviver(s), victim()], KILLER)
  const SHIELD: Effect = { type: 'SHIELD', maxHpPct: 20, durationMs: LONG }

  it.each<[string, Spell, RegExp]>([
    [
      'hors de sa forme',
      spell('LOWEST_ALLY', [revive()], { cost: 200 }),
      /résurrection sans sa forme/,
    ],
    ['en deuxième ligne', raise([SHIELD, revive()]), /hors première ligne/],
    ['de plus de 50 %', raise([revive(60)]), /part de résurrection invalide/],
    ['trop peu chère', raise([revive()], { cost: 150 }), /trop peu chère/],
    [
      'suivie d’un dégât',
      raise([revive(), { type: 'DAMAGE', atkPct: 100 }]),
      /offensif/,
    ],
    ['absente de sa forme', raise([SHIELD]), /forme sans résurrection/],
  ])('refuse une résurrection %s', (_name, s, message) => {
    expect(check(s)).toThrow(message)
  })
})
