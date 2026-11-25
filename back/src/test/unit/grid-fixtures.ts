import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import type {
  GridBattleInput,
  GridUnit,
} from '../../main/domain/combat/grid/grid-simulator'

/** Unité de test : corps-à-corps mobile, sans défense ni critique. */
export function unit(
  id: string,
  q: number,
  r: number,
  over: Partial<GridUnit> = {},
): GridUnit {
  return {
    id,
    cell: { q, r },
    hp: 1000,
    atk: 100,
    def: 0,
    spd: 100,
    critRate: 0,
    critDmg: 150,
    armorPen: 0,
    lifesteal: 0,
    range: 1,
    mobile: true,
    element: null,
    ...over,
  }
}

export function battle(
  teamA: GridUnit[],
  teamB: GridUnit[],
  over: Partial<GridBattleInput> = {},
): GridBattleInput {
  return { board: DEFAULT_BOARD, teamA, teamB, seed: 'graine', ...over }
}
