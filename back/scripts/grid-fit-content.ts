/**
 * Règle la difficulté du contenu de grille : cherche, pour chaque combat,
 * l'échelle de stats des monstres qui donne au joueur de référence son taux
 * de victoire cible, et réécrit
 * src/main/domain/content/monsters/encounter-scales.ts.
 * Cœur : src/test/helpers/grid-calibration.ts.
 *
 * npx tsx scripts/grid-fit-content.ts [campaign|wanderer|tower|all]
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  campaignProfile,
  towerFloorProfile,
  WANDERER_TARGET,
} from '../prisma/seed/balance-calibration'
import {
  CHAPTER_COUNT,
  STAGES_PER_CHAPTER,
} from '../src/main/domain/content/campaign.definitions'
import {
  CAMPAIGN_SCALES,
  RAID_HP_PER_MEMBER,
  RAID_SCALE,
  TOWER_SCALES,
  WANDERER_SCALES,
} from '../src/main/domain/content/monsters/encounter-scales'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
  type TowerElement,
} from '../src/main/domain/tower/tower-slots'
import {
  campaignWinRateOnGrid,
  type Fit,
  fitScale,
  towerWinRateOnGrid,
  wandererWinRateOnGrid,
} from '../src/test/helpers/grid-calibration'

const mode = process.argv[2] ?? 'all'
const wants = (what: string) => mode === 'all' || mode === what

/** Tolérance du lissage : au-delà, l'échelle brute est gardée. */
const SMOOTH_TOLERANCE = 0.08

const round = (scale: number) => Number(scale.toPrecision(3))
const pct = (rate: number) => `${(rate * 100).toFixed(0)} %`
const chapters = Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1)
const normals = Array.from({ length: STAGES_PER_CHAPTER - 1 }, (_, i) => i + 1)
const missed: string[] = []

function report(label: string, fit: Fit, target: number): number {
  const scale = round(fit.scale)
  console.log(
    `${label.padEnd(16)} échelle ${String(scale).padStart(7)}  ${pct(fit.winRate).padStart(5)} (cible ${pct(target)})${fit.reached ? '' : '  ← CIBLE NON ATTEINTE'}`,
  )
  if (!fit.reached) {
    missed.push(label)
  }
  return scale
}

/**
 * Lisse les échelles d'une série par moyenne glissante (géométrique) de
 * fenêtre 3. Une valeur lissée n'est gardée que si le taux mesuré reste dans
 * la tolérance : la cible prime sur la régularité.
 */
function smooth(
  raw: number[],
  target: number,
  winRateAt: (i: number, scale: number) => number,
): number[] {
  return raw.map((scale, i) => {
    const window = raw.slice(Math.max(0, i - 1), i + 2)
    const mean = round(
      Math.exp(window.reduce((sum, s) => sum + Math.log(s), 0) / window.length),
    )
    return Math.abs(winRateAt(i, mean) - target) <= SMOOTH_TOLERANCE
      ? mean
      : scale
  })
}

let campaign = CAMPAIGN_SCALES.map((row) => [...row])
let wanderer = WANDERER_SCALES.map((row) => [...row])
const tower: Record<TowerElement, number[]> = {
  FIRE: [...TOWER_SCALES.FIRE],
  WATER: [...TOWER_SCALES.WATER],
  NATURE: [...TOWER_SCALES.NATURE],
  EARTH: [...TOWER_SCALES.EARTH],
}

if (wants('campaign')) {
  campaign = chapters.map((chapter) => {
    const target = campaignProfile(chapter, 1).target
    const raw = normals.map((index) =>
      report(
        `campagne ${chapter}-${index}`,
        fitScale({
          target,
          winRateAt: (s) => campaignWinRateOnGrid(chapter, index, s),
        }),
        target,
      ),
    )
    const smoothed = smooth(raw, target, (i, s) =>
      campaignWinRateOnGrid(chapter, i + 1, s),
    )
    const bossTarget = campaignProfile(chapter, STAGES_PER_CHAPTER).target
    const boss = report(
      `boss ${chapter}-${STAGES_PER_CHAPTER}`,
      fitScale({
        target: bossTarget,
        winRateAt: (s) => campaignWinRateOnGrid(chapter, STAGES_PER_CHAPTER, s),
      }),
      bossTarget,
    )
    return [...smoothed, boss]
  })
}

if (wants('wanderer')) {
  wanderer = chapters.map((chapter) =>
    normals.map((index) =>
      report(
        `errant ${chapter}-${index}`,
        fitScale({
          target: WANDERER_TARGET,
          winRateAt: (s) => wandererWinRateOnGrid(chapter, index, s),
        }),
        WANDERER_TARGET,
      ),
    ),
  )
}

if (wants('tower')) {
  // Une échelle par tour : à étage égal, la composition des monstres change
  // trop d'un élément à l'autre pour qu'une valeur commune tienne la cible.
  for (const element of TOWER_ELEMENTS) {
    tower[element] = Array.from(
      { length: TOWER_FLOOR_COUNT },
      (_, i) => i + 1,
    ).map((floor) => {
      const target = towerFloorProfile(floor).target
      return report(
        `tour ${element} ${floor}`,
        fitScale({
          target,
          winRateAt: (s) => towerWinRateOnGrid(element, floor, s),
        }),
        target,
      )
    })
  }
}

const rows = (table: number[][]) =>
  table.map((row) => `  [${row.join(', ')}],`).join('\n')
writeFileSync(
  join(
    dirname(fileURLToPath(import.meta.url)),
    '../src/main/domain/content/monsters/encounter-scales.ts',
  ),
  `// Généré par scripts/grid-fit-content.ts : ne pas éditer à la main.
// Échelle de stats des monstres de chaque combat, cherchée par simulation
// contre le joueur de référence.

import type { TowerElement } from '../../tower/tower-slots'

/** Campagne : une ligne par chapitre, dix niveaux (le dernier est le boss). */
export const CAMPAIGN_SCALES: readonly (readonly number[])[] = [
${rows(campaign)}
]

/** Monstre errant : une ligne par chapitre, neuf niveaux. */
export const WANDERER_SCALES: readonly (readonly number[])[] = [
${rows(wanderer)}
]

/** Tours : une ligne par tour, vingt étages. */
export const TOWER_SCALES: Record<TowerElement, readonly number[]> = {
${TOWER_ELEMENTS.map((element) => `  ${element}: [${tower[element].join(', ')}],`).join('\n')}
}

/** Raid : échelle d'attaque du boss, et PV de la barre par membre. */
export const RAID_SCALE = ${RAID_SCALE}
export const RAID_HP_PER_MEMBER = ${RAID_HP_PER_MEMBER}
`,
)
console.log(
  missed.length > 0
    ? `\n${missed.length} cible(s) non atteinte(s) : ${missed.join(', ')}`
    : '\nToutes les cibles sont atteintes.',
)
