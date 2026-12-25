import {
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'

/** Marge sous l'écran à partir de laquelle on ajoute la suite de la liste. */
const LOOKAHEAD = '1200px'

/**
 * Affiche une longue liste par tranches : `step` éléments d'abord, puis la
 * suite quand le repère (`sentinelRef`, à poser juste après la liste) approche
 * de l'écran. Revient à la première tranche quand `resetKey` change (tri,
 * filtre). Le repère occupe la hauteur estimée de la suite : la barre de
 * défilement et le fond de page ne bougent pas quand elle arrive.
 */
export function useProgressiveCount(
  total: number,
  step: number,
  resetKey: string,
): { count: number; sentinelRef: RefObject<HTMLDivElement | null> } {
  const [shown, setShown] = useState({ key: resetKey, count: step })
  if (shown.key !== resetKey) {
    setShown({ key: resetKey, count: step })
  }
  const count = Math.min(total, shown.count)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const sentinel = sentinelRef.current
    const list = sentinel?.previousElementSibling
    if (sentinel && list && count > 0) {
      const remaining = (list.clientHeight * (total - count)) / count
      sentinel.style.height = `${Math.round(remaining)}px`
    }
  }, [count, total])

  // Réobservé à chaque tranche : un repère resté dans la marge ne déclenche
  // pas de nouvel événement tout seul.
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || count >= total) {
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown((prev) => ({ ...prev, count: prev.count + step }))
        }
      },
      { rootMargin: LOOKAHEAD },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [count, total, step])

  return { count, sentinelRef }
}
