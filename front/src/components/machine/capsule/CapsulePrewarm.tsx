import { useEffect, useState } from 'react'

import { warmReveal } from '../reveal/revealChoreography'
import { useCardBackTexture } from './CapsuleCards'
import { CapsuleStage } from './CapsuleStage'
import type { CapsuleKind } from './capsuleConfig'

// Laisse d'abord la page et la machine s'afficher
const DELAY_MS = 1000
const noop = () => undefined
// Une fois par type et par chargement de page : le navigateur garde ensuite
// les shaders compilés.
const warmed = new Set<CapsuleKind>()

/** Prépare la scène de la capsule choisie pendant que la page attend, dans un
 *  petit canvas invisible jeté aussitôt : le premier tirage ne reste pas sur
 *  un écran noir. À monter seulement hors tirage, avec `key={kind}`. */
export function CapsulePrewarm({ kind }: { kind: CapsuleKind }) {
  // Le dos choisi peut changer sans que la scène soit à recompiler
  useCardBackTexture()
  const [active, setActive] = useState(false)
  useEffect(() => {
    if (warmed.has(kind)) {
      return
    }
    const timer = setTimeout(() => setActive(true), DELAY_MS)
    return () => clearTimeout(timer)
  }, [kind])

  if (!active) {
    return null
  }
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed top-0 left-0 h-16 w-16 opacity-0"
    >
      <CapsuleStage
        teaseTier={null}
        onBurst={noop}
        capsuleKind={kind}
        onWarm={() => {
          warmed.add(kind)
          warmReveal()
          setActive(false)
        }}
      />
    </div>
  )
}
