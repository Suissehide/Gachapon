/**
 * Règle la difficulté du contenu de grille : cherche, pour chaque combat,
 * l'échelle de stats des monstres qui donne au joueur de référence son taux
 * de victoire cible, et réécrit
 * src/main/domain/content/monsters/encounter-scales.ts.
 * Cœur : src/test/helpers/grid-calibration.ts.
 *
 * npx tsx scripts/grid-fit-content.ts [campaign|wanderer|tower|raid|all]
 *   Règle le mode demandé et réécrit la table. Sort en erreur si une cible
 *   n'est pas atteinte.
 * npx tsx scripts/grid-fit-content.ts validate
 *   Ne règle rien : mesure la table sur des combats que le réglage n'a pas
 *   vus, et dit de combien elle s'écarte des cibles.
 * npx tsx scripts/grid-fit-content.ts freeze
 *   Ne règle rien : réécrit la fixture du gel avec le contenu tel qu'il est.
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
  RAID_SCALES,
  TOWER_SCALES,
  WANDERER_SCALES,
} from '../src/main/domain/content/monsters/encounter-scales'
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
  type TowerElement,
} from '../src/main/domain/tower/tower-slots'
import {
  campaignOutcomeOnGrid,
  fitScale,
  type Outcome,
  raidAttackOnGrid,
  towerOutcomeOnGrid,
  wandererOutcomeOnGrid,
} from '../src/test/helpers/grid-calibration'
import { frozenGridContent } from '../src/test/helpers/grid-content-snapshot'

const here = dirname(fileURLToPath(import.meta.url))
const mode = process.argv[2] ?? 'all'
const wants = (what: string) => mode === 'all' || mode === what

/** Durée visée d'une attaque de raid du joueur de référence. */
const RAID_ATTACK_MS = 60_000
/**
 * Attaques de référence qu'il faut à un membre pour vider sa part de la
 * barre : 5,5 jours à 3 attaques par jour, la règle qui a fixé
 * `raid.baseHpPerMember`.
 */
const RAID_ATTACKS_PER_MEMBER = 16.5
/**
 * Le lissage ne doit presque rien coûter à la cible : bien en dessous de la
 * tolérance de la garde.
 */
const SMOOTH_TOLERANCE = 0.03
/** Au-delà, la cible tient par la limite de temps, pas par des défaites. */
const TIMEOUT_ALERT = 0.1

/**
 * Les échelles s'écrivent à quatre chiffres significatifs : le taux de
 * victoire bouge de plusieurs points pour un pour cent d'échelle.
 */
const round = (scale: number) => Number(scale.toPrecision(4))
const pct = (rate: number) => `${(rate * 100).toFixed(0)} %`
const chapters = Array.from({ length: CHAPTER_COUNT }, (_, i) => i + 1)
const normals = Array.from({ length: STAGES_PER_CHAPTER - 1 }, (_, i) => i + 1)
const floors = Array.from({ length: TOWER_FLOOR_COUNT }, (_, i) => i + 1)
const missed: string[] = []
const stalled: string[] = []

/** Tous les combats réglés par victoire, avec leur cible et leur mesure. */
type Fight = {
  label: string
  target: number
  outcomeAt: (scale?: number, fresh?: boolean) => Outcome
}
const campaignFight = (chapter: number, index: number): Fight => ({
  label: `${index === STAGES_PER_CHAPTER ? 'boss' : 'campagne'} ${chapter}-${index}`,
  target: campaignProfile(chapter, index).target,
  outcomeAt: (scale, fresh) =>
    campaignOutcomeOnGrid(chapter, index, scale, { ...(fresh && { fresh }) }),
})
const wandererFight = (chapter: number, index: number): Fight => ({
  label: `errant ${chapter}-${index}`,
  target: WANDERER_TARGET,
  outcomeAt: (scale, fresh) =>
    wandererOutcomeOnGrid(chapter, index, scale, { ...(fresh && { fresh }) }),
})
const towerFight = (element: TowerElement, floor: number): Fight => ({
  label: `tour ${element} ${floor}`,
  target: towerFloorProfile(floor).target,
  outcomeAt: (scale, fresh) =>
    towerOutcomeOnGrid(element, floor, scale, { ...(fresh && { fresh }) }),
})

function log(fight: Fight, scale: number, outcome: Outcome, note = ''): void {
  const off = Math.abs(outcome.win - fight.target) > 0.05 + 1e-9
  const slow = outcome.timeout > TIMEOUT_ALERT
  console.log(
    `${fight.label.padEnd(16)} échelle ${String(scale).padStart(7)}  ${pct(outcome.win).padStart(5)} (cible ${pct(fight.target)})${slow ? `  fins au temps ${pct(outcome.timeout)}` : ''}${off ? '  ← CIBLE NON ATTEINTE' : ''}${note}`,
  )
  if (off) {
    missed.push(fight.label)
  }
  if (slow) {
    stalled.push(`${fight.label} (${pct(outcome.timeout)})`)
  }
}

/** Cherche l'échelle d'un combat sur les valeurs arrondies qui seront écrites. */
const fit = (fight: Fight): number =>
  fitScale({
    target: fight.target,
    round,
    winRateAt: (scale) => fight.outcomeAt(scale).win,
  }).scale

/**
 * Règle une série de combats, puis la lisse par moyenne glissante
 * (géométrique) de fenêtre 3. Une valeur lissée n'est gardée que si la cible
 * reste tenue de près : la cible prime sur la régularité.
 */
function fitSeries(fights: Fight[], smoothed: boolean): number[] {
  const raw = fights.map(fit)
  return fights.map((fight, i) => {
    let scale = raw[i] as number
    let note = ''
    if (smoothed) {
      const window = raw.slice(Math.max(0, i - 1), i + 2)
      const mean = round(
        Math.exp(
          window.reduce((sum, s) => sum + Math.log(s), 0) / window.length,
        ),
      )
      if (
        Math.abs(fight.outcomeAt(mean).win - fight.target) <= SMOOTH_TOLERANCE
      ) {
        note = mean === scale ? '' : `  (lissée depuis ${scale})`
        scale = mean
      }
    }
    log(fight, scale, fight.outcomeAt(scale), note)
    return scale
  })
}

if (mode === 'freeze') {
  writeFileSync(
    join(here, '../src/test/unit/fixtures/grid-content.json'),
    `${JSON.stringify(frozenGridContent(), null, 1)}\n`,
  )
  console.log('Fixture du gel réécrite.')
  process.exit(0)
}

if (mode === 'validate') {
  // La table telle qu'elle est écrite, sur des graines neuves.
  const groups: [string, Fight[]][] = [
    [
      'niveaux normaux',
      chapters.flatMap((c) => normals.map((i) => campaignFight(c, i))),
    ],
    ['boss', chapters.map((c) => campaignFight(c, STAGES_PER_CHAPTER))],
    [
      'monstres errants',
      chapters.flatMap((c) => normals.map((i) => wandererFight(c, i))),
    ],
    [
      'étages de tour',
      TOWER_ELEMENTS.flatMap((e) => floors.map((f) => towerFight(e, f))),
    ],
  ]
  for (const [name, fights] of groups) {
    const errors = fights.map(
      (fight) => fight.outcomeAt(undefined, true).win - fight.target,
    )
    const mean = errors.reduce((sum, e) => sum + e, 0) / errors.length
    const abs = errors.reduce((sum, e) => sum + Math.abs(e), 0) / errors.length
    const far = errors.filter((e) => Math.abs(e) > 0.08).length
    console.log(
      `${name.padEnd(18)} ${fights.length} combats : biais ${(mean * 100).toFixed(1)} pts, écart moyen ${(abs * 100).toFixed(1)} pts, pire ${(Math.max(...errors.map(Math.abs)) * 100).toFixed(0)} pts, ${far} à plus de 8 pts`,
    )
  }
  process.exit(0)
}

let campaign = CAMPAIGN_SCALES.map((row) => [...row])
let wanderer = WANDERER_SCALES.map((row) => [...row])
const tower: Record<TowerElement, number[]> = {
  FIRE: [...TOWER_SCALES.FIRE],
  WATER: [...TOWER_SCALES.WATER],
  NATURE: [...TOWER_SCALES.NATURE],
  EARTH: [...TOWER_SCALES.EARTH],
}
const raid: Record<TowerElement, number> = { ...RAID_SCALES }
let raidHpPerMember = RAID_HP_PER_MEMBER

if (wants('campaign')) {
  campaign = chapters.map((chapter) => [
    ...fitSeries(
      normals.map((index) => campaignFight(chapter, index)),
      true,
    ),
    ...fitSeries([campaignFight(chapter, STAGES_PER_CHAPTER)], false),
  ])
}

if (wants('wanderer')) {
  wanderer = chapters.map((chapter) =>
    fitSeries(
      normals.map((index) => wandererFight(chapter, index)),
      false,
    ),
  )
}

if (wants('tower')) {
  // Une échelle par tour : à étage égal, la composition des monstres change
  // trop d'un élément à l'autre pour qu'une valeur commune tienne la cible.
  for (const element of TOWER_ELEMENTS) {
    tower[element] = fitSeries(
      floors.map((floor) => towerFight(element, floor)),
      false,
    )
  }
}

if (wants('raid')) {
  // Le boss de raid est réglé sur la durée d'une attaque, pas sur une
  // victoire : l'équipe de référence doit tomber vers une minute.
  let damage = 0
  for (const element of TOWER_ELEMENTS) {
    let lo = 0.05
    let hi = 5000
    for (let step = 0; step < 14; step++) {
      const mid = round(Math.sqrt(lo * hi))
      if (raidAttackOnGrid(element, mid).durationMs > RAID_ATTACK_MS) {
        lo = mid
      } else {
        hi = mid
      }
    }
    raid[element] = round(Math.sqrt(lo * hi))
    const attack = raidAttackOnGrid(element, raid[element])
    damage += attack.damage / TOWER_ELEMENTS.length
    const late = Math.abs(attack.durationMs - RAID_ATTACK_MS) > 5000
    console.log(
      `raid ${element.padEnd(11)} échelle ${String(raid[element]).padStart(7)}  attaque de ${(attack.durationMs / 1000).toFixed(1)} s, ${Math.round(attack.damage)} dégâts${late ? '  ← DURÉE NON ATTEINTE' : ''}`,
    )
    if (late) {
      missed.push(`raid ${element}`)
    }
  }
  raidHpPerMember = Math.round(damage * RAID_ATTACKS_PER_MEMBER)
  console.log(`raid : barre de ${raidHpPerMember} PV par membre`)
}

const rows = (table: number[][]) =>
  table.map((row) => `  [${row.join(', ')}],`).join('\n')
writeFileSync(
  join(here, '../src/main/domain/content/monsters/encounter-scales.ts'),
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

/** Tours : une ligne par tour, un étage par colonne. */
export const TOWER_SCALES: Record<TowerElement, readonly number[]> = {
${TOWER_ELEMENTS.map((element) => `  ${element}: [${tower[element].join(', ')}],`).join('\n')}
}

/** Raid : échelle du boss par élément, et PV de la barre par membre. */
export const RAID_SCALES: Record<TowerElement, number> = {
${TOWER_ELEMENTS.map((element) => `  ${element}: ${raid[element]},`).join('\n')}
}
export const RAID_HP_PER_MEMBER = ${raidHpPerMember}
`,
)
if (stalled.length > 0) {
  console.log(
    `\n${stalled.length} combat(s) où la limite de temps pèse : ${stalled.join(', ')}`,
  )
}
if (missed.length > 0) {
  console.log(
    `\n${missed.length} cible(s) non atteinte(s) : ${missed.join(', ')}`,
  )
  process.exitCode = 1
} else {
  console.log('\nToutes les cibles sont atteintes.')
}
