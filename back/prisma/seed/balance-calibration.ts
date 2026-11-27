// Harnais d'équilibrage de la CAMPAGNE et des TOURS : le profil de joueur que
// chaque étage vise, et de quoi MESURER s'il tient sa promesse.
//
// Module pur, partagé par `scripts/tower-sim.ts` (l'outil qu'on relance en
// changeant une courbe) et les tests d'équilibrage (`tower-seed.test.ts`,
// `campaign-balance.test.ts`). Tous doivent lire la MÊME définition de
// « joueur de référence », sinon un test valide un joueur que le simulateur
// n'a jamais mesuré.
//
// UN SEUL barème d'équipement (GEAR_LADDER) sert aux deux courbes : l'étage N
// de la tour et le chapitre N de la campagne s'adressent au même joueur. Les
// deux progressions s'alimentent — la campagne donne 3 emplacements
// (arme/armure/anneau), la tour les 4 autres — et les calibrer sur deux
// barèmes différents reviendrait à nier cette boucle.
//
// Pourquoi un harnais plutôt que les profils de `scripts/balance-sim.ts` :
// `GEAR_PROFILES` y modélise l'équipement par trois pourcentages
// (hpPct/atkPct/defPct) et ignore le bloc crit / pénétration, lequel ne
// dépend NI du niveau, NI du palier, NI de la variante. Or c'est justement
// ce bloc qui pèse le plus lourd sur une carte de bas niveau : un set épique
// n12 y ajoute +78 points de taux critique, +161 de dégâts critiques et
// +72 % de pénétration, identiques au niveau 1 et au niveau 70. Ici,
// l'équipement vient du VRAI catalogue et passe par les VRAIES règles de
// sous-stats.

import { type CardRarity, EquipmentSlot } from '../../src/generated/client'
import { soloWandererSpec } from '../../src/main/domain/campaign/wandering-monster-rules'
import {
  type SimulatorUnit,
  simulateBattle,
} from '../../src/main/domain/combat/battle-simulator.domain'
import {
  ELEMENTS,
  type Element,
  elementRelation,
} from '../../src/main/domain/combat/element'
import { computeEquippedCardStats } from '../../src/main/domain/combat/equipped-card-stats'
import { buildEnemySimUnits } from '../../src/main/domain/combat/sim-units'
import {
  bossEnemyTeam,
  CHAPTER_COUNT,
  curvePosition,
  LEGACY_CHAPTERS,
  normalEnemyTeam,
  RARITY_BASE,
  REFERENCE_CHAPTERS,
  STAGES_PER_CHAPTER,
  wandererSoloScale,
} from '../../src/main/domain/content/campaign.definitions'
import { buildEquipmentCatalog } from '../../src/main/domain/content/equipment.definitions'
import {
  TOWER_FLOOR_COUNT,
  towerEnemyStatsAtScale,
  towerFloorScale,
} from '../../src/main/domain/content/tower.definitions'
import {
  EQUIP_MAX_LEVEL,
  EQUIP_SUBSTAT_MILESTONE,
  INITIAL_SUBSTATS_BY_RARITY,
  rollInitialSubstats,
  rollMilestone,
  type Substat,
  type SubstatRanges,
} from '../../src/main/domain/equipment/equipment-progression'
import { setBonusesFromConfig } from '../../src/main/domain/equipment/set-bonuses'

// --- Valeurs de GlobalConfig -----------------------------------------------
// Recopiées des DEFAULTS de `config.service.ts` : un module pur ne lit pas la
// config, et la calibration doit se faire contre les valeurs par défaut, pas
// contre le réglage d'une base particulière.
export const BASE_STATS = {
  critRate: 5,
  critDmg: 150,
  armorPen: 0,
  lifesteal: 0,
}
/** Seuil de défense K (GlobalConfig `combat.defMitigationRef`). */
const DEFENSE_K = 1000
const ELEMENT_ADVANTAGE_MULT = 1.25
const ELEMENT_DISADVANTAGE_MULT = 1 / 1.3

export const SET_DEFS = setBonusesFromConfig({
  'set.fureurCritDmgPct': 55,
  'set.affutCritRatePct': 25,
  'set.perceeArmorPenPct': 25,
  'set.sangsueLifestealPct': 8,
  'set.assautAtkPct': 16,
  'set.colosseHpPct': 10,
  'set.celeriteSpdPct': 10,
})

const SUBSTAT_RANGES: SubstatRanges = {
  hpFlat: { min: 60, max: 180 },
  atkFlat: { min: 13, max: 38 },
  defFlat: { min: 5, max: 15 },
  spdFlat: { min: 3, max: 8 },
  hpPct: { min: 3, max: 8 },
  atkPct: { min: 3, max: 8 },
  defPct: { min: 3, max: 8 },
  critRatePct: { min: 2, max: 5 },
  critDmgPct: { min: 4, max: 10 },
  armorPenPct: { min: 2, max: 6 },
  lifestealPct: { min: 1, max: 2 },
}

/** PRNG déterministe — le harnais ne doit jamais dépendre de Math.random. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// --- Build de référence ----------------------------------------------------

const CATALOG = buildEquipmentCatalog()

/**
 * Le build de référence : Fureur (4 pièces) + Affût (3), le couple critique
 * qui tient pile dans les 7 emplacements (cf. set-bonuses.ts).
 *
 * L'ORDRE compte : `gearCount` en prend un PRÉFIXE, et ce préfixe doit suivre
 * l'ordre d'acquisition réel — les 3 emplacements que droppe la campagne
 * (arme, armure, anneau : `CAMPAIGN_EQUIPMENT_SLOTS`) d'abord, puis les 4 que
 * droppent les tours (gants, bottes, amulette, ceinture). Un joueur qui n'a
 * pas encore grimpé porte donc exactement les trois premières, et l'étage 1
 * est mesuré contre ce joueur-là.
 */
const REFERENCE_BUILD: {
  slot: EquipmentSlot
  setKey: string
  mainStat: string
}[] = [
  { slot: EquipmentSlot.WEAPON, setKey: 'FUREUR', mainStat: 'atkPct' },
  { slot: EquipmentSlot.ARMOR, setKey: 'FUREUR', mainStat: 'hpPct' },
  { slot: EquipmentSlot.RING, setKey: 'FUREUR', mainStat: 'atkPct' },
  { slot: EquipmentSlot.GLOVES, setKey: 'FUREUR', mainStat: 'critDmgPct' },
  { slot: EquipmentSlot.BOOTS, setKey: 'AFFUT', mainStat: 'critRatePct' },
  { slot: EquipmentSlot.AMULET, setKey: 'AFFUT', mainStat: 'hpPct' },
  { slot: EquipmentSlot.BELT, setKey: 'AFFUT', mainStat: 'armorPenPct' },
]

function catalogPiece(
  slot: EquipmentSlot,
  setKey: string,
  rarity: CardRarity,
  mainStat: string,
) {
  const row = CATALOG.find(
    (r) =>
      r.slot === slot &&
      r.setKey === setKey &&
      r.rarity === rarity &&
      r.mainStat === mainStat,
  )
  if (!row) {
    throw new Error(
      `Pièce introuvable au catalogue : ${slot}/${setKey}/${rarity}/${mainStat}`,
    )
  }
  return row
}

/**
 * Sous-stats d'une pièce au niveau donné : tirage initial selon la rareté,
 * puis un palier tous les 3 niveaux — les vraies règles de
 * `equipment-progression.ts`, pas une approximation.
 */
function substatsFor(
  rarity: CardRarity,
  level: number,
  rng: () => number,
): Substat[] {
  let substats = rollInitialSubstats(
    INITIAL_SUBSTATS_BY_RARITY[
      rarity as keyof typeof INITIAL_SUBSTATS_BY_RARITY
    ],
    SUBSTAT_RANGES,
    rng,
  )
  for (
    let l = EQUIP_SUBSTAT_MILESTONE;
    l <= level;
    l += EQUIP_SUBSTAT_MILESTONE
  ) {
    substats = rollMilestone(substats, SUBSTAT_RANGES, rng).substats
  }
  return substats
}

/** Le joueur de référence d'un étage : ses cartes et son équipement. */
export interface ReferenceProfile {
  /** Niveau des trois cartes, palier déduit : 10 niveaux par palier. */
  level: number
  /**
   * Rareté des cartes. Défaut EPIC — le roster d'un joueur qui grimpe une
   * tour. La campagne passe par `cardRarities`.
   */
  cardRarity?: keyof typeof RARITY_BASE
  /**
   * Rareté carte par carte (3 entrées), prioritaire sur `cardRarity`. Sert à
   * la campagne, où le joueur remplace ses cartes UNE à la fois plutôt qu'en
   * bloc au changement de chapitre.
   */
  cardRarities?: readonly (keyof typeof RARITY_BASE)[]
  /**
   * Rareté ET niveau carte par carte (3 entrées), prioritaire sur `level`,
   * `cardRarity` et `cardRarities`. Sert au chemin de fin de jeu, où une
   * légendaire n60 côtoie des épiques n70.
   */
  cards?: readonly ProfileCard[]
  equipRarity: CardRarity
  /**
   * Rareté des TROIS premiers emplacements (arme, armure, anneau), ceux que
   * droppe la campagne. Absent = `equipRarity` comme les autres.
   *
   * Ils méritent leur propre rareté parce que la campagne est, elle aussi,
   * une source d'équipement — et une source généreuse : elle garantit une
   * pièce à chaque premier passage, avec un plancher qui monte
   * (`firstClearFloorAt`), et ses boss garantissent RARE dès le chapitre 1,
   * EPIC dès le 4 et LEGENDARY au 9-10 (`bossFloor`). Les modéliser à la
   * rareté des emplacements de tour sous-estime lourdement le joueur.
   */
  campaignSlotRarity?: CardRarity
  /** 0 = aucune pièce portée (et non « des pièces au niveau 0 »). */
  equipLevel: number
  /** Nombre de pièces portées, préfixe de REFERENCE_BUILD. */
  gearCount: number
  /**
   * Équipement pièce par pièce (préfixe de REFERENCE_BUILD), prioritaire sur
   * `equipRarity` / `campaignSlotRarity` / `equipLevel` / `gearCount`. Sert à
   * la campagne, où le joueur améliore ses pièces une à une.
   */
  pieces?: readonly { rarity: CardRarity; level: number }[]
  /** Taux de victoire visé pour ce profil. */
  target: number
}

export interface ProfileCard {
  rarity: keyof typeof RARITY_BASE
  level: number
}

export interface ProfilePiece {
  rarity: CardRarity
  level: number
}

/** Les trois cartes d'un profil, quelle que soit la façon dont il les décrit. */
export function profileCards(profile: ReferenceProfile): ProfileCard[] {
  return [0, 1, 2].map(
    (idx) =>
      profile.cards?.[idx] ?? {
        rarity: profile.cardRarities?.[idx] ?? profile.cardRarity ?? 'EPIC',
        level: profile.level,
      },
  )
}

/**
 * Les pièces portées, préfixe de REFERENCE_BUILD. Les 3 premières entrées
 * sont les emplacements que droppe la campagne (cf. son commentaire) : elles
 * prennent `campaignSlotRarity` quand il est fourni.
 */
function wornPieces(profile: ReferenceProfile): ProfilePiece[] {
  if (profile.pieces) {
    return [...profile.pieces]
  }
  return Array.from(
    { length: profile.equipLevel === 0 ? 0 : profile.gearCount },
    (_, i) => ({
      rarity:
        i < 3
          ? (profile.campaignSlotRarity ?? profile.equipRarity)
          : profile.equipRarity,
      level: profile.equipLevel,
    }),
  )
}

/** Le budget d'équipement d'un palier de progression. */
export interface GearTier {
  equipRarity: CardRarity
  equipLevel: number
  gearCount: number
}

/**
 * Barème d'équipement par palier de progression (1..10) — la référence
 * COMMUNE au chapitre N de la campagne et à l'étage N de la tour.
 *
 * Il est STRICTEMENT croissant : chaque palier ajoute soit une pièce, soit
 * un niveau, soit une rareté, jamais ne recule. Un barème non monotone
 * produirait une courbe non monotone en compensation, donc un chapitre plus
 * facile que le précédent.
 *
 * Le nombre de pièces suit l'acquisition réelle : on démarre avec les 3
 * emplacements que droppe la campagne (arme, armure, anneau —
 * `CAMPAIGN_EQUIPMENT_SLOTS`) et chaque étage de tour franchi en ouvre un
 * autre, jusqu'aux 7. Les raretés suivent les tables de drop des tours
 * (`RARITY_WEIGHTS` dans `seed/tower.ts`) : du commun en bas, de l'épique
 * seulement au sommet.
 *
 * Le palier 10 n'existe que pour la tour — la campagne s'arrête au 9.
 */
export const GEAR_LADDER: readonly GearTier[] = [
  { equipRarity: 'COMMON', equipLevel: 3, gearCount: 3 },
  { equipRarity: 'COMMON', equipLevel: 6, gearCount: 4 },
  { equipRarity: 'COMMON', equipLevel: 9, gearCount: 5 },
  { equipRarity: 'UNCOMMON', equipLevel: 6, gearCount: 6 },
  { equipRarity: 'UNCOMMON', equipLevel: 9, gearCount: 7 },
  { equipRarity: 'UNCOMMON', equipLevel: 12, gearCount: 7 },
  { equipRarity: 'RARE', equipLevel: 6, gearCount: 7 },
  { equipRarity: 'RARE', equipLevel: 9, gearCount: 7 },
  { equipRarity: 'RARE', equipLevel: 12, gearCount: 7 },
  // Palier 10 — tour uniquement (la campagne s'arrête au 9). Épique : la
  // marche suivante après RARE n12, sans saut au légendaire — les étages 11
  // à 20 montent ensuite vers le légendaire pièce par pièce (endgameSteps).
  { equipRarity: 'EPIC', equipLevel: 12, gearCount: 7 },
]

export function gearTier(tier: number): GearTier {
  const gear = GEAR_LADDER[tier - 1]
  if (!gear) {
    throw new Error(
      `Palier d'équipement hors bornes : ${tier} (attendu 1..${GEAR_LADDER.length})`,
    )
  }
  return gear
}

/**
 * L'équipement d'une carte du joueur de référence. Chaque appel tire ses
 * sous-stats dans `rng` : une équipe l'appelle une fois par carte, dans l'ordre.
 */
export function referencePieces(profile: ReferenceProfile, rng: () => number) {
  const worn = wornPieces(profile)
  return REFERENCE_BUILD.slice(0, worn.length).map((b, i) => {
    const { rarity, level } = worn[i] ?? { rarity: 'COMMON', level: 0 }
    const row = catalogPiece(b.slot, b.setKey, rarity, b.mainStat)
    return {
      bonuses: row.bonuses as Record<string, number>,
      level,
      substats: substatsFor(rarity, level, rng),
      baseBoost: 0,
      setKey: row.setKey as string,
    }
  })
}

/**
 * Archétypes du joueur de référence : la composition « mixte » du banc des
 * passifs. Ses stats restent la ligne moyenne de rareté (RARITY_BASE), seuls
 * les ultimes s'ajoutent — la bande d'équilibre des ultimes garantit que la
 * composition pèse peu sur la mesure.
 */
const REFERENCE_ARCHETYPES = ['MAGE', 'FIGHTER', 'SUPPORT'] as const

export function referenceTeam(
  profile: ReferenceProfile,
  opts: { element: string | null; seed: number },
): SimulatorUnit[] {
  const rng = mulberry32(opts.seed)
  return profileCards(profile).map((card, idx) => {
    const base = RARITY_BASE[card.rarity]
    const palier = Math.min(7, Math.ceil(card.level / 10))
    const pieces = referencePieces(profile, rng)
    const stats = computeEquippedCardStats({
      baseHp: base.hp,
      baseAtk: base.atk,
      baseDef: base.def,
      baseSpd: base.spd,
      level: card.level,
      palier,
      finishes: [],
      pieces,
      setDefs: SET_DEFS,
      baseStats: BASE_STATS,
    })
    return {
      id: `A${idx}`,
      ...stats,
      attackPattern: 'BASIC' as const,
      passiveKey: null,
      archetype: REFERENCE_ARCHETYPES[idx],
      element: opts.element,
      palier,
    }
  })
}

/**
 * Les trois ennemis d'un étage à une échelle et un compte d'AOE donnés.
 * Les stats viennent de `towerEnemyStatsAtScale` (le seed), jamais d'une
 * copie de la formule.
 */
export function towerEnemiesAtScale(
  floor: number,
  scale: number,
  aoeUnits: number,
): SimulatorUnit[] {
  const stats = towerEnemyStatsAtScale(scale, floor)
  const specs = [0, 1, 2].map((slot) => ({
    ...stats,
    level: 1,
    palier: 1,
    attackPattern: slot < aoeUnits ? 'AOE_3' : 'BASIC',
    element: 'FIRE',
    appearance: null,
  }))
  return buildEnemySimUnits(specs as never, {
    baseStats: BASE_STATS,
    resolveImage: () => null,
  })
}

/**
 * Taux de victoire d'un profil sur un étage, à une échelle donnée.
 *
 * La graine de bataille ne dépend PAS de l'échelle : sinon le taux devient
 * une fonction bruitée de l'échelle et toute recherche par dichotomie
 * converge sur le bruit.
 */
export function towerWinRate(opts: {
  floor: number
  scale: number
  aoeUnits: number
  profile: ReferenceProfile
  runs: number
  /** Élément des cartes du joueur. Défaut : le contre de FIRE. */
  element?: string | null
}): number {
  const element = opts.element === undefined ? 'WATER' : opts.element
  let wins = 0
  for (let k = 0; k < opts.runs; k++) {
    const sim = simulateBattle({
      teamA: referenceTeam(opts.profile, { element, seed: 1000 + k }),
      teamB: towerEnemiesAtScale(opts.floor, opts.scale, opts.aoeUnits),
      seed: `tower-calib-${opts.floor}-${k}`,
      elementAdvantageMult: ELEMENT_ADVANTAGE_MULT,
      elementDisadvantageMult: ELEMENT_DISADVANTAGE_MULT,
      defenseK: DEFENSE_K,
    })
    if (sim.won === 'A') {
      wins++
    }
  }
  return wins / opts.runs
}

/**
 * Taux de victoire visé par étage de tour.
 *
 * Décroissant : le bas de la tour est une porte d'entrée, le sommet un
 * contrôle de build qu'on ne passe pas du premier coup. C'est la seule partie
 * PROPRE à la tour — le niveau et l'équipement du joueur de référence, eux,
 * sortent du barème commun (GEAR_LADDER).
 */
/** Le sommet d'origine des tours, d'où part le chemin de fin de jeu. */
const ORIGINAL_TOWER_FLOORS = 10

const TOWER_FLOOR_TARGETS: Record<number, number> = {
  1: 0.8,
  2: 0.7,
  3: 0.65,
  4: 0.6,
  5: 0.55,
  6: 0.55,
  7: 0.55,
  8: 0.5,
  9: 0.45,
  10: 0.4,
  11: 0.4,
  12: 0.4,
  13: 0.4,
  14: 0.4,
  15: 0.4,
  16: 0.4,
  17: 0.4,
  18: 0.4,
  19: 0.4,
  20: 0.4,
}

/**
 * Le joueur que l'étage N de la tour doit accueillir : niveau 10×N jusqu'au
 * plafond de 70, équipement du palier N.
 *
 * Au-delà du 7e étage le joueur est plafonné en niveau : la tour ne demande
 * plus que de l'ÉQUIPEMENT — exactement la phase 2 de la courbe de campagne
 * (`seed/campaign.ts`), où le joueur au plafond ne progresse plus que par son
 * stuff.
 */
export function towerFloorProfile(floor: number): ReferenceProfile {
  const target = TOWER_FLOOR_TARGETS[floor]
  if (target === undefined) {
    throw new Error(
      `Aucune cible pour l'étage de tour ${floor} (attendu 1..${TOWER_FLOOR_COUNT})`,
    )
  }
  // Fin de jeu : le grimpeur de l'étage 10 avance d'au moins une étape du
  // chemin de fin de jeu par étage, à cible constante — chaque étage est un
  // cran plus dur que le précédent pour le même joueur — et l'a parcouru en
  // entier au sommet.
  if (floor > ORIGINAL_TOWER_FLOORS) {
    const depart = towerFloorProfile(ORIGINAL_TOWER_FLOORS)
    const etapes = endgameSteps(depart).length
    const fins = TOWER_FLOOR_COUNT - ORIGINAL_TOWER_FLOORS
    return endgameProfileAt(
      depart,
      Math.round(((floor - ORIGINAL_TOWER_FLOORS) * etapes) / fins),
      target,
    )
  }
  return {
    level: Math.min(10 * floor, 70),
    cardRarity: 'EPIC',
    ...gearTier(floor),
    // Le grimpeur de l'étage N est le joueur du chapitre N : ses trois
    // emplacements de campagne portent ce que les boss de campagne lui ont
    // garanti, pas la rareté que droppe la tour.
    campaignSlotRarity: campaignSlotRarityAt(floor),
    target,
  }
}

/**
 * Taux de victoire du profil de référence d'un étage contre l'étage TEL QU'IL
 * EST SEEDÉ. C'est la mesure que le test d'équilibrage surveille.
 */
export function towerReferenceWinRate(floor: number, runs = 80): number {
  return towerWinRate({
    floor,
    scale: towerFloorScale(floor),
    aoeUnits: 0,
    profile: towerFloorProfile(floor),
    runs,
  })
}

// --- Campagne --------------------------------------------------------------

/**
 * Cibles de la campagne. Ce sont celles que le design visait DÉJÀ (mesures du
 * 2026-08-07 : « calibrer sur counterpick, 92 % global, boss 70 % ») — elles
 * n'avaient simplement jamais été mesurées contre un joueur réellement
 * équipé, `GEAR_PROFILES` de `balance-sim.ts` ignorant le bloc crit /
 * pénétration.
 */
export const CAMPAIGN_TARGETS = { normal: 0.88, boss: 0.7 } as const

/**
 * Rareté des trois cartes du joueur à un étage de campagne.
 *
 * Le joueur remplace UNE carte à la fois, aux étages 3, 6 et 9 des chapitres
 * 1 à 3 : il entre au chapitre 2 en UNCOMMON, au 3 en RARE, au 4 en EPIC, et
 * y reste jusqu'au bout. Deux choix, mesurés le 2026-10-07 :
 * - plus de montée EN BLOC au changement de chapitre — elle imposait aux
 *   ennemis une marche de ×1,9 à ×2,4 à chaque frontière ;
 * - plus de légendaires supposées au chapitre 5 (taux de tirage 0,20 %) :
 *   avec elles, un joueur resté en épiques tombait de 88 % à 0 % de
 *   victoire entre 4-9 et 5-1, et restait à 0 % jusqu'au bout. Au-delà du
 *   chapitre 4, le joueur ne progresse plus que par niveau et équipement.
 */
const CAMPAIGN_CARD_STEPS = ['COMMON', 'UNCOMMON', 'RARE', 'EPIC'] as const

export function campaignCardRarities(
  chapter: number,
  index: number,
): (keyof typeof RARITY_BASE)[] {
  return [0, 1, 2].map((card) => {
    const remplacee = chapter <= 3 && index >= 3 * (card + 1)
    const step = Math.min(
      CAMPAIGN_CARD_STEPS.length - 1,
      chapter - 1 + (remplacee ? 1 : 0),
    )
    return CAMPAIGN_CARD_STEPS[step] ?? 'EPIC'
  })
}

/**
 * Rareté des 3 emplacements que droppe la CAMPAGNE, pour un joueur qui ENTRE
 * dans le chapitre N — donc ce que le boss du chapitre N-1 lui a garanti
 * (`bossFloor` dans `campaign.ts` : RARE jusqu'au chapitre 3, EPIC jusqu'au
 * 8, LEGENDARY au 9). C'est un plancher GARANTI au premier passage, pas une
 * chance de drop : le joueur les a forcément.
 *
 * Le chapitre 1 n'a pas de boss précédent : son joueur n'a que les pièces des
 * premiers passages, dont le plancher est COMMON en début de campagne
 * (`firstClearFloorAt`). Lui attribuer du RARE dès l'étage 1-5 — le boss 1-10
 * ne l'a pas encore lâché — gonflait la compensation requise de ×1,23 à
 * ×1,55 sur ce seul étage.
 *
 * Corollaire : LEGENDARY n'apparaît jamais PENDANT la campagne, il n'est
 * garanti qu'au boss 9-10 qui la termine.
 */
function campaignSlotRarityAt(chapter: number): CardRarity {
  if (chapter <= 1) {
    return 'COMMON'
  }
  return chapter <= 4 ? 'RARE' : 'EPIC'
}

/** L'équipement du palier `chapter`, pièce par pièce. */
function tierPieces(chapter: number): { rarity: CardRarity; level: number }[] {
  const tier = gearTier(chapter)
  return Array.from({ length: tier.gearCount }, (_, i) => ({
    rarity: i < 3 ? campaignSlotRarityAt(chapter) : tier.equipRarity,
    level: tier.equipLevel,
  }))
}

/**
 * Équipement du joueur à l'étage `chapter-index` : il passe du palier
 * `chapter` au palier `chapter + 1` UNE PIÈCE à la fois au fil du chapitre,
 * et porte celui du chapitre suivant au moment d'affronter le boss. Sans ce
 * lissage, le joueur changeait d'équipement en bloc à la frontière et les
 * ennemis devaient y sauter de ×1,5 à ×1,8 (mesuré le 2026-10-07).
 *
 * Le chapitre 9 n'a pas de palier suivant dans la campagne : équipement fixe.
 */
export function campaignPieces(
  chapter: number,
  index: number,
): { rarity: CardRarity; level: number }[] {
  const actuel = tierPieces(chapter)
  if (chapter >= REFERENCE_CHAPTERS) {
    return actuel
  }
  const suivant = tierPieces(chapter + 1)
  const ameliorees = Math.floor(
    ((index - 1) * suivant.length) / (STAGES_PER_CHAPTER - 1),
  )
  const pieces = suivant.flatMap((piece, k) => {
    const porte = k < ameliorees ? piece : actuel[k]
    return porte ? [porte] : []
  })
  // Au chapitre 1, le joueur n'a encore RIEN : la première pièce garantie
  // tombe au premier passage de l'étage 3 (`lootTableNormal`). Le supposer
  // équipé dès 1-1 rend l'étage ingagnable pour un nouveau joueur.
  return chapter === 1 ? pieces.slice(0, Math.max(0, index - 2)) : pieces
}

/**
 * Le joueur que l'étage `chapter-index` doit accueillir : niveau = étage
 * global (plafond 70), cartes de `campaignCardRarities`, et un équipement à DEUX
 * sources — les 3 emplacements de campagne à la rareté que ses boss
 * garantissent, les autres au palier `chapter` de la tour.
 */
export function campaignProfile(
  chapter: number,
  index: number,
): ReferenceProfile {
  const target =
    index === STAGES_PER_CHAPTER
      ? CAMPAIGN_TARGETS.boss
      : CAMPAIGN_TARGETS.normal
  // Fin de jeu : le joueur qui a battu 15-10 avance sur le chemin de fin de
  // jeu au fil des 50 étages, et l'a parcouru en entier au boss 20-10.
  if (chapter > LEGACY_CHAPTERS) {
    const depart = campaignProfile(LEGACY_CHAPTERS, STAGES_PER_CHAPTER)
    const etapes = endgameSteps(depart).length
    const fins = (CHAPTER_COUNT - LEGACY_CHAPTERS) * STAGES_PER_CHAPTER
    const s = (chapter - LEGACY_CHAPTERS - 1) * STAGES_PER_CHAPTER + index
    return endgameProfileAt(depart, Math.round((s * etapes) / fins), target)
  }
  // Le joueur d'un étage est celui de son étage ÉQUIVALENT sur la courbe de
  // référence de 90 étages (`curvePosition`) : cartes, équipement et niveau
  // sont exprimés en chapitres et étages de RÉFÉRENCE.
  const reference = Math.round(
    curvePosition((chapter - 1) * STAGES_PER_CHAPTER + index),
  )
  const refChapter = Math.ceil(reference / STAGES_PER_CHAPTER)
  const refIndex = reference - (refChapter - 1) * STAGES_PER_CHAPTER
  return {
    level: Math.min(reference, 70),
    cardRarities: campaignCardRarities(refChapter, refIndex),
    ...gearTier(refChapter),
    pieces: campaignPieces(refChapter, refIndex),
    campaignSlotRarity: campaignSlotRarityAt(refChapter),
    target,
  }
}

/**
 * Ennemis d'un étage de campagne, éventuellement mis à l'échelle par `mult`.
 * `mult` ne sert QU'AU FIT (chercher la compensation d'équipement) et ne touche
 * que PV et ATQ, comme l'échelle d'étage du seed : à 1, ce sont exactement les
 * ennemis que le seed écrit.
 */
export function campaignEnemies(
  chapter: number,
  index: number,
  mult = 1,
): SimulatorUnit[] {
  const team =
    index === 10
      ? bossEnemyTeam(chapter, index)
      : normalEnemyTeam(chapter, index)
  const scaled = (team as unknown as Record<string, number>[]).map((e) => ({
    ...e,
    baseHp: Math.round(e.baseHp * mult),
    baseAtk: Math.round(e.baseAtk * mult),
  }))
  return buildEnemySimUnits(scaled as never, {
    baseStats: BASE_STATS,
    resolveImage: () => null,
  })
}

/**
 * L'élément qui BAT le plus fréquent d'en face, via `elementRelation` — la
 * source de vérité de la roue. Une table recopiée à la main renvoie vite
 * l'élément battu au lieu du contre, et fait alors jouer le joueur en
 * DÉSAVANTAGE sans que rien ne le signale.
 */
export function counterPickElement(enemies: SimulatorUnit[]): Element | null {
  const counts = new Map<Element, number>()
  for (const e of enemies) {
    if (e.element && (ELEMENTS as readonly string[]).includes(e.element)) {
      const el = e.element as Element
      counts.set(el, (counts.get(el) ?? 0) + 1)
    }
  }
  let dominant: Element | null = null
  let best = 0
  for (const el of ELEMENTS) {
    const n = counts.get(el) ?? 0
    if (n > best) {
      best = n
      dominant = el
    }
  }
  if (!dominant) {
    return null
  }
  const cible = dominant
  return (
    ELEMENTS.find((el) => elementRelation(el, cible) === 'ADVANTAGE') ?? null
  )
}

/**
 * Taux de victoire du profil de référence sur un étage de campagne. `mult`
 * à 1 mesure l'étage TEL QU'IL EST SEEDÉ — c'est ce que surveille
 * `campaign-balance.test.ts`.
 */
export function campaignWinRate(opts: {
  chapter: number
  index: number
  runs: number
  mult?: number
  profile?: ReferenceProfile
}): number {
  const profile = opts.profile ?? campaignProfile(opts.chapter, opts.index)
  let wins = 0
  for (let k = 0; k < opts.runs; k++) {
    const enemies = campaignEnemies(opts.chapter, opts.index, opts.mult ?? 1)
    const sim = simulateBattle({
      teamA: referenceTeam(profile, {
        element: counterPickElement(enemies),
        seed: 1000 + k,
      }),
      teamB: enemies,
      seed: `camp-calib-${opts.chapter}-${opts.index}-${k}`,
      elementAdvantageMult: ELEMENT_ADVANTAGE_MULT,
      elementDisadvantageMult: ELEMENT_DISADVANTAGE_MULT,
      defenseK: DEFENSE_K,
    })
    if (sim.won === 'A') {
      wins++
    }
  }
  return wins / opts.runs
}

/** Taux de victoire visé par le joueur de référence face au monstre errant. */
export const WANDERER_TARGET = 0.75

/**
 * Taux de victoire du profil de référence d'un étage normal face au monstre
 * errant qui y apparaîtrait : l'équipe de l'étage fondue en un monstre solo
 * (`soloWandererSpec`). `scale` absent = l'échelle livrée
 * (`wandererSoloScale`) ; le fit de `SIM_MODE=wanderer` la fait varier.
 */
export function wandererWinRate(opts: {
  chapter: number
  index: number
  runs: number
  scale?: number
}): number {
  const team = normalEnemyTeam(opts.chapter, opts.index)
  const scale = opts.scale ?? wandererSoloScale(opts.chapter, opts.index)
  const enemies = buildEnemySimUnits([soloWandererSpec(team, scale)] as never, {
    baseStats: BASE_STATS,
    resolveImage: () => null,
  })
  const profile = campaignProfile(opts.chapter, opts.index)
  let wins = 0
  for (let k = 0; k < opts.runs; k++) {
    const sim = simulateBattle({
      teamA: referenceTeam(profile, {
        element: counterPickElement(enemies),
        seed: 1000 + k,
      }),
      teamB: enemies,
      seed: `wanderer-${opts.chapter}-${opts.index}-${k}`,
      elementAdvantageMult: ELEMENT_ADVANTAGE_MULT,
      elementDisadvantageMult: ELEMENT_DISADVANTAGE_MULT,
      defenseK: DEFENSE_K,
    })
    if (sim.won === 'A') {
      wins++
    }
  }
  return wins / opts.runs
}

// --- Fin de jeu ------------------------------------------------------------

/**
 * Une étape du joueur de fin de jeu : une carte ou une pièce change.
 * `slot` est l'index de la carte (0..2) ou de la pièce (préfixe de
 * REFERENCE_BUILD).
 */
export interface EndgameStep {
  kind: 'card' | 'piece'
  slot: number
  rarity: CardRarity
  level: number
}

/**
 * Niveaux par lesquels une légendaire remplace une épique n70 p7 : elle ne
 * la dépasse qu'au niveau 60 (PV ×1,28, ATQ ×1,22 ; ×0,95 au niveau 50),
 * puis monte au plafond.
 */
const LEGENDARY_CARD_LEVELS = [60, 70] as const

/**
 * Le chemin du joueur qui a fini le contenu d'origine vers la cible de fin
 * de jeu : 3 légendaires n70 et 7 pièces légendaires n12. Chaque carte passe
 * par LEGENDARY_CARD_LEVELS, chaque pièce non légendaire passe LEGENDARY n12.
 * Les étapes de cartes sont réparties à intervalles réguliers parmi celles
 * des pièces, et la première est une pièce : remplacer une carte est la plus
 * grosse marche, on ne la fait pas d'entrée.
 */
export function endgameSteps(start: ReferenceProfile): EndgameStep[] {
  const cards: EndgameStep[] = LEGENDARY_CARD_LEVELS.flatMap((level) =>
    [0, 1, 2].map((slot) => ({
      kind: 'card' as const,
      slot,
      rarity: 'LEGENDARY' as const,
      level,
    })),
  )
  const pieces: EndgameStep[] = wornPieces(start).flatMap((piece, slot) =>
    piece.rarity === 'LEGENDARY' && piece.level >= EQUIP_MAX_LEVEL
      ? []
      : [
          {
            kind: 'piece' as const,
            slot,
            rarity: 'LEGENDARY' as const,
            level: EQUIP_MAX_LEVEL,
          },
        ],
  )
  // Fusion de Bresenham : la k-ième carte passe après la pièce de rang
  // ceil((k + 1) × pièces / (cartes + 1)).
  const steps: EndgameStep[] = []
  let placed = 0
  pieces.forEach((piece, i) => {
    steps.push(piece)
    while (
      placed < cards.length &&
      i + 1 >= ((placed + 1) * pieces.length) / (cards.length + 1)
    ) {
      steps.push(cards[placed] as EndgameStep)
      placed++
    }
  })
  return [...steps, ...cards.slice(placed)]
}

/** Le joueur de départ après les `applied` premières étapes du chemin. */
export function endgameProfileAt(
  start: ReferenceProfile,
  applied: number,
  target: number,
): ReferenceProfile {
  const cards = profileCards(start)
  const pieces = wornPieces(start)
  for (const step of endgameSteps(start).slice(0, applied)) {
    if (step.kind === 'card') {
      cards[step.slot] = { rarity: step.rarity, level: step.level }
    } else {
      pieces[step.slot] = { rarity: step.rarity, level: step.level }
    }
  }
  return { ...start, cards, pieces, target }
}
