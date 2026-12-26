import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { MachinesApi } from '../api/machines.api.ts'
import type { MachinesState } from '../constants/machines.constant.ts'
import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useToast } from '../hooks/useToast.ts'
import i18n from '../i18n/index.ts'
import { useAuthStore } from '../stores/auth.store.ts'

export const MACHINES_KEY = ['machines']

/** Machines du joueur. Le serveur attribue les méritées à chaque lecture. */
export const useMachines = () =>
  useQuery({ queryKey: MACHINES_KEY, queryFn: MachinesApi.get })

/**
 * Machine choisie, affichée sans attendre le serveur ; un échec rend la
 * précédente. `scope` met les choix à la file : le dernier l'emporte aussi côté
 * serveur.
 */
export const useSelectMachine = () => {
  const qc = useQueryClient()
  const { toast } = useToast()
  const show = (selected: MachinesState['selected']) => {
    qc.setQueryData<MachinesState>(
      MACHINES_KEY,
      (state) => state && { ...state, selected },
    )
    const { user, setUser } = useAuthStore.getState()
    if (user) {
      setUser({ ...user, machine: selected })
    }
  }
  return useMutation({
    mutationFn: MachinesApi.select,
    scope: { id: 'select-machine' },
    onMutate: async (code) => {
      const previous = useAuthStore.getState().user?.machine ?? null
      show(code)
      // Une relecture déjà partie rapporterait l'ancien choix
      await qc.cancelQueries({ queryKey: MACHINES_KEY })
      return { previous }
    },
    onError: (error, code, context) => {
      if (context && useAuthStore.getState().user?.machine === code) {
        show(context.previous)
      }
      toast({
        title: i18n.t('machines:apiTitles.select'),
        message: error.message,
        severity: TOAST_SEVERITY.ERROR,
      })
    },
  })
}

export const useMarkMachinesSeen = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: MachinesApi.markSeen,
    onSuccess: () => {
      qc.setQueryData<MachinesState>(
        MACHINES_KEY,
        (state) =>
          state && {
            ...state,
            machines: state.machines.map((m) => ({ ...m, isNew: false })),
          },
      )
    },
  })
}
