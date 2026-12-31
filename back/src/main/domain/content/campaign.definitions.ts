/**
 * Définitions de la campagne — familles et boss par chapitre, tables de
 * butin et libellés d'étage.
 *
 * Vit sous `src/main/` et non dans `prisma/seed/` parce que du code de
 * PRODUCTION la consomme : le backfill de traductions au démarrage
 * (`domain/i18n/content-translations.bootstrap.ts`) doit lire ces libellés, et
 * `npm run build` ne transpile que `src/main/`. `prisma/seed/campaign.ts` n'y
 * garde que l'écriture en base — même partage que
 * `quests/quest-definitions.ts` / `prisma/seed/quests.ts`.
 */

import type { Element } from '../combat/element'
import type { FamilySlug } from './bestiary.definitions'

export const CHAPTER_COUNT = 25
export const STAGES_PER_CHAPTER = 10

// La campagne d'ORIGINE : les 15 chapitres calibrés sur la courbe de
// référence. Les chapitres suivants sont du contenu de fin de jeu qui
// prolonge la courbe sans la réétirer — toute la calibration et le butin des
// 150 premiers étages restent exprimés sur ces 15 chapitres.
export const LEGACY_CHAPTERS = 15
const LEGACY_STAGES = LEGACY_CHAPTERS * STAGES_PER_CHAPTER

// Le chapitre qui ouvre le prestige. Les suivants (21 à 25) sont un défi en
// plus, pour des équipes d'épiques et de légendaires : personne n'a à les
// finir pour repartir de zéro.
export const PRESTIGE_CHAPTER = 20

// --- Courbe de RÉFÉRENCE ----------------------------------------------------
//
// Le joueur de référence et le butin sont exprimés sur une campagne de
// RÉFÉRENCE de 9 chapitres (90 étages). Les 15 chapitres d'origine en sont un
// étirement : `curvePosition` place chaque étage sur cette échelle (1-1 en 1,
// 15-10 en 90, linéairement entre les deux).
export const REFERENCE_CHAPTERS = 9
const REFERENCE_STAGES = REFERENCE_CHAPTERS * STAGES_PER_CHAPTER

/**
 * Position d'un étage global sur la courbe de référence : 1..90 pour les 150
 * étages d'origine, au-delà de 90 à la même pente pour la fin de jeu.
 */
export function curvePosition(globalStageNumber: number): number {
  return (
    1 + ((globalStageNumber - 1) * (REFERENCE_STAGES - 1)) / (LEGACY_STAGES - 1)
  )
}

// Courbe CONTINUE et CONCAVE sur la position de référence p (1..90) :
// mult(p) = (1 + 0.08·(p-1))^2.5. Elle ne règle que le BUTIN.
const CURVE_A = 0.08
const CURVE_B = 2.5

// Le butin scale comme mult^exp avec exp < 1 : la difficulté croît plus vite
// que le butin, donc progresser reste optimal et farmer un vieux stage reste
// digne. 0.585 = ln(1.5)/ln(2), le même ratio farm/difficulté que l'ancien
// couple ×1.5 butin / ×2 difficulté par chapitre. First-clear un peu plus
// généreux (0.75) : récompense one-shot, elle finance la montée en niveau.
const FARM_EXP = 0.585
const FIRST_CLEAR_EXP = 0.75
const FARM_GOLD_BASE = 50
const FARM_DUST_BASE = 4
const FARM_XP_BASE = 6
const FIRST_CLEAR_GOLD_BASE = 120
const FIRST_CLEAR_DUST_BASE = 30
// ÷3 (2026-09-15). Le premier passage était le carburant du levelling : à lui
// seul, campagne + tours offraient ~72 800 XP de one-shot, soit 3,5 fois le
// coût du niveau 30 sous l'ancienne courbe — nettoyer le contenu une fois
// suffisait à atteindre le niveau 56. Ramené à ~38 % du niveau 30 sous la
// courbe actuelle, le farm quotidien redevient la colonne vertébrale.
const FIRST_CLEAR_XP_BASE = 7

// Le farm du boss N-10 vaut celui de l'étage (N+1)-2 : un peu plus que les
// étages qu'il clôt, moins que le reste du chapitre suivant, plus dur. Une
// prime au-delà ferait du boss le meilleur farm de tout le chapitre N+1 et
// viderait la progression de son intérêt.
const BOSS_FARM_STAGE_LEAD = 2

function globalStage(chapter: number, stageIndex: number): number {
  return (chapter - 1) * STAGES_PER_CHAPTER + stageIndex
}

export function difficultyMult(chapter: number, stageIndex: number): number {
  return lootMult(globalStage(chapter, stageIndex))
}

// Le butin plafonne à l'étage dont farme le boss final d'origine (15-10) :
// la fin de jeu paie en raretés (équipement, cartes légendaires), pas en or,
// poussière ou XP — sinon son farm dépasserait le prix des packs d'énergie
// (energy-pack-pricing.test.ts).
const LOOT_CAP_STAGE = LEGACY_STAGES + BOSS_FARM_STAGE_LEAD

function lootMult(globalStageNumber: number): number {
  return curveMult(Math.min(globalStageNumber, LOOT_CAP_STAGE))
}

// Exception au plafond : la poussière de FARM continue de suivre la courbe
// au-delà de 15-10 (87 → 126 au boss 20-10), pour que les chapitres 16-20
// paient aussi en poussière. Or et XP restent plafonnés. Le prix des packs
// d'énergie suit (energy-pack-pricing.test.ts).
function curveMult(globalStageNumber: number): number {
  const position = curvePosition(globalStageNumber)
  return (1 + CURVE_A * (position - 1)) ** CURVE_B
}

// Le bestiaire (familles, sprites, élément par famille) vit dans
// `bestiary.definitions.ts` : une seule table, pour qu'un monstre ait le même
// élément dans tous les modes.
//
// Le chapitre 5 (CHAPTER_FAMILIES) n'a que 2 familles (krakens, wyverns) :
// ses étages ne présentent que 2 éléments, les autres chapitres 3.

// Élément du boss de chaque chapitre (index 0 = chapitre 1). Chaque fois un
// élément absent des mobs du chapitre : le boss demande un ajustement d'équipe
// plutôt que la compo des 9 étages précédents.
export const BOSS_ELEMENT_BY_CHAPTER: readonly Element[] = [
  'DARK',
  'FIRE',
  'LIGHT',
  'DARK',
  'EARTH',
  'LIGHT', // ch.6 mobs : FIRE · EARTH · DARK
  'DARK', // ch.7 mobs : WATER · FIRE · LIGHT
  'NATURE', // ch.8 mobs : WATER · FIRE · DARK
  'EARTH', // ch.9 mobs : WATER · NATURE · DARK
  'WATER', // ch.10 mobs : EARTH · FIRE · DARK
  'DARK', // ch.11 mobs : LIGHT · FIRE · NATURE
  'LIGHT', // ch.12 mobs : WATER · FIRE · EARTH
  'NATURE', // ch.13 mobs : LIGHT · WATER · DARK
  'EARTH', // ch.14 mobs : FIRE · DARK · NATURE
  'FIRE', // ch.15 mobs : EARTH · DARK · WATER
  'DARK', // ch.16 mobs : FIRE · WATER · LIGHT
  'LIGHT', // ch.17 mobs : NATURE · EARTH · DARK
  'EARTH', // ch.18 mobs : WATER · FIRE · NATURE
  'WATER', // ch.19 mobs : NATURE · DARK · EARTH
  'NATURE', // ch.20 mobs : FIRE · WATER · DARK
  'WATER', // ch.21 mobs : FIRE · EARTH · NATURE
  'EARTH', // ch.22 mobs : WATER · DARK · LIGHT
  'DARK', // ch.23 mobs : NATURE · FIRE · WATER
  'LIGHT', // ch.24 mobs : EARTH · DARK · FIRE
  'FIRE', // ch.25 mobs : NATURE · LIGHT · WATER
]

// Familles peuplant chaque chapitre (difficulté croissante), étages 1-9.
export const CHAPTER_FAMILIES: FamilySlug[][] = [
  ['slimes', 'mushrooms', 'kobolds'],
  ['wisps', 'gnolls', 'wolves'],
  ['mimics', 'specters', 'elementals'],
  ['minotaurs', 'basilisks', 'hydras'],
  ['krakens', 'wyverns'],
  ['wyverns', 'basilisks', 'specters'], // FIRE · EARTH · DARK
  ['krakens', 'minotaurs', 'wisps'], // WATER · FIRE · LIGHT
  ['hydras', 'elementals', 'gnolls'], // WATER · FIRE · DARK
  ['hydras', 'mimics', 'specters'], // WATER · NATURE · DARK
  ['basilisks', 'wyverns', 'gnolls'], // EARTH · FIRE · DARK
  ['wisps', 'minotaurs', 'wolves'], // LIGHT · FIRE · NATURE
  ['krakens', 'elementals', 'basilisks'], // WATER · FIRE · EARTH
  ['wisps', 'hydras', 'gnolls'], // LIGHT · WATER · DARK
  ['minotaurs', 'specters', 'wolves'], // FIRE · DARK · NATURE
  ['basilisks', 'specters', 'krakens'], // EARTH · DARK · WATER
  ['kobolds', 'hydras', 'wisps'], // FIRE · WATER · LIGHT
  ['mushrooms', 'basilisks', 'gnolls'], // NATURE · EARTH · DARK
  ['slimes', 'wyverns', 'mimics'], // WATER · FIRE · NATURE
  ['wolves', 'specters', 'basilisks'], // NATURE · DARK · EARTH
  ['elementals', 'krakens', 'specters'], // FIRE · WATER · DARK
  ['minotaurs', 'basilisks', 'mimics'], // FIRE · EARTH · NATURE
  ['krakens', 'gnolls', 'wisps'], // WATER · DARK · LIGHT
  ['mushrooms', 'wyverns', 'hydras'], // NATURE · FIRE · WATER
  ['basilisks', 'specters', 'elementals'], // EARTH · DARK · FIRE
  ['wolves', 'wisps', 'krakens'], // NATURE · LIGHT · WATER
]

// Boss (étage 10 de chaque chapitre) : cards/monsters/bosses/BOSS-NNN.
// BOSS-010..013 sont les boss de RAID (raid.definitions.ts) : la campagne ne
// les prend jamais. Les chapitres 9 à 14 prennent les six images libres
// (014..019), le 15 prend la 009. Il n'en reste plus : les chapitres de fin
// de jeu (16 à 25) reprennent les boss des chapitres 1 à 10, les plus loin
// dans la mémoire du joueur.
export const BOSS_SPRITE_BY_CHAPTER: readonly number[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 14, 15, 16, 17, 18, 19, 9, 1, 2, 3, 4, 5, 6, 7, 8, 14,
  15,
]

// Ordre croissant des raretés — sert à interpoler les poids de farm et à
// nommer les planchers de premier passage.
const RARITY_LADDER = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
] as const

/**
 * Avancement dans la campagne, 0 à l'étage 1-1 et 1 au boss final.
 *
 * Tout ce qui touche à la rareté du butin s'appuie dessus plutôt que sur
 * `stageIndex` seul. L'ancienne version ne regardait que l'index dans le
 * chapitre : les paliers se réinitialisaient à chaque chapitre, si bien que
 * l'étage 9-3 lâchait exactement le même butin que le 1-3 — 80 % de communes
 * en fin de partie — et que le plancher COMMUNE des premiers passages ne
 * tombait que sur 9 étages sur 90 (l'index 3, seul point où « index <= 3 »
 * pour le plancher et « index >= 3 » pour la présence du drop se recoupent).
 */
function campaignProgress(chapter: number, stageIndex: number): number {
  return Math.min(
    1,
    (globalStage(chapter, stageIndex) - 1) / (LEGACY_STAGES - 1),
  )
}

/**
 * Poids de rareté du farm, interpolés linéairement entre le premier et le
 * dernier étage. Les deux bornes somment 100, donc l'interpolation aussi :
 * les poids se lisent directement comme des pourcentages.
 *
 * Les communes dominent au départ puis s'éteignent complètement ; les hautes
 * raretés n'apparaissent qu'en montant. Le boss farme comme deux étages plus
 * loin (voir BOSS_FARM_STAGE_LEAD).
 */
const FARM_WEIGHTS_START: Record<string, number> = { COMMON: 90, UNCOMMON: 10 }
const FARM_WEIGHTS_END: Record<string, number> = {
  UNCOMMON: 35,
  RARE: 45,
  EPIC: 19.5,
  LEGENDARY: 0.5,
}

function farmWeightsAt(progress: number): Record<string, number> {
  const weights: Record<string, number> = {}
  for (const rarity of RARITY_LADDER) {
    const from = FARM_WEIGHTS_START[rarity] ?? 0
    const to = FARM_WEIGHTS_END[rarity] ?? 0
    const w = Math.round((from + (to - from) * progress) * 10) / 10
    // Une rareté à poids nul est omise plutôt que stockée à 0 : le tirage
    // (pickWeightedRarity) itère sur les entrées, autant qu'il ne voie que
    // ce qui peut réellement tomber.
    if (w > 0) {
      weights[rarity] = w
    }
  }
  return weights
}

/**
 * Plancher de rareté du premier passage, par quart de campagne. Un plancher
 * seulement : `pickFirstClearRarity` tire ensuite parmi les raretés au-dessus,
 * avec une décroissance forte (equipment-drop.domain.ts).
 */
function firstClearFloorAt(progress: number): string {
  if (progress < 0.25) {
    return 'COMMON'
  }
  if (progress < 0.55) {
    return 'UNCOMMON'
  }
  if (progress < 0.85) {
    return 'RARE'
  }
  return 'EPIC'
}

// --- Butin : total de la campagne CONSTANT malgré l'étirement ---------------
//
// Le total de la campagne est celui de la campagne de référence : l'étirer ne
// doit pas multiplier ce qu'elle rapporte. Le FARM d'un étage est un
// rendement par combat, il suit simplement la position (`difficultyMult`).
// Les gains one-shot sont répartis :
// - premier passage normal : ×81/135, pour que les 135 étages normaux
//   paient ce que paient les 81 de référence ;
// - équipement garanti au premier passage : seulement à l'étage où la
//   position franchit un entier, soit une pièce par étage de référence ;
// - boss : le facteur ×1,5 par chapitre suit le chapitre de RÉFÉRENCE
//   (fractionnaire), et BOSS_LOOT_SHARE ramène la somme des 15 boss à celle
//   des 9 de référence. Carte garantie seulement aux boss où le chapitre de
//   référence franchit un entier : 9 cartes (3 rares, 5 épiques,
//   1 légendaire).
const NORMAL_STAGES = LEGACY_STAGES - LEGACY_CHAPTERS
const FIRST_CLEAR_SHARE =
  (REFERENCE_STAGES - REFERENCE_CHAPTERS) / NORMAL_STAGES

/**
 * Chapitre de référence FRACTIONNAIRE d'un boss : 1 au chapitre 1, 9 au 15,
 * et 9 au-delà — les boss de fin de jeu paient comme le boss final d'origine.
 */
function bossReferenceChapter(chapter: number): number {
  return Math.min(
    REFERENCE_CHAPTERS,
    1 + ((chapter - 1) * (REFERENCE_CHAPTERS - 1)) / (LEGACY_CHAPTERS - 1),
  )
}

const BOSS_LOOT_SHARE = (() => {
  let reference = 0
  for (let k = 1; k <= REFERENCE_CHAPTERS; k++) {
    reference += 1.5 ** (k - 1)
  }
  let stretched = 0
  for (let c = 1; c <= LEGACY_CHAPTERS; c++) {
    stretched += 1.5 ** (bossReferenceChapter(c) - 1)
  }
  return reference / stretched
})()

export function lootTableNormal(chapter: number, stageIndex: number) {
  const d = difficultyMult(chapter, stageIndex)
  const firstClearScale = d ** FIRST_CLEAR_EXP
  const minRarity = firstClearFloorAt(campaignProgress(chapter, stageIndex))

  const firstClear: {
    gold: number
    dust: number
    xp: number
    guaranteedEquipment?: { minRarity: string }
  } = {
    gold: Math.round(
      FIRST_CLEAR_GOLD_BASE * firstClearScale * FIRST_CLEAR_SHARE,
    ),
    dust: Math.round(
      FIRST_CLEAR_DUST_BASE * firstClearScale * FIRST_CLEAR_SHARE,
    ),
    xp: Math.round(FIRST_CLEAR_XP_BASE * firstClearScale * FIRST_CLEAR_SHARE),
  }
  // Équipement garanti à partir de la position 3 de la courbe (le temps que
  // le joueur voie quelques combats avant de recevoir du stuff), et
  // seulement là où la position franchit un entier — voir FIRST_CLEAR_SHARE.
  const g = globalStage(chapter, stageIndex)
  const position = curvePosition(g)
  if (
    position >= 3 &&
    Math.floor(position) > Math.floor(curvePosition(g - 1))
  ) {
    firstClear.guaranteedEquipment = { minRarity }
  }

  return {
    firstClear,
    farm: farmAt(globalStage(chapter, stageIndex)),
  }
}

/**
 * Butin de farm d'un étage global. Tout suit la position dans la campagne,
 * chances de drop comprises : indexées sur l'étage du chapitre, elles
 * retombaient à chaque début de chapitre et le N-9 lâchait plus
 * d'équipement que les premiers étages du N+1.
 */
function farmAt(globalStageNumber: number) {
  const farmScale = lootMult(globalStageNumber) ** FARM_EXP
  // Le boss final farme au-delà du dernier étage : l'avancement plafonne.
  const progress = Math.min(1, (globalStageNumber - 1) / (LEGACY_STAGES - 1))
  return {
    gold: Math.round(FARM_GOLD_BASE * farmScale),
    dust: Math.round(FARM_DUST_BASE * curveMult(globalStageNumber) ** FARM_EXP),
    xp: Math.round(FARM_XP_BASE * farmScale),
    equipmentDropChance: Math.round((0.15 + 0.05 * progress) * 1e4) / 1e4,
    equipmentWeights: farmWeightsAt(progress),
    cardChance: Math.round((0.005 + 0.005 * progress) * 1e5) / 1e5,
  }
}

// Plancher garanti des boss : RARE pour les chapitres de référence 1-3, EPIC
// pour les 4-8, LEGENDARY pour le boss final (référence 9). La légendaire
// terminale est une récompense one-shot en fin de campagne, à mettre en
// regard du taux de tirage de 0,20 %.
//
// Carte ET équipement suivent la MÊME échelle : l'équipement était figé à
// RARE pour les neuf boss, si bien que le boss final garantissait la même
// pièce que le boss du chapitre 1.
function bossFloor(chapter: number): string {
  const reference = Math.floor(bossReferenceChapter(chapter))
  return reference <= 3 ? 'RARE' : reference <= 8 ? 'EPIC' : 'LEGENDARY'
}

/** Ce boss garantit-il une carte ? Voir BOSS_LOOT_SHARE. */
function bossGivesCard(chapter: number): boolean {
  return (
    chapter === 1 ||
    chapter > LEGACY_CHAPTERS ||
    Math.floor(bossReferenceChapter(chapter)) >
      Math.floor(bossReferenceChapter(chapter - 1))
  )
}

export function bossLoot(chapter: number) {
  const m = 1.5 ** (bossReferenceChapter(chapter) - 1) * BOSS_LOOT_SHARE
  return {
    firstClear: {
      // ÷3 (spec 2026-07-20) : l'or des boss finançait ~900 jetons en boutique
      gold: Math.round(1650 * m),
      dust: Math.round(1000 * m),
      // ÷3 avec FIRST_CLEAR_XP_BASE (2026-09-15) : le facteur géométrique
      // 1.5^(chapitre-1) n'est pas borné, le boss 9 valait 5 126 XP à lui
      // seul — autant que les 30 premiers niveaux réunis.
      xp: Math.round(65 * m),
      guaranteedEquipment: { minRarity: bossFloor(chapter) },
      ...(bossGivesCard(chapter)
        ? { guaranteedCard: { minRarity: bossFloor(chapter) } }
        : {}),
    },
    farm: farmAt(
      globalStage(chapter, STAGES_PER_CHAPTER) + BOSS_FARM_STAGE_LEAD,
    ),
  }
}

/**
 * Libellé d'un étage de campagne — le gabarit, jamais l'occurrence.
 *
 * Il ne dépend PAS de la langue : « 3-10 » s'écrit de la même façon en
 * français et en anglais. Le seed écrit donc la même valeur dans `labelFr` et
 * `labelEn` — ce n'est pas une traduction oubliée, et
 * `content-translations.test.ts` l'inscrit à ce titre dans ses exceptions.
 *
 * Le boss n'y est pas nommé : l'écran le marque déjà (`isBoss`).
 */
export function campaignStageLabel(chapter: number, index: number): string {
  return `${chapter}-${index}`
}
