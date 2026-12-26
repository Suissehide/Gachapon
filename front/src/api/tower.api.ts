import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import type { FarmDropPreview, SweepRunLot } from './campaign.api.ts'
import type { GridBattleBase } from './combat.api.ts'
import type { EquipmentDrop, EquipmentSlot } from './equipment.api.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

// Les 4 éléments qui ont une tour (§6 design spec, TOWER_ELEMENTS côté back
// — back/src/main/domain/tower/tower-slots.ts). LIGHT et DARK n'en ont pas et
// restent des jokers neutres : ne jamais élargir ce type au CardElement complet.
export type TowerElement = 'FIRE' | 'WATER' | 'NATURE' | 'EARTH'

export type TowerFloorStatus = 'cleared' | 'current' | 'locked'

export type TowerSummary = {
  element: TowerElement
  /** Nom propre de la tour (« Tour de Braise »), renvoyé par le back. */
  name: string
  /** Décor de ses combats et de son ascension (`boardThemes.ts`). */
  theme: string
  // Slot alimenté par cette tour — renvoyé par le back (TOWER_SLOT_BY_ELEMENT),
  // jamais recopié ici : voir l'avertissement dans tower-slots.ts côté back.
  slot: EquipmentSlot
  highestFloor: number
  totalFloors: number
}

export type TowerFloorEnemy = {
  id: string
  imageUrl: string | null
  power: number
  element: string | null
}

export type TowerFloorView = {
  index: number
  label: string
  isBoss: boolean
  status: TowerFloorStatus
  boardId: string
  recommendedPower: number
  rewardPreview: {
    gold: number
    dust: number
    xp: number
    /** Premier passage : rareté minimale garantie. */
    guaranteedMinRarity: string | null
    /** Farm : poids de rareté de l'étage, en points de pourcentage. */
    rarityWeights: Record<string, number>
    /** Farm : le lot unique d'une victoire, `null` au premier passage. */
    farmDrop: FarmDropPreview | null
  }
  enemies: TowerFloorEnemy[]
}

export type TowerView = {
  element: TowerElement
  name: string
  theme: string
  highestFloor: number
  floors: TowerFloorView[]
}

export type TowerBattleRewards = {
  gold: number
  dust: number
  xp: number
  xpBefore: number
  levelBefore: number
  isFirstClear: boolean
  /** Énergie gagnée quand le lot de la victoire est l'énergie, sinon 0. */
  energy: number
  /** `null` quand le lot du farm est la poussière ou l'énergie. */
  equipmentDrop: EquipmentDrop | null
}

/**
 * Résultat d'un balayage de tour. Pas de cartes, contrairement à la campagne :
 * une tour ne droppe que de l'équipement. Et autant de pièces que de passages
 * — la tour en garantit une par combat.
 */
export type TowerSweepResult = {
  runs: number
  totalGold: number
  totalDust: number
  totalEnergy: number
  dustDrops: number[]
  energyDrops: number[]
  totalXp: number
  // État du joueur avant que l'XP du balayage ne soit créditée, pour détecter
  // la montée de niveau (cf. useLevelUpCelebration).
  xpBefore: number
  levelBefore: number
  equipmentDrops: EquipmentDrop[]
  /** Un lot par passage, dans l'ordre. */
  runLots: SweepRunLot[]
  /** Énergie débitée pour l'ensemble du balayage. */
  energySpent: number
  /** Énergie rendue pour les passages non joués. */
  energyRefunded: number
}

export type TowerBattleResult = GridBattleBase & {
  won: boolean
  rewards: TowerBattleRewards | null
}

export async function fetchTowers(): Promise<{ towers: TowerSummary[] }> {
  const res = await fetchWithAuth(`${apiUrl}/tower`)
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('combat:apiTitles.tower.loadTowers'))
  }
  return res.json()
}

export async function fetchTower(element: string): Promise<TowerView> {
  const res = await fetchWithAuth(`${apiUrl}/tower/${element}`)
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('combat:apiTitles.tower.loadTower'))
  }
  return res.json()
}

export async function postTowerBattle(
  element: string,
  floor: number,
): Promise<TowerBattleResult> {
  const res = await fetchWithAuth(
    `${apiUrl}/tower/${element}/${floor}/battle`,
    { method: 'POST' },
  )
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('combat:apiTitles.battle'))
  }
  return res.json()
}

export async function postTowerSweep(
  element: string,
  floor: number,
  runs: number,
): Promise<TowerSweepResult> {
  const res = await fetchWithAuth(`${apiUrl}/tower/${element}/${floor}/sweep`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ runs }),
  })
  if (!res.ok) {
    handleHttpError(res, {}, i18n.t('combat:apiTitles.tower.battleMultiple'))
  }
  return res.json()
}
