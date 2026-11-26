import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import type {
  GridBattleInput,
  GridLogEntry,
  GridUnit,
} from '../../main/domain/combat/grid/grid-simulator'
import type {
  Effect,
  Shape,
  Spell,
} from '../../main/domain/combat/grid/spell'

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

/** Cible d'entraînement : immobile, sans attaque. */
export const dummy = (
  id: string,
  q: number,
  r: number,
  over: Partial<GridUnit> = {},
): GridUnit => unit(id, q, r, { mobile: false, atk: 0, ...over })

/** Sort de test, prêt dès le début du combat sauf mention contraire. */
export function spell(
  shape: Shape['type'] | Shape,
  effects: Effect[],
  over: Partial<Spell> = {},
): Spell {
  return {
    id: 'sort',
    cost: 100,
    startEnergy: over.cost ?? 100,
    shape: typeof shape === 'string' ? ({ type: shape } as Shape) : shape,
    effects,
    ...over,
  }
}

export const ofType = <T extends GridLogEntry['type']>(
  log: GridLogEntry[],
  type: T,
) => log.filter((e): e is Extract<GridLogEntry, { type: T }> => e.type === type)
