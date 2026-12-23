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

export const useSelectMachine = () => {
  const qc = useQueryClient()
  const { toast } = useToast()
  return useMutation({
    mutationFn: MachinesApi.select,
    onSuccess: ({ selected }) => {
      qc.setQueryData<MachinesState>(
        MACHINES_KEY,
        (state) => state && { ...state, selected },
      )
      const { user, setUser } = useAuthStore.getState()
      if (user) {
        setUser({ ...user, machine: selected })
      }
    },
    onError: (error) => {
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
