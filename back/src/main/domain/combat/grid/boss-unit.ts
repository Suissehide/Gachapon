import type { Boss, Totem } from '../../content/monsters/bosses.definitions'
import type { Element } from '../element'
import { gridBaseStats } from './grid-card-stats'
import type { GridUnit } from './grid-simulator'
import type { Cell } from './hex'

const BARE = { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 }

export type BossUnitInput = {
  id: string
  cell: Cell
  boss: Boss
  element: Element
  /** Échelle de difficulté du niveau : multiplie PV, ATQ et DEF. */
  scale: number
  appearance?: string
  /** Remplace les PV calculés : le raid impose les siens. */
  hp?: number
}

/**
 * Un boss sur la grille. Son profil s'applique aux stats d'une carte rare
 * Équilibrée : il ne suit aucun archétype, sa vitesse et sa portée sont à lui.
 */
export function toBossUnit(input: BossUnitInput): GridUnit {
  const base = gridBaseStats('RARE', 'BALANCED')
  const { profile, spell } = input.boss
  return {
    ...BARE,
    id: input.id,
    cell: input.cell,
    hp: input.hp ?? Math.round(base.hp * profile.hp * input.scale),
    atk: Math.round(base.atk * profile.atk * input.scale),
    def: Math.round(base.def * profile.def * input.scale),
    spd: profile.spd,
    range: profile.range,
    mobile: true,
    boss: true,
    element: input.element,
    spell,
    name: input.boss.nameFr,
    nameEn: input.boss.nameEn,
    spellName: input.boss.spellNameFr,
    spellNameEn: input.boss.spellNameEn,
    imageUrl: input.appearance ?? null,
  }
}

/**
 * Un totem du boss : planté là, il ne frappe pas et charge son sort avec le
 * temps pour renforcer son boss. Il a sa défense et une part de ses PV.
 */
export function toTotemUnit(input: {
  id: string
  cell: Cell
  totem: Totem
  bossUnit: GridUnit
}): GridUnit {
  const { totem } = input
  return {
    ...BARE,
    id: input.id,
    cell: input.cell,
    hp: Math.round(input.bossUnit.hp * totem.hpShare),
    atk: 0,
    def: input.bossUnit.def,
    spd: 100,
    range: 1,
    mobile: false,
    basicAttack: false,
    energyPerSec: totem.energyPerSec,
    element: input.bossUnit.element,
    spell: totem.spell,
    name: totem.nameFr,
    nameEn: totem.nameEn,
    imageUrl: null,
  }
}
