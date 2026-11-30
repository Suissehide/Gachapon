import { useQuery } from '@tanstack/react-query'

import { CombatApi } from '../api/combat.api'

export const BATTLE_PREP_KEY = ['battle-prep']

/** Le plateau et les deux équipes posées, avant de lancer un combat. */
export function useBattlePrep(path: string) {
  return useQuery({
    queryKey: [...BATTLE_PREP_KEY, path],
    queryFn: () => CombatApi.getPrep(path),
    retry: false,
  })
}
