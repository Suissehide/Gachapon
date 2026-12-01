import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  ackPrestigeGiftNotice,
  getPrestigeStatus,
  prestige,
} from '../api/prestige.api.ts'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { useAuthStore } from '../stores/auth.store.ts'

export const usePrestigeStatus = () =>
  useQuery({ queryKey: ['prestige'], queryFn: getPrestigeStatus })

/** Le prestige remet presque tout à zéro : toutes les données en cache sont périmées. */
export function usePrestige() {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: prestige,
    onSuccess: async () => {
      await qc.invalidateQueries()
      await useAuthStore.getState().fetchMe()
    },
    onError: (error: Error) => {
      // Un refus signale un blocage apparu entre-temps : le panneau doit l'afficher.
      void qc.invalidateQueries({ queryKey: ['prestige'] })
      toast({
        title: i18n.t('prestige:apiTitle'),
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
}

export const useAckPrestigeGiftNotice = () =>
  useMutation({ mutationFn: ackPrestigeGiftNotice })
