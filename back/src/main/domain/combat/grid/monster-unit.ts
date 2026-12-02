import { FAMILY_BUILDS } from '../../content/monsters/family-builds'
import type { MonsterVariant } from '../../content/monsters/monster'
import { gridBaseStats } from './grid-card-stats'
import type { GridUnit } from './grid-simulator'
import type { Cell } from './hex'

export type MonsterUnitInput = {
  /** Identifiant de l'unité dans le combat, ex. "B0". */
  id: string
  cell: Cell
  variant: MonsterVariant
  /** Échelle de difficulté du niveau : multiplie PV, ATQ et DEF. */
  scale: number
  /** Clé de l'illustration, ex. "monsters/slimes/SLIME-003". */
  appearance?: string
  /** Monstre seul face à l'équipe (errant) : carte géante, non exécutable. */
  boss?: boolean
  hpMult?: number
}

/** Les stats de critique d'un monstre : celles d'une carte sans équipement. */
const BARE = { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 }

/**
 * Un monstre tel qu'il entre sur la grille : les stats d'une carte rare de son
 * archétype, inclinées par le gabarit de sa famille, à l'échelle du niveau.
 * Sa fiche de sort est jouée telle quelle : un monstre n'a pas de palier.
 */
export function toMonsterUnit(input: MonsterUnitInput): GridUnit {
  const { variant, scale } = input
  const base = gridBaseStats('RARE', variant.archetype)
  const build = FAMILY_BUILDS[variant.family]
  return {
    ...BARE,
    id: input.id,
    cell: input.cell,
    hp: Math.round(base.hp * build.hp * scale * (input.hpMult ?? 1)),
    atk: Math.round(base.atk * build.atk * scale),
    def: Math.round(base.def * build.def * scale),
    spd: base.spd + build.spd,
    range: base.range,
    mobile: true,
    element: variant.element,
    archetype: variant.archetype,
    spell: variant.spell,
    spellName: variant.nameFr,
    spellNameEn: variant.nameEn,
    imageUrl: input.appearance ?? null,
    ...(variant.archetype === 'ASSASSIN' && { openingLeap: true }),
    ...(input.boss && { boss: true }),
  }
}
