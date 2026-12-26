import { useCallback, useRef, useState } from 'react'

/** Taille d'un élément, suivie en direct ; `null` avant la première mesure. */
export function useElementSize() {
  const [size, setSize] = useState<{ width: number; height: number } | null>(
    null,
  )
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect()
    if (!el) {
      return
    }
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight })
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(el)
  }, [])
  return { ref, size }
}
