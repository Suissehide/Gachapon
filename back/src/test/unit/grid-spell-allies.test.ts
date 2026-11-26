import { describe, expect, it } from '@jest/globals'

import {
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import type { Effect } from '../../main/domain/combat/grid/spell'
import { battle, dummy, ofType, spell, unit } from './grid-fixtures'

const BIG = 100_000
const LONG = 60_000
const HIT: Effect = { type: 'DAMAGE', atkPct: 100 }

const run = (teamA: GridUnit[], teamB: GridUnit[]) =>
  simulateGridBattle(battle(teamA, teamB, { rules: { timeoutMs: 8000 } })).log

describe('lignes destinées aux alliés', () => {
  it('frappe la cible et soigne l’allié le plus blessé', () => {
    const log = run(
      [
        unit('A0', -1, 0, {
          range: 2,
          spell: spell(
            'TARGET',
            [HIT, { type: 'HEAL', atkPct: 100, to: 'LOWEST_ALLY' }],
            { cost: 10, startEnergy: 0 },
          ),
        }),
        // À distance égale, B0 vise le plus faible : A1 prend tous les coups.
        dummy('A1', -1, 1, { hp: 500 }),
      ],
      [unit('B0', 1, 0, { mobile: false, range: 2, hp: BIG, atk: 20 })],
    )
    const heals = ofType(log, 'HEAL')
    expect(heals.length).toBeGreaterThan(0)
    expect(heals.every((e) => e.targetId === 'A1')).toBe(true)
    expect(ofType(log, 'DAMAGE').some((e) => e.targetId === 'B0')).toBe(true)
  })

  const shielding = (when?: Effect['when']) =>
    ofType(
      run(
        [
          unit('A0', -1, 0, {
            range: 2,
            spell: spell('ALL_ENEMIES', [
              HIT,
              {
                type: 'SHIELD',
                atkPct: 50,
                durationMs: LONG,
                to: 'ALL_ALLIES',
                ...(when && { when }),
              },
            ]),
          }),
          dummy('A1', -1, 1),
        ],
        [
          dummy('B0', 1, 0, { hp: BIG }),
          dummy('B1', 2, 0, { hp: BIG }),
          dummy('B2', 2, -1, { hp: BIG }),
        ],
      ),
      'STATUS',
    ).filter((e) => e.t === 0)

  it('protège chaque allié une seule fois, même en zone', () => {
    expect(shielding().map((e) => e.targetId).sort()).toEqual(['A0', 'A1'])
  })

  it('lit sa condition sur la cible de la forme', () => {
    expect(shielding({ if: 'TARGET_HP_BELOW', pct: 10 })).toHaveLength(0)
    expect(shielding({ if: 'TARGET_HP_ABOVE', pct: 10 })).toHaveLength(2)
  })
})

describe('validation des destinataires', () => {
  const check = (effect: Effect) => () =>
    simulateGridBattle(
      battle([unit('A0', -1, 0, { spell: spell('TARGET', [HIT, effect]) })], []),
    )

  it('accepte un soin pour un allié sur un sort offensif', () => {
    expect(
      check({ type: 'HEAL', atkPct: 50, to: 'LOWEST_ALLY' }),
    ).not.toThrow()
  })

  it('refuse un dégât destiné aux alliés', () => {
    expect(check({ ...HIT, to: 'ALL_ALLIES' })).toThrow(
      /effet offensif sur des alliés/,
    )
  })

  it('refuse un destinataire inconnu', () => {
    expect(
      check({ type: 'HEAL', atkPct: 50, to: 'ALLIES' as 'SELF' }),
    ).toThrow(/destinataire inconnu/)
  })
})
