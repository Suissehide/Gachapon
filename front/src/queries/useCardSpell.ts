import { useQuery } from '@tanstack/react-query'

import { CombatApi } from '../api/combat.api.ts'

/** Le sort de combat d'une carte ; rien si elle n'en a pas. */
export function useCardSpell(code: string | null, palier: number) {
  return useQuery({
    queryKey: ['card-spell', code, palier],
    queryFn: () => CombatApi.cardSpell(code ?? '', palier),
    enabled: !!code,
    // Donnée de catalogue : ne change qu'avec un déploiement.
    staleTime: Number.POSITIVE_INFINITY,
    retry: false,
  })
}
