import { useQuery } from '@tanstack/react-query'
import { useSyncExternalStore } from 'react'

import { DailyShopApi } from '../api/dailyShop.api.ts'

const SHOP_SEEN_KEY = 'dailyShopSeen'

// Abonnés à la rotation vue : la pastille de la nav et celle de l'onglet
// Cartes s'éteignent ensemble dès que le marché est affiché.
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function readShopSeen() {
  try {
    return localStorage.getItem(SHOP_SEEN_KEY)
  } catch {
    return null
  }
}

/** Marque la rotation `date` du marché comme vue. */
export function markDailyShopSeen(date: string) {
  if (readShopSeen() === date) {
    return
  }
  try {
    localStorage.setItem(SHOP_SEEN_KEY, date)
  } catch {
    // Stockage indisponible : la pastille restera simplement allumée.
  }
  for (const listener of listeners) {
    listener()
  }
}

/** Vrai quand la rotation horaire du marché n'a pas encore été vue, c'est-à-
    dire affichée dans l'onglet Cartes de la boutique. `useQuery` direct
    plutôt que `useDailyShop`, qui branche le loader global sur chaque page. */
export function useDailyShopIsNew(enabled: boolean) {
  const { data } = useQuery({
    queryKey: ['daily-shop'],
    queryFn: () => DailyShopApi.get(),
    refetchInterval: () => 3_600_000 - (Date.now() % 3_600_000) + 1000,
    enabled,
  })
  const seen = useSyncExternalStore(subscribe, readShopSeen)
  return Boolean(data) && seen !== data?.date
}
