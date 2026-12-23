import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { ShopApi } from '../api/shop.api.ts'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useDataFetching } from '../hooks/useDataFetching.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { isApiError } from '../libs/httpErrorHandler.ts'
import { useAchievementUnlockStore } from '../stores/achievementUnlock.store.ts'
import { useAuthStore } from '../stores/auth.store.ts'

export type { PurchaseResult, ShopItem } from '../api/shop.api.ts'

export const useShopItems = () => {
  const query = useQuery({
    queryKey: ['shop'],
    queryFn: () => ShopApi.getItems(),
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}

export const useBuyItem = () => {
  const qc = useQueryClient()
  const { toast } = useToast()
  const enqueueAchievementUnlock = useAchievementUnlockStore((s) => s.enqueue)
  return useMutation({
    mutationFn: (itemId: string) => ShopApi.buyItem(itemId),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['tokens', 'balance'] })
      // Un ENERGY_PACK crédite des PC — rafraîchit la jauge de la campagne.
      qc.invalidateQueries({ queryKey: ['combat', 'points'] })
      // Un CAPSULE crédite du stock de capsules — rafraîchit le compteur.
      qc.invalidateQueries({ queryKey: ['capsules'] })
      qc.invalidateQueries({ queryKey: ['shop'] })
      // Un COSMETIC peut débloquer un dos de carte.
      qc.invalidateQueries({ queryKey: ['card-backs'] })
      // A purchase fires MACHINE_PURCHASED + GOLD/DUST_SPENT events that feed the
      // quest + achievement engines — progress advances on every buy, not only
      // on unlock, so refresh both unconditionally.
      qc.invalidateQueries({ queryKey: ['quests'] })
      qc.invalidateQueries({ queryKey: ['achievements'] })
      if (result.unlockedAchievements?.length) {
        enqueueAchievementUnlock(result.unlockedAchievements)
        // The unlocked achievement mints a pending reward — refresh the badge.
        void useAuthStore.getState().fetchMe()
      }
    },
    onError: (error) => {
      if (isApiError(error) && error.status === 429) {
        qc.invalidateQueries({ queryKey: ['shop'] })
      }
      const title =
        isApiError(error) && error.title
          ? error.title
          : i18n.t('shop:toasts.purchaseErrorTitle')
      toast({
        title,
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
}

export const useOwnedMachines = () => {
  const query = useQuery({
    queryKey: ['shop', 'machines'],
    queryFn: () => ShopApi.getOwnedMachines(),
  })

  useDataFetching({
    isPending: query.isPending,
    isError: query.isError,
    error: query.error,
  })

  return query
}
