import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { TOAST_SEVERITY } from '../constants/ui.constant.ts'
import { useCardBacks } from '../queries/useCardBacks.ts'
import { useToast } from './useToast.ts'

/**
 * Annonce les dos débloqués en cours de partie et rend le nombre de dos pas
 * encore vus. Les dos déjà en attente au chargement ne passent que par la
 * pastille : un joueur avancé en découvre plusieurs d'un coup.
 */
export function useCardBackUnlocks(enabled: boolean): number {
  const { t } = useTranslation('cardBacks')
  const { toast } = useToast()
  const { data } = useCardBacks({ enabled })
  const known = useRef<Set<string> | null>(null)

  useEffect(() => {
    if (!data) {
      known.current = null
      return
    }
    const fresh = data.backs.filter((back) => back.isNew)
    const before = known.current
    if (before) {
      for (const back of fresh.filter((b) => !before.has(b.code))) {
        toast({
          title: t('unlockedTitle'),
          message: back.name,
          severity: TOAST_SEVERITY.SUCCESS,
        })
      }
    }
    known.current = new Set([...(before ?? []), ...fresh.map((b) => b.code)])
  }, [data, t, toast])

  return data?.backs.filter((back) => back.isNew).length ?? 0
}
