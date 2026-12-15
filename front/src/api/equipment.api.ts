import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

// Miroir de EquipmentSlot (prisma/schema.prisma) : étendre ici en même temps que là-bas.
export type EquipmentSlot =
  | 'WEAPON'
  | 'ARMOR'
  | 'RING'
  | 'AMULET'
  | 'GLOVES'
  | 'BOOTS'
  | 'BELT'
export type EquipmentRarity =
  | 'COMMON'
  | 'UNCOMMON'
  | 'RARE'
  | 'EPIC'
  | 'LEGENDARY'
// Miroir de EquipmentSet (prisma/schema.prisma).
export type EquipmentSetKey =
  | 'FUREUR'
  | 'AFFUT'
  | 'PERCEE'
  | 'SANGSUE'
  | 'ASSAUT'
  | 'COLOSSE'
  | 'CELERITE'

// Miroir de SUBSTAT_KEYS (back/src/main/domain/equipment/equipment-progression.ts) :
// étendre ici en même temps que là-bas.
export type SubstatKey =
  | 'hpFlat'
  | 'hpPct'
  | 'atkFlat'
  | 'atkPct'
  | 'defFlat'
  | 'defPct'
  | 'spdFlat'
  | 'critRatePct'
  | 'critDmgPct'
  | 'armorPenPct'
  | 'lifestealPct'

export type Substat = { key: SubstatKey; value: number }

export type EquipmentMilestone = {
  type: 'added' | 'improved'
  key: SubstatKey
  rolledValue: number
  newValue: number
}

export type EquipmentInstance = {
  id: string
  equipmentId: string
  name: string
  slot: EquipmentSlot
  rarity: EquipmentRarity
  setKey: EquipmentSetKey
  setLabel: string
  imageUrl: string | null
  /** Clé de la stat principale — l'unique clé de `bonuses`. */
  mainStat: SubstatKey
  bonuses: Record<string, number>
  equippedOnId: string | null
  equippedOnCardName: string | null
  obtainedAt: string
  level: number
  substats: Substat[]
  baseBoost: number
  /**
   * Coût EXACT que POST /equipment/:id/upgrade facturera (remise du bonus
   * d'équipe forge déjà appliquée) ; null au niveau maximum. À afficher et
   * à utiliser pour désactiver le bouton — jamais un recalcul depuis
   * useEconomyConfig, qui ne porte aucune donnée de bonus d'équipe.
   */
  nextUpgradeCost: number | null
}

/**
 * Pièce obtenue en fin de combat — campagne comme tour. Une seule définition
 * pour les deux réponses, qui portaient auparavant chacune la leur.
 * Contient tout ce que la fiche de victoire affiche : emplacement, set,
 * niveau, stat principale (`bonuses`, une seule clé) et sous-stats.
 */
export type EquipmentDrop = {
  userEquipmentId: string
  equipmentId: string
  name: string
  rarity: EquipmentRarity
  slot: EquipmentSlot
  setKey: EquipmentSetKey
  level: number
  bonuses: Record<string, number>
  substats: Substat[]
  baseBoost: number
}

export type EquipmentSetBonus = {
  label: string
  bonuses: Record<string, number>
}

export type EquipmentSetDefinition = {
  key: EquipmentSetKey
  label: string
  /** Nombre de pièces requis sur une même carte pour activer le bonus. */
  pieces: number
  bonus: EquipmentSetBonus
}

export const EquipmentApi = {
  list: async (): Promise<{ items: EquipmentInstance[] }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment`)
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('equipment:apiTitles.operations.loadEquipment'),
      )
    }
    return res.json()
  },

  sets: async (): Promise<{ sets: EquipmentSetDefinition[] }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment/sets`)
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('equipment:apiTitles.operations.loadSets'),
      )
    }
    return res.json()
  },

  equip: async (
    userEquipmentId: string,
    targetUserCardId: string,
  ): Promise<{ equippedOnId: string; previouslyEquippedId: string | null }> => {
    const res = await fetchWithAuth(
      `${apiUrl}/equipment/${userEquipmentId}/equip`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetUserCardId }),
      },
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.equip'))
    }
    return res.json()
  },

  unequip: async (
    userEquipmentId: string,
  ): Promise<{ unequipped: boolean }> => {
    const res = await fetchWithAuth(
      `${apiUrl}/equipment/${userEquipmentId}/unequip`,
      { method: 'POST' },
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.unequip'))
    }
    return res.json()
  },

  swap: async (
    fromUserCardId: string,
    toUserCardId: string,
  ): Promise<{ swapped: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment/swap`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fromUserCardId, toUserCardId }),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.swap'))
    }
    return res.json()
  },

  unequipAll: async (userCardId: string): Promise<{ unequipped: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment/unequip-all`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userCardId }),
    })
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('equipment:apiTitles.operations.unequipAll'),
      )
    }
    return res.json()
  },

  loadout: async (
    userCardId: string,
    userEquipmentIds: string[],
  ): Promise<{ equipped: number }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment/loadout`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userCardId, userEquipmentIds }),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.loadout'))
    }
    return res.json()
  },

  upgrade: async (
    userEquipmentId: string,
  ): Promise<{
    level: number
    substats: Substat[]
    baseBoost: number
    goldSpent: number
    newGold: number
    milestone: EquipmentMilestone | null
  }> => {
    const res = await fetchWithAuth(
      `${apiUrl}/equipment/${userEquipmentId}/upgrade`,
      { method: 'POST' },
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.upgrade'))
    }
    return res.json()
  },

  salvage: async (
    userEquipmentIds: string[],
  ): Promise<{
    goldEarned: number
    newGold: number
    destroyedCount: number
  }> => {
    const res = await fetchWithAuth(`${apiUrl}/equipment/salvage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userEquipmentIds }),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('equipment:apiTitles.operations.destroy'))
    }
    return res.json()
  },
}
