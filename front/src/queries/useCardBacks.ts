import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { CardBacksApi } from '../api/cardBacks.api.ts'
import {
  type CardBacksState,
  cardBackImage,
} from '../constants/cardBacks.constant.ts'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { useAuthStore } from '../stores/auth.store.ts'

const KEY = ['card-backs']
const REFRESH_MS = 5 * 60_000

/**
 * Dos du joueur. Le serveur attribue les dos mérités à chaque lecture : la
 * relecture périodique fait apparaître un déblocage sans que chaque écran de
 * combat ou de tirage ait à le savoir.
 */
export const useCardBacks = ({ enabled = true } = {}) =>
  useQuery({
    queryKey: KEY,
    queryFn: CardBacksApi.get,
    refetchInterval: REFRESH_MS,
    enabled,
  })

/** Image du dos choisi par le joueur, pour les cartes face cachée. */
export const useSelectedCardBackImage = (): string =>
  cardBackImage(useAuthStore((s) => s.user?.cardBack))

export const useSelectCardBack = () => {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: CardBacksApi.select,
    onSuccess: ({ selected }) => {
      qc.setQueryData<CardBacksState>(
        KEY,
        (state) => state && { ...state, selected },
      )
      const { user, setUser } = useAuthStore.getState()
      if (user) {
        setUser({ ...user, cardBack: selected })
      }
    },
    onError: (error) => {
      toast({
        title: i18n.t('cardBacks:apiTitles.select'),
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
}

export const useMarkCardBacksSeen = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: CardBacksApi.markSeen,
    onSuccess: () => {
      qc.setQueryData<CardBacksState>(
        KEY,
        (state) =>
          state && {
            ...state,
            backs: state.backs.map((back) => ({ ...back, isNew: false })),
          },
      )
    },
  })
}
