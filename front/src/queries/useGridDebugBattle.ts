import { useMutation } from '@tanstack/react-query'

import { CombatApi } from '../api/combat.api.ts'

export function useGridDebugBattle() {
  return useMutation({ mutationFn: CombatApi.gridDebugBattle })
}
