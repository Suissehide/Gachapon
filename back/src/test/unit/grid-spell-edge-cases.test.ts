import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect, Spell } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }
const SHIELD: Effect = { type: 'SHIELD', maxHpPct: 20, durationMs: LONG }
const SUMMON: Effect = {
  type: 'SUMMON',
  summon: { hpPct: 50, atkPct: 50, range: 1, mobile: false },
}

const run = (
  teamA: GridUnit[],
  teamB: GridUnit[],
  timeoutMs = 4000,
  seed = 'graine',
) =>
  simulateGridBattle(battle(teamA, teamB, { seed, rules: { timeoutMs } })).log

describe('cas limites des briques', () => {
  it('une bombe ne frappe pas l’invocation morte avec son porteur', () => {
    const fight = (seed: string) => run(
      [
        dummy('A0', -1, 0, {
          atk: 100,
          range: 2,
          basicAttack: false,
          energyPerSec: 100,
          spell: spell(
            'TARGET',
            [{ type: 'BOMB', atkPct: 200, delayMs: 2000 }],
            { startEnergy: 0 },
          ),
        }),
      ],
      [
        dummy('B0', 1, 0, {
          hp: 150,
          energyPerSec: 1,
          spell: spell('SELF', [SUMMON]),
        }),
        dummy('B1', 3, 0, { hp: BIG }),
      ],
      4000,
      seed,
    )
    // Selon la graine, la bombe est posée sur B0 ou sur son invocation.
    for (let i = 0; i < 20; i++) {
      const dead = new Set<string>()
      for (const e of fight(`bombe-${i}`)) {
        if (e.type === 'DEATH') {
          dead.add(e.unitId)
        }
        if (e.type === 'DAMAGE') {
          expect(dead.has(e.targetId)).toBe(false)
        }
      }
      expect([...dead].sort()).toEqual(['B0', 'B0+1'])
    }
  })

  it('la condition d’une ligne pour soi lit la cible visée, pas une voisine', () => {
    // B0, visée et blessée par la première attaque ; B1, intacte, à la même
    // distance du lanceur.
    for (let i = 0; i < 30; i++) {
      const log = run(
        [
          unit('A0', -1, 0, {
            range: 2,
            spell: spell(
              'TARGET_ADJACENT',
              [
                {
                  type: 'STATUS',
                  status: 'ATK_UP',
                  pct: 20,
                  durationMs: LONG,
                  to: 'SELF',
                  when: { if: 'TARGET_HP_BELOW', pct: 99.9 },
                },
              ],
              { cost: 10, startEnergy: 0 },
            ),
          }),
        ],
        [dummy('B0', 1, 0), dummy('B1', 1, -1, { hp: BIG })],
        4000,
        `visee-${i}`,
      )
      const first = ofType(log, 'CAST')[0]
      expect(
        ofType(log, 'STATUS').filter((e) => e.t === first?.t),
      ).toHaveLength(1)
    }
  })

  it('un sort à forme ennemie part même si son soin n’a personne à soigner', () => {
    const log = run(
      [
        unit('A0', -1, 0, {
          range: 2,
          spell: spell('TARGET', [
            { type: 'HEAL', atkPct: 50, to: 'LOWEST_ALLY' },
          ]),
        }),
      ],
      [dummy('B0', 1, 0, { hp: BIG })],
      1000,
    )
    expect(ofType(log, 'CAST')).toHaveLength(1)
  })

  it('relève un allié puis protège toute l’équipe, lui compris', () => {
    const log = run(
      [
        dummy('A0', -2, 1, {
          hp: BIG,
          basicAttack: false,
          energyPerSec: 100,
          spell: spell(
            { type: 'DEAD_ALLY' },
            [
              { type: 'REVIVE', hpPct: 30 },
              { ...SHIELD, to: 'ALL_ALLIES' },
              { type: 'HEAL', maxHpPct: 10, to: 'LOWEST_ALLY' },
            ],
            { cost: 200 },
          ),
        }),
        unit('A1', -1, 0, { hp: 100 }),
      ],
      [unit('B0', 1, 0, { hp: BIG, atk: 200 })],
      8000,
    )
    const [revive] = ofType(log, 'REVIVE')
    const at = (e: { t: number }) => e.t === revive?.t
    expect(
      ofType(log, 'STATUS')
        .filter(at)
        .map((e) => e.targetId)
        .sort(),
    ).toEqual(['A0', 'A1'])
    expect(ofType(log, 'HEAL').filter(at).map((e) => e.targetId)).toEqual([
      'A1',
    ])
  })
})

describe('validation des fiches détournées', () => {
  const raise = (effects: Effect[]) =>
    spell({ type: 'DEAD_ALLY' }, effects, { cost: 200 })
  const REVIVE: Effect = { type: 'REVIVE', hpPct: 30 }

  it.each<[string, Spell, RegExp]>([
    [
      'résurrection destinée au lanceur',
      raise([{ ...REVIVE, to: 'SELF' }]),
      /résurrection détournée/,
    ],
    [
      'résurrection sous condition',
      raise([{ ...REVIVE, when: { if: 'CASTER_HP_BELOW', pct: 50 } }]),
      /résurrection détournée/,
    ],
    ['double résurrection', raise([REVIVE, REVIVE]), /hors première ligne/],
    [
      'invocation avec destinataire',
      spell('TARGET', [HIT, { ...SUMMON, to: 'LOWEST_ALLY' }]),
      /invocation avec destinataire/,
    ],
    [
      'don d’énergie à soi seul',
      spell('SELF', [{ type: 'ENERGY_GIVE', pct: 20 }]),
      /à soi-même/,
    ],
  ])('refuse une %s', (_name, s, message) => {
    expect(() =>
      run([unit('A0', -1, 0, { spell: s })], [dummy('B0', 1, 0)]),
    ).toThrow(message)
  })

  it('refuse un identifiant réservé aux invocations', () => {
    expect(() => run([unit('A0+1', -1, 0)], [dummy('B0', 1, 0)])).toThrow(
      /identifiant réservé/,
    )
  })
})
