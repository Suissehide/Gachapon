/**
 * Définitions des tours élémentaires — butin, ordre et libellés des étages.
 *
 * Vit sous `src/main/` et non dans `prisma/seed/` parce que du code de
 * PRODUCTION la consomme : le backfill de traductions au démarrage doit lire
 * ces libellés, et `npm run build` ne transpile que `src/main/`.
 * `prisma/seed/tower.ts` n'y garde que l'écriture en base.
 */

// La table élément -> slot vit dans le domaine, pas ici : le seed et le
// tirage de drop doivent lire la MÊME source, sinon une tour peut dropper
// un slot différent de celui que l'écran annonce.
import {
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
  TOWER_NAME_BY_ELEMENT,
  TOWER_NAME_EN_BY_ELEMENT,
  type TowerElement,
} from '../tower/tower-slots'

export { TOWER_ELEMENTS, TOWER_FLOOR_COUNT }
export type { TowerElement }

/**
 * Échelle du BUTIN par étage, indépendante de la difficulté : l'économie
 * (packs d'énergie, marché, courbe d'XP) ne bouge pas quand un étage est
 * rééquilibré. Les étages 11 à 25 restent au niveau du 10 : ils paient en
 * raretés (RARITY_WEIGHTS), pas en or, poussière ou XP.
 */
const LOOT_SCALE = [
  1, 2.2, 4, 6.2, 8.6, 11, 13, 14.6, 15.9, 16.9, 16.9, 16.9, 16.9, 16.9, 16.9,
  16.9, 16.9, 16.9, 16.9, 16.9, 16.9, 16.9, 16.9, 16.9, 16.9,
] as const

// Poussière de farm par étage : ~1,25× celle du niveau de campagne de même
// puissance ennemie (ancienne formule) — l'étage 7 vaut la campagne 18-3, le 10
// la 19-9 —, puis +2 par étage jusqu'à 165 au 20, +1 ensuite. Plafond de fait : le
// meilleur farm doit rester sous le prix au point des packs d'énergie
// (energy-pack-pricing.test.ts), qui lit aussi les tours.
const FARM_DUST = [
  10, 19, 29, 39, 51, 75, 129, 134, 141, 145, 147, 149, 151, 153, 155, 157, 159,
  161, 163, 165, 166, 167, 168, 169, 170,
] as const

// Garde-fou : floor doit rester dans 1..TOWER_FLOOR_COUNT, sinon la lecture
// d'une table par étage renverrait undefined et un NaN silencieux se
// propagerait dans le butin.
function assertFloorInRange(floor: number): void {
  if (floor < 1 || floor > TOWER_FLOOR_COUNT) {
    throw new Error(
      `Étage de tour hors bornes : ${floor} (attendu 1..${TOWER_FLOOR_COUNT})`,
    )
  }
}

/**
 * Lecture d'une courbe indexée par étage.
 *
 * `assertFloorInRange` garde bien l'exécution, mais `noUncheckedIndexedAccess`
 * ne relie pas cette garde à l'index qui suit : le type reste
 * `number | undefined`. Ce lecteur porte les deux, et une courbe trop courte
 * lève au lieu de propager un `NaN` dans un étage seedé.
 */
function scaleAt(
  table: readonly number[],
  floor: number,
  what: string,
): number {
  assertFloorInRange(floor)
  const value = table[floor - 1]
  if (value === undefined) {
    throw new Error(`${what} : aucune valeur pour l'étage ${floor}`)
  }
  return value
}

/**
 * Une pièce garantie par run — jamais zéro. Le slot est fixé par la tour,
 * le set tiré uniformément parmi les 4 par le domaine ; seule la rareté
 * dépend de l'étage, et c'est le seul axe difficile.
 */
const RARITY_WEIGHTS: Record<number, Record<string, number>> = {
  1: { COMMON: 70, UNCOMMON: 30 },
  2: { COMMON: 60, UNCOMMON: 35, RARE: 5 },
  3: { COMMON: 50, UNCOMMON: 38, RARE: 12 },
  4: { COMMON: 40, UNCOMMON: 40, RARE: 19, EPIC: 1 },
  5: { COMMON: 30, UNCOMMON: 42, RARE: 25, EPIC: 3 },
  6: { COMMON: 22, UNCOMMON: 40, RARE: 31, EPIC: 7 },
  7: { COMMON: 15, UNCOMMON: 36, RARE: 36, EPIC: 13 },
  8: { COMMON: 9, UNCOMMON: 30, RARE: 41, EPIC: 20 },
  9: { COMMON: 4, UNCOMMON: 22, RARE: 45, EPIC: 29 },
  10: { UNCOMMON: 15, RARE: 45, EPIC: 40 },
  11: { UNCOMMON: 10, RARE: 43, EPIC: 46, LEGENDARY: 1 },
  12: { UNCOMMON: 8, RARE: 41, EPIC: 49.8, LEGENDARY: 1.2 },
  13: { UNCOMMON: 6, RARE: 39, EPIC: 53.7, LEGENDARY: 1.3 },
  14: { UNCOMMON: 4, RARE: 37, EPIC: 57.5, LEGENDARY: 1.5 },
  15: { UNCOMMON: 2, RARE: 36, EPIC: 60.3, LEGENDARY: 1.7 },
  16: { RARE: 35, EPIC: 63.2, LEGENDARY: 1.8 },
  17: { RARE: 33, EPIC: 65, LEGENDARY: 2 },
  18: { RARE: 31, EPIC: 66.8, LEGENDARY: 2.2 },
  19: { RARE: 29, EPIC: 68.7, LEGENDARY: 2.3 },
  20: { RARE: 27, EPIC: 70.5, LEGENDARY: 2.5 },
  21: { RARE: 25, EPIC: 72.3, LEGENDARY: 2.7 },
  22: { RARE: 23, EPIC: 74.2, LEGENDARY: 2.8 },
  23: { RARE: 21, EPIC: 76, LEGENDARY: 3 },
  24: { RARE: 19, EPIC: 77.8, LEGENDARY: 3.2 },
  25: { RARE: 17, EPIC: 79.7, LEGENDARY: 3.3 },
}

export function towerFloorLoot(floor: number) {
  const s = scaleAt(LOOT_SCALE, floor, 'Échelle de butin')
  return {
    firstClear: {
      gold: Math.round(200 * s),
      dust: Math.round(120 * s),
      // ÷3 avec le premier passage de campagne (2026-09-15) : les 4 tours
      // offraient 22 416 XP de one-shot, plus que le coût du niveau 30.
      xp: Math.round(20 * s),
      guaranteedEquipment: {
        minRarity: floor >= 11 ? 'EPIC' : floor >= 7 ? 'RARE' : 'UNCOMMON',
      },
    },
    farm: {
      gold: Math.round(40 * s),
      // XP de farm SOUS le dernier étage de campagne. La poussière, elle, paie
      // la tour AU-DESSUS de la campagne : une tour demande une équipe
      // spécialisée par élément, sinon tout le monde farme la campagne.
      dust: scaleAt(FARM_DUST, floor, 'Poussière de farm'),
      xp: Math.round(6 * s),
      equipmentDropChance: 1,
      equipmentWeights: RARITY_WEIGHTS[floor],
      cardChance: 0,
    },
  }
}

/**
 * Dernier étage de chaque ajout. Les `order` déjà en base ne bougent pas : un
 * ajout numérote ses étages, tour par tour, après tous ceux d'avant.
 */
const FLOOR_BATCHES = [10, 20, 25] as const

function floorOrder(elementIndex: number, index: number): number {
  const batch = FLOOR_BATCHES.findIndex((last) => index <= last)
  const before = FLOOR_BATCHES[batch - 1] ?? 0
  const size = (FLOOR_BATCHES[batch] ?? TOWER_FLOOR_COUNT) - before
  return (
    TOWER_ELEMENTS.length * before + elementIndex * size + index - before - 1
  )
}

export function buildTowerFloors() {
  const etages = []
  for (const [elementIndex, element] of TOWER_ELEMENTS.entries()) {
    for (let index = 1; index <= TOWER_FLOOR_COUNT; index++) {
      etages.push({
        element,
        index,
        labelFr: `${TOWER_NAME_BY_ELEMENT[element]} — étage ${index}`,
        labelEn: `${TOWER_NAME_EN_BY_ELEMENT[element]} — floor ${index}`,
        lootTable: towerFloorLoot(index),
        order: floorOrder(elementIndex, index),
      })
    }
  }
  return etages
}
