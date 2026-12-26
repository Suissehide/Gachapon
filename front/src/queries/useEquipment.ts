import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'

import { EquipmentApi, type EquipmentInstance } from '../api/equipment.api'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { useAuthStore } from '../stores/auth.store.ts'
import {
  type ActiveSetSummary,
  activeSetsForCard,
  aggregateEquipmentBonuses,
  type CardGear,
  cardGear,
  cardPower,
  cardStuffStats,
  type StatBonuses,
  type StuffStatBonuses,
  statColorVar,
  stuffBaseline,
} from '../utils/cardStats'
import { invalidateBattleCache } from './useCampaign.ts'
import { useUserCollection } from './useCollection.ts'
import { DEFAULT_ECONOMY, useEconomyConfig } from './useEconomyConfig.ts'
import { useSkillTree } from './useSkills.ts'

const EQUIPMENT_KEY = ['equipment']

/** Plafond de `equipmentSalvageBodySchema` côté back. */
const SALVAGE_BATCH_SIZE = 200

/**
 * Or rendu par le recyclage de pièces, bonus SALVAGE_BONUS compris. Même règle
 * que le serveur (`salvageGoldWithBonus`) : bonus par pièce, arrondi, jamais
 * sous 0 (le bonus peut être un malus).
 */
export function useSalvageGold() {
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { data: skillState } = useSkillTree()
  const byRarity: Record<string, number> = economy.equip.salvageGold
  const bonusPct = skillState?.effects?.salvageBonus ?? 0
  return (items: { rarity: string }[]) =>
    items.reduce(
      (sum, i) =>
        sum +
        Math.max(
          0,
          Math.round((byRarity[i.rarity] ?? 0) * (1 + bonusPct / 100)),
        ),
      0,
    )
}

export function useEquipmentList() {
  return useQuery({
    queryKey: EQUIPMENT_KEY,
    queryFn: EquipmentApi.list,
  })
}

/**
 * Les 4 sets d'équipement (libellés + bonus des deux paliers) — donnée de
 * référence publique, jamais recopiée côté front.
 */
export function useEquipmentSets() {
  return useQuery({
    queryKey: ['equipment', 'sets'],
    queryFn: EquipmentApi.sets,
    staleTime: Number.POSITIVE_INFINITY,
  })
}

/**
 * Couleur de chaque set, indexée par clé. La couleur d'un set est celle de la
 * stat qu'il buffe (règle du handoff) : elle se déduit donc de
 * `GET /equipment/sets`, pas d'une table de teintes recopiée côté front — un
 * set dont le bonus changerait de stat change de couleur tout seul. Partagé
 * par les tuiles de la fiche de carte (`EquipmentSlotsPanel`) et l'atelier
 * (`EquipmentWorkshop`), pour que les deux n'en tiennent pas deux copies.
 */
export function useSetColorByKey(): Map<string, string> {
  const { data } = useEquipmentSets()
  return useMemo(() => {
    const byKey = new Map<string, string>()
    for (const def of data?.sets ?? []) {
      const statKey = Object.keys(def.bonus.bonuses)[0]
      if (statKey !== undefined) {
        byKey.set(def.key, statColorVar(statKey))
      }
    }
    return byKey
  }, [data])
}

/**
 * Bonus PV/ATQ/DEF/VIT d'une carte, sets inclus. Recalculé à chaque
 * invalidation de la liste (équiper/retirer).
 */
export function useCardEquipmentBonuses(userCardId: string): StatBonuses {
  const { data } = useEquipmentList()
  const { data: sets } = useEquipmentSets()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  return useMemo(
    () =>
      aggregateEquipmentBonuses(
        data?.items ?? [],
        userCardId,
        economy.equip.levelScale,
        sets?.sets ?? [],
      ),
    [data, sets, userCardId, economy.equip.levelScale],
  )
}

/**
 * Stats de stuff finales (critRate, critDmg, armorPen, lifesteal) d'une
 * carte, baseline + équipement + bonus de set inclus. Contrairement à
 * `useCardEquipmentBonuses`, tient compte des sets actifs — c'est là que le
 * joueur voit l'effet d'un palier de set.
 */
export function useCardStuffStats(userCardId: string): StuffStatBonuses {
  const { data } = useEquipmentList()
  const { data: sets } = useEquipmentSets()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  return useMemo(
    () =>
      cardStuffStats(
        data?.items ?? [],
        userCardId,
        economy.equip.levelScale,
        sets?.sets ?? [],
        stuffBaseline(economy.combat),
      ),
    [data, sets, userCardId, economy],
  )
}

/** Les deux réunis : ce que lit la puissance d'une carte. */
export function useCardGear(userCardId: string): CardGear {
  const bonuses = useCardEquipmentBonuses(userCardId)
  const stuff = useCardStuffStats(userCardId)
  return useMemo(() => ({ bonuses, stuff }), [bonuses, stuff])
}

/**
 * Sets actifs portés par une carte (compte + palier atteint) — pour
 * l'arbitrage du joueur sur la fiche de carte.
 */
export function useActiveSetsForCard(userCardId: string): ActiveSetSummary[] {
  const { data } = useEquipmentList()
  const { data: sets } = useEquipmentSets()
  return useMemo(() => {
    const setKeys = (data?.items ?? [])
      .filter((i) => i.equippedOnId === userCardId)
      .map((i) => i.setKey)
    return activeSetsForCard(setKeys, sets?.sets ?? [])
  }, [data, sets, userCardId])
}

export function useEquipItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      userEquipmentId,
      targetUserCardId,
    }: {
      userEquipmentId: string
      targetUserCardId: string
    }) => EquipmentApi.equip(userEquipmentId, targetUserCardId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
      qc.invalidateQueries({ queryKey: ['collection'] })
      // ['combat'] entier : couvre les équipes par mode (['combat','team',*])
      // ET l'agrégat (['combat','teams']) que le hub des tours consommera.
      qc.invalidateQueries({ queryKey: ['combat'] })
      // Equipped stats changed → drop the cached battle replay cache.
      invalidateBattleCache(qc)
    },
  })
}

export function useUnequipItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userEquipmentId: string) =>
      EquipmentApi.unequip(userEquipmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
      qc.invalidateQueries({ queryKey: ['collection'] })
      // ['combat'] entier : couvre les équipes par mode (['combat','team',*])
      // ET l'agrégat (['combat','teams']) que le hub des tours consommera.
      qc.invalidateQueries({ queryKey: ['combat'] })
      // Equipped stats changed → drop the cached battle replay cache.
      invalidateBattleCache(qc)
    },
  })
}

/**
 * Cartes du joueur, les plus puissantes en tête : c'est presque toujours
 * l'une d'elles qu'on stuffe. Même calcul de puissance que la page
 * Collection — équipement déjà porté compris. Sert aux fenêtres
 * « Équiper sur… » et « Échanger l'équipement avec… ».
 */
export function useCardsByPower() {
  const user = useAuthStore((s) => s.user)
  const collection = useUserCollection(user?.id)
  const { data } = useEquipmentList()
  const { data: sets } = useEquipmentSets()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  return useMemo(() => {
    const cards = collection.data?.cards ?? []
    const items = data?.items ?? []
    // Puissance calculée une fois par carte, pas à chaque comparaison :
    // l'agrégation parcourt tout l'inventaire d'équipement.
    const power = new Map(
      cards.map((uc) => [
        uc.id,
        cardPower(
          uc.card,
          uc.level,
          uc.finishes,
          uc.palier,
          cardGear(
            items,
            uc.id,
            economy.equip.levelScale,
            sets?.sets ?? [],
            stuffBaseline(economy.combat),
          ),
          economy.card,
        ),
      ]),
    )
    return [...cards].sort(
      (a, b) => (power.get(b.id) ?? 0) - (power.get(a.id) ?? 0),
    )
  }, [
    collection.data?.cards,
    data,
    sets,
    economy.equip.levelScale,
    economy.card,
    economy.combat,
  ])
}

export function useSwapEquipment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      fromUserCardId,
      toUserCardId,
    }: {
      fromUserCardId: string
      toUserCardId: string
    }) => EquipmentApi.swap(fromUserCardId, toUserCardId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
      qc.invalidateQueries({ queryKey: ['collection'] })
      qc.invalidateQueries({ queryKey: ['combat'] })
      invalidateBattleCache(qc)
    },
  })
}

/** Invalidations communes aux changements d'équipement porté. */
function invalidateWorn(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
  qc.invalidateQueries({ queryKey: ['collection'] })
  qc.invalidateQueries({ queryKey: ['combat'] })
  invalidateBattleCache(qc)
}

export function useUnequipAll() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userCardId: string) => EquipmentApi.unequipAll(userCardId),
    onSuccess: () => invalidateWorn(qc),
  })
}

/** Pose plusieurs pièces d'un coup (« Équipement conseillé »). */
export function useApplyLoadout() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({
      userCardId,
      userEquipmentIds,
    }: {
      userCardId: string
      userEquipmentIds: string[]
    }) => EquipmentApi.loadout(userCardId, userEquipmentIds),
    onSuccess: () => invalidateWorn(qc),
  })
}

export function useUpgradeItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (userEquipmentId: string) =>
      EquipmentApi.upgrade(userEquipmentId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
      qc.invalidateQueries({ queryKey: ['collection'] })
      // ['combat'] entier : couvre les équipes par mode (['combat','team',*])
      // ET l'agrégat (['combat','teams']) que le hub des tours consommera.
      qc.invalidateQueries({ queryKey: ['combat'] })
      invalidateBattleCache(qc)
      qc.invalidateQueries({ queryKey: ['quests'] })
      // L'or affiché dans la navbar vient de fetchMe.
      void useAuthStore.getState().fetchMe()
    },
  })
}

export function useSalvageItems() {
  const qc = useQueryClient()
  const { toast } = useToast()
  // Pièces déjà vendues sur le total demandé, tant qu'une vente par lots court.
  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)
  const mutation = useMutation({
    mutationFn: async (userEquipmentIds: string[]) => {
      const total = { goldEarned: 0, newGold: 0, destroyedCount: 0 }
      setProgress({ done: 0, total: userEquipmentIds.length })
      for (let i = 0; i < userEquipmentIds.length; i += SALVAGE_BATCH_SIZE) {
        const batch = userEquipmentIds.slice(i, i + SALVAGE_BATCH_SIZE)
        const res = await EquipmentApi.salvage(batch)
        total.goldEarned += res.goldEarned
        total.newGold = res.newGold
        total.destroyedCount += res.destroyedCount
        const sold = new Set(batch)
        qc.setQueryData<{ items: EquipmentInstance[] }>(EQUIPMENT_KEY, (old) =>
          old ? { items: old.items.filter((it) => !sold.has(it.id)) } : old,
        )
        setProgress({ done: i + batch.length, total: userEquipmentIds.length })
      }
      return total
    },
    onSettled: () => {
      setProgress(null)
      qc.invalidateQueries({ queryKey: EQUIPMENT_KEY })
      qc.invalidateQueries({ queryKey: ['quests'] })
      void useAuthStore.getState().fetchMe()
    },
    onError: (error) => {
      toast({
        title: i18n.t('equipment:toasts.destroyErrorTitle'),
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
  return { ...mutation, progress }
}
