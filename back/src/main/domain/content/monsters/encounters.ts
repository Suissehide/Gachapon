import { toBossUnit, toTotemUnit } from '../../combat/grid/boss-unit'
import { defaultFormation, mirror } from '../../combat/grid/formation'
import { gridTeamPower } from '../../combat/grid/grid-power'
import type { GridUnit } from '../../combat/grid/grid-simulator'
import type { Cell } from '../../combat/grid/hex'
import { toMonsterUnit } from '../../combat/grid/monster-unit'
import type { TowerElement } from '../../tower/tower-slots'
import { spriteKey } from '../bestiary.definitions'
import {
  BOSS_ELEMENT_BY_CHAPTER,
  BOSS_SPRITE_BY_CHAPTER,
  CHAPTER_COUNT,
  CHAPTER_FAMILIES,
  STAGES_PER_CHAPTER,
} from '../campaign.definitions'
import { CAMPAIGN_BOSSES, RAID_BOSSES } from './bosses.definitions'
import {
  CAMPAIGN_SCALES,
  RAID_SCALES,
  TOWER_SCALES,
  WANDERER_SCALES,
} from './encounter-scales'
import type { MonsterVariant } from './monster'
import {
  monsterKey,
  monstersOf,
  monstersOfFamily,
} from './monsters.definitions'

/** Ce que le monstre errant a de PV en plus : il se bat seul contre l'équipe. */
export const WANDERER_HP_MULT = 4

const MELEE = new Set(['TANK', 'FIGHTER', 'BALANCED', 'ASSASSIN'])
const KILLERS = new Set(['FIGHTER', 'BALANCED', 'ASSASSIN', 'MAGE', 'RANGER'])
const BOSS_CELL: Cell = { q: 1, r: 0 }
const TOTEM_CELLS: readonly Cell[] = [
  { q: 2, r: -2 },
  { q: 2, r: 1 },
]

function at<T>(table: readonly T[], index: number, what: string): T {
  const value = table[index]
  if (value === undefined) {
    throw new Error(`${what} : index ${index} hors table`)
  }
  return value
}

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))

/** Le plus petit pas ≥ 2 premier avec `length` : la rotation passe partout. */
function stepFor(length: number): number {
  let step = 2
  while (gcd(step, length) !== 1) {
    step += 1
  }
  return step
}

const byKey = (variants: MonsterVariant[]): MonsterVariant[] =>
  [...variants].sort((a, b) => monsterKey(a).localeCompare(monsterKey(b)))

/**
 * `size` monstres pris à la suite dans le vivier, en tournant d'un combat au
 * suivant. On avance d'un cran tant que la composition ne passe pas `ok`.
 */
function rotate(
  pool: MonsterVariant[],
  size: number,
  turn: number,
  ok: (team: MonsterVariant[]) => boolean,
): MonsterVariant[] {
  const step = stepFor(pool.length)
  for (let shift = 0; shift < pool.length; shift++) {
    const start = turn * step + shift
    const team = Array.from(
      { length: size },
      (_, i) => pool[(start + i) % pool.length] as MonsterVariant,
    )
    if (ok(team)) {
      return team
    }
  }
  throw new Error('Aucune composition valide dans ce vivier')
}

/** Trois monstres au chapitre 1, quatre au chapitre 2, cinq ensuite. */
export const stageSize = (chapter: number): 3 | 4 | 5 =>
  chapter === 1 ? 3 : chapter === 2 ? 4 : 5

const roles = (team: MonsterVariant[]): number =>
  new Set(team.map((m) => m.archetype)).size

/** Les monstres d'un niveau normal : les variantes des familles du chapitre. */
export function campaignMonsters(
  chapter: number,
  index: number,
): MonsterVariant[] {
  const families = at(CHAPTER_FAMILIES, chapter - 1, 'Familles du chapitre')
  const pool = byKey(families.flatMap(monstersOfFamily))
  const size = stageSize(chapter)
  if (pool.length <= size) {
    // Bestiaire trop court pour tourner : on écarte une variante et on
    // complète en redoublant les suivantes, différentes à chaque niveau.
    const out = index % pool.length
    const kept = pool.filter((_m, i) => i !== out || pool.length === 1)
    return Array.from({ length: size }, (_, i) =>
      i < kept.length
        ? at(kept, i, 'Vivier')
        : at(pool, (index + 2 + i) % pool.length, 'Vivier'),
    )
  }
  return rotate(pool, size, index - 1, (team) => size < 4 || roles(team) >= 2)
}

/** Les cinq monstres d'un étage de tour, tous de son élément. */
export function towerMonsters(
  element: TowerElement,
  floor: number,
): MonsterVariant[] {
  return rotate(
    byKey(monstersOf(element)),
    5,
    floor - 1,
    (team) =>
      roles(team) >= 3 &&
      team.some((m) => MELEE.has(m.archetype)) &&
      team.some((m) => !MELEE.has(m.archetype)),
  )
}

/** Une équipe de monstres placée côté B, en miroir du placement par défaut. */
function monsterTeam(
  monsters: MonsterVariant[],
  scale: number,
  spriteSeed: number,
): GridUnit[] {
  const cells = defaultFormation(monsters.map((m) => m.archetype)).map(mirror)
  return monsters.map((variant, i) =>
    toMonsterUnit({
      id: `B${i}`,
      cell: at(cells, i, 'Cases'),
      variant,
      scale,
      appearance: spriteKey(variant.family, spriteSeed + i),
    }),
  )
}

/** Vrai si le contenu du jeu décrit ce niveau de campagne. */
export const hasCampaignEncounter = (chapter: number, index: number): boolean =>
  Number.isInteger(chapter) &&
  Number.isInteger(index) &&
  chapter >= 1 &&
  chapter <= CHAPTER_COUNT &&
  index >= 1 &&
  index <= STAGES_PER_CHAPTER

/** Le combat d'un niveau de campagne ; le dixième est le boss et ses totems. */
export function campaignEncounter(
  chapter: number,
  index: number,
  scale = at(
    at(CAMPAIGN_SCALES, chapter - 1, 'Échelles'),
    index - 1,
    'Échelles',
  ),
): GridUnit[] {
  if (index < STAGES_PER_CHAPTER) {
    return monsterTeam(
      campaignMonsters(chapter, index),
      scale,
      chapter * 10 + index,
    )
  }
  const sprite = at(BOSS_SPRITE_BY_CHAPTER, chapter - 1, 'Boss du chapitre')
  const boss = CAMPAIGN_BOSSES[sprite]
  if (!boss) {
    throw new Error(`Boss ${sprite} introuvable`)
  }
  const bossUnit = toBossUnit({
    id: 'B0',
    cell: BOSS_CELL,
    boss,
    element: at(BOSS_ELEMENT_BY_CHAPTER, chapter - 1, 'Élément du boss'),
    scale,
    appearance: `monsters/bosses/BOSS-${String(sprite).padStart(3, '0')}`,
  })
  return [
    bossUnit,
    ...(boss.totems ?? []).map((totem, i) =>
      toTotemUnit({
        id: `B${i + 1}`,
        cell: at(TOTEM_CELLS, i, 'Cases des totems'),
        totem,
        bossUnit,
      }),
    ),
  ]
}

export function towerEncounter(
  element: TowerElement,
  floor: number,
  scale = at(TOWER_SCALES[element], floor - 1, 'Échelles de tour'),
): GridUnit[] {
  return monsterTeam(towerMonsters(element, floor), scale, floor)
}

/** Le monstre errant d'un niveau : un de ses monstres offensifs, seul, en boss. */
export function wandererEncounter(
  chapter: number,
  stageIndex: number,
  scale?: number,
): GridUnit[] {
  // Un niveau de boss n'a pas de monstres : son errant est celui du niveau
  // qui le précède.
  const index = Math.min(stageIndex, STAGES_PER_CHAPTER - 1)
  const scaled =
    scale ??
    at(at(WANDERER_SCALES, chapter - 1, 'Échelles'), index - 1, 'Échelles')
  // Seul contre une équipe, il doit pouvoir la vaincre : un Tank ou un
  // Soutien errant ne ferait que durer jusqu'à la fin du temps.
  const monsters = campaignMonsters(chapter, index)
  const variant =
    monsters.find((m) => KILLERS.has(m.archetype)) ??
    at(monsters, 0, 'Monstres du niveau')
  return [
    toMonsterUnit({
      id: 'B0',
      cell: BOSS_CELL,
      variant,
      scale: scaled,
      boss: true,
      hpMult: WANDERER_HP_MULT,
      appearance: spriteKey(variant.family, chapter * 10 + index),
    }),
  ]
}

/** Le boss de raid, seul. Ses PV sont ceux de la barre, que le raid impose. */
export function raidEncounter(
  element: TowerElement,
  hp: number,
  scale = RAID_SCALES[element],
): GridUnit[] {
  return [
    toBossUnit({
      id: 'B0',
      cell: BOSS_CELL,
      boss: RAID_BOSSES[element],
      element,
      scale,
      hp,
    }),
  ]
}

/**
 * Les adversaires à présenter avant un combat. Les totems d'un boss sont du
 * terrain : plantés là, ils ne se battent pas.
 */
export const encounterCast = (units: readonly GridUnit[]): GridUnit[] =>
  units.filter((u) => u.mobile)

/** Puissance recommandée d'un combat : un repère d'affichage. */
export const encounterPower = (units: readonly GridUnit[]): number =>
  gridTeamPower(units)
