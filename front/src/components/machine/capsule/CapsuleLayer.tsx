import { type ComponentProps, useEffect, useState } from 'react'

import { cn } from '../../../libs/utils'
import { CapsuleStage } from './CapsuleStage'
import { tierConfig } from './capsuleConfig'

// Le temps que la carte de la révélation soit posée par-dessus la carte 3D
// et que la scène ait fini de s'effacer
const LINGER_MS = 750
// La carte de la révélation est opaque : la 3D s'efface dessous, sinon elle
// dépasserait dès que la première se retourne
const COVERED_MS = 200

type Props = ComponentProps<typeof CapsuleStage> & {
  /** Faux dès que la révélation prend le relais */
  active: boolean
  /** Un récapitulatif suit, sans carte pour couvrir les cartes 3D : elles
   *  s'effacent aussitôt, avant qu'il n'apparaisse */
  toRecap?: boolean
}

/** La capsule plein écran et sa sortie : la scène reste sous la révélation le
 *  temps d'un fondu, les cartes 3D ne disparaissent jamais d'un coup. */
export function CapsuleLayer({
  active,
  toRecap = false,
  onBurst,
  ...stage
}: Props) {
  const [mounted, setMounted] = useState(active)
  const [burst, setBurst] = useState(false)
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    if (active) {
      setMounted(true)
      setCovered(false)
      return
    }
    const cover = setTimeout(() => setCovered(true), COVERED_MS)
    const timer = setTimeout(() => {
      setMounted(false)
      setBurst(false)
    }, LINGER_MS)
    return () => {
      clearTimeout(cover)
      clearTimeout(timer)
    }
  }, [active])

  if (!mounted && !active) {
    return null
  }
  return (
    <div className="pointer-events-none absolute inset-0">
      <div
        className={cn(
          'absolute inset-0',
          !active && 'opacity-0 transition-opacity',
          !active && (toRecap ? 'duration-200' : 'delay-200 duration-500'),
        )}
      >
        <CapsuleStage
          {...stage}
          cardCount={covered ? 0 : stage.cardCount}
          onBurst={() => {
            setBurst(true)
            onBurst()
          }}
        />
      </div>
      {burst && (
        <div
          className="absolute inset-0 animate-[capsuleGlow_950ms_ease-in-out_both] mix-blend-screen"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${tierConfig(stage.teaseTier).flash} 0%, transparent 62%)`,
          }}
        />
      )}
    </div>
  )
}
