import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { toBossUnit, toTotemUnit } from '../../main/domain/combat/grid/boss-unit'
import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import { CAMPAIGN_BOSSES } from '../../main/domain/content/monsters/bosses.definitions'
import { referenceUnits } from '../helpers/grid-tournament'
import { ofType } from './grid-fixtures'

const CELLS = {
  boss: { q: 1, r: 0 },
  totems: [
    { q: 2, r: -2 },
    { q: 2, r: 1 },
  ],
}
const first = Object.values(CAMPAIGN_BOSSES)[0]
if (!first) {
  throw new Error('aucun boss')
}

describe('unités de boss', () => {
  it('les cases du combat de boss sont dans la zone du camp B', () => {
    const deploy = new Set(DEFAULT_BOARD.deployB.map(cellKey))
    for (const c of [CELLS.boss, ...CELLS.totems]) {
      expect(deploy.has(cellKey(c))).toBe(true)
    }
  })

  it('un boss prend son profil, à l’échelle, et la marque boss', () => {
    const base = gridBaseStats('RARE', 'BALANCED')
    const p = first.profile
    const u = toBossUnit({ id: 'B0', cell: CELLS.boss, boss: first, element: 'FIRE', scale: 3 })
    expect(u).toMatchObject({
      hp: Math.round(base.hp * p.hp * 3),
      atk: Math.round(base.atk * p.atk * 3),
      def: Math.round(base.def * p.def * 3),
      spd: p.spd,
      range: p.range,
      boss: true,
      element: 'FIRE',
      mobile: true,
    })
    expect(
      toBossUnit({ id: 'B0', cell: CELLS.boss, boss: first, element: 'FIRE', scale: 3, hp: 1_000_000 }).hp,
    ).toBe(1_000_000)
  })

  it('un totem est immobile, ne frappe pas, et vit d’une part des PV du boss', () => {
    const boss = toBossUnit({ id: 'B0', cell: CELLS.boss, boss: first, element: 'FIRE', scale: 2 })
    const t = toTotemUnit({ id: 'B1', cell: CELLS.totems[0] as never, boss: first, bossUnit: boss })
    expect(t).toMatchObject({
      mobile: false,
      basicAttack: false,
      atk: 0,
      def: boss.def,
      hp: Math.round(boss.hp * (first.totem?.hpShare ?? 0)),
      energyPerSec: first.totem?.energyPerSec,
      element: 'FIRE',
    })
    expect(t.spell?.shape.type).toBe('ALLY_BOSS')
    expect(t.boss).toBeUndefined()
  })

  it.each(Object.entries(CAMPAIGN_BOSSES))(
    'le combat du boss %s se joue : le boss lance, un totem le sert',
    (_sprite, boss) => {
      let bossCasts = 0
      let totemCasts = 0
      for (const seed of ['a', 'b', 'c']) {
        const bossUnit = toBossUnit({ id: 'B0', cell: CELLS.boss, boss, element: 'DARK', scale: 1 })
        const totems = CELLS.totems.map((cell, i) =>
          toTotemUnit({ id: `B${i + 1}`, cell, boss, bossUnit }),
        )
        const { log } = simulateGridBattle({
          board: DEFAULT_BOARD,
          teamA: referenceUnits('A'),
          teamB: [bossUnit, ...totems],
          seed,
        })
        const casts = ofType(log, 'CAST')
        bossCasts += casts.filter((c) => c.casterId === 'B0').length
        const fromTotems = casts.filter((c) => c.casterId !== 'B0' && c.casterId.startsWith('B') && !c.casterId.includes('+'))
        totemCasts += fromTotems.length
        expect(fromTotems.every((c) => c.targetIds.join() === 'B0')).toBe(true)
        expect(['WIN', 'TIMEOUT']).toContain(log.at(-1)?.type)
      }
      expect(bossCasts).toBeGreaterThan(0)
      expect(totemCasts).toBeGreaterThan(0)
    },
  )
})
