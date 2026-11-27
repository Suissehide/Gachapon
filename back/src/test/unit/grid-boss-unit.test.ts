import { describe, expect, it } from '@jest/globals'

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { toBossUnit, toTotemUnit } from '../../main/domain/combat/grid/boss-unit'
import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import {
  type GridLogEntry,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { cellKey } from '../../main/domain/combat/grid/hex'
import {
  type Boss,
  CAMPAIGN_BOSSES,
} from '../../main/domain/content/monsters/bosses.definitions'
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
    const totem = first.totems?.[0]
    if (!totem) {
      throw new Error('boss sans totem')
    }
    const t = toTotemUnit({ id: 'B1', cell: CELLS.totems[0] as never, totem, bossUnit: boss })
    expect(t).toMatchObject({
      mobile: false,
      basicAttack: false,
      atk: 0,
      def: boss.def,
      hp: Math.round(boss.hp * totem.hpShare),
      energyPerSec: totem.energyPerSec,
      element: 'FIRE',
    })
    expect(t.spell?.shape.type).toBe('ALLY_BOSS')
    expect(t.boss).toBeUndefined()
  })

  /** Le combat d'un boss et de ses deux totems contre l'équipe de référence. */
  function bossFight(boss: Boss, seed: string, scale = 1) {
    const bossUnit = toBossUnit({ id: 'B0', cell: CELLS.boss, boss, element: 'DARK', scale })
    const totems = (boss.totems ?? []).map((totem, i) =>
      toTotemUnit({ id: `B${i + 1}`, cell: CELLS.totems[i] as never, totem, bossUnit }),
    )
    return simulateGridBattle({
      board: DEFAULT_BOARD,
      teamA: referenceUnits('A'),
      teamB: [bossUnit, ...totems],
      seed,
    }).log
  }
  /** Effets d'une unité réellement reçus par une autre. */
  const landed = (log: GridLogEntry[], sourceId: string) =>
    log.filter(
      (e) =>
        (e.type === 'HEAL' || e.type === 'ENERGY' || (e.type === 'STATUS' && !e.resisted)) &&
        e.sourceId === sourceId,
    )

  it.each(Object.entries(CAMPAIGN_BOSSES))(
    'le combat du boss %s se joue : le boss lance, chaque totem le sert vraiment',
    (_sprite, boss) => {
      let bossCasts = 0
      const served = [0, 0]
      for (const seed of ['a', 'b', 'c']) {
        const log = bossFight(boss, seed, 2)
        bossCasts += ofType(log, 'CAST').filter((c) => c.casterId === 'B0').length
        for (const i of [0, 1]) {
          const effects = landed(log, `B${i + 1}`)
          served[i] = (served[i] ?? 0) + effects.length
          expect(effects.every((e) => 'targetId' in e && e.targetId === 'B0')).toBe(true)
        }
        expect(['WIN', 'TIMEOUT']).toContain(log.at(-1)?.type)
      }
      expect(bossCasts).toBeGreaterThan(0)
      expect(served[0]).toBeGreaterThan(0)
      expect(served[1]).toBeGreaterThan(0)
    },
  )

  it('l’Empoisonneur frappe bien ceux qui portent son poison', () => {
    const boss = CAMPAIGN_BOSSES[2] as Boss
    let casts = 0
    let striking = 0
    for (const seed of ['a', 'b', 'c', 'd']) {
      const log = bossFight(boss, seed, 2)
      const times = ofType(log, 'CAST').filter((c) => c.casterId === 'B0').map((c) => c.t)
      casts += Math.max(0, times.length - 1)
      striking += times
        .slice(1)
        .filter((t) =>
          log.some((e) => e.type === 'DAMAGE' && e.kind === 'SPELL' && e.sourceId === 'B0' && e.t === t),
        ).length
    }
    expect(casts).toBeGreaterThan(3)
    expect(striking / casts).toBeGreaterThanOrEqual(0.7)
  })
})
