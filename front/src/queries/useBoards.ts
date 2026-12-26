import { useQuery } from '@tanstack/react-query'

import { CombatApi } from '../api/combat.api.ts'

/** Les plateaux de combat : ils ne changent qu'avec une mise en ligne. */
export function useBoards() {
  return useQuery({
    queryKey: ['combat', 'boards'],
    queryFn: CombatApi.getBoards,
    staleTime: Number.POSITIVE_INFINITY,
  })
}
