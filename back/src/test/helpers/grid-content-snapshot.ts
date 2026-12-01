// Le contenu de grille réduit à ce qui décide d'un combat, pour le figer dans
// une fixture (src/test/unit/fixtures/grid-content.json).

import type { GridUnit } from '../../main/domain/combat/grid/grid-simulator'
import {
  CHAPTER_COUNT,
  STAGES_PER_CHAPTER,
} from '../../main/domain/content/campaign.definitions'
import {
  campaignEncounter,
  raidEncounter,
  towerEncounter,
  wandererEncounter,
} from '../../main/domain/content/monsters/encounters'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
} from '../../main/domain/tower/tower-slots'

/** Une unité sur une ligne : lisible dans un diff de fixture. */
const line = (u: GridUnit): string =>
  [
    u.id,
    `${u.cell.q},${u.cell.r}`,
    `PV ${u.hp}`,
    `ATQ ${u.atk}`,
    `DEF ${u.def}`,
    `VIT ${u.spd}`,
    `portée ${u.range}`,
    u.element ?? '-',
    u.archetype ?? (u.boss ? 'BOSS' : 'TOTEM'),
    u.spell?.id ?? '-',
    u.imageUrl ?? '-',
  ].join(' | ')

export function frozenGridContent(): Record<string, string[]> {
  const content: Record<string, string[]> = {}
  for (let chapter = 1; chapter <= CHAPTER_COUNT; chapter++) {
    for (let index = 1; index <= STAGES_PER_CHAPTER; index++) {
      content[`campagne ${chapter}-${index}`] = campaignEncounter(
        chapter,
        index,
      ).map(line)
      if (index < STAGES_PER_CHAPTER) {
        content[`errant ${chapter}-${index}`] = wandererEncounter(
          chapter,
          index,
        ).map(line)
      }
    }
  }
  for (const element of TOWER_ELEMENTS) {
    for (let floor = 1; floor <= TOWER_FLOOR_COUNT; floor++) {
      content[`tour ${element} ${floor}`] = towerEncounter(element, floor).map(
        line,
      )
    }
    // PV à 1 : le raid impose les siens, seul le reste du boss est figé.
    content[`raid ${element}`] = raidEncounter(element, 1).map(line)
  }
  return content
}
