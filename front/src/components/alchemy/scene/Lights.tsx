import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { PointLight } from 'three'

import { StudioLights } from '../../machine/StudioLights.tsx'
import { type BrewState, mouthY } from './brewState.ts'

/** Lumières de la marmite, réglées sur l'état du breuvage. */
export function Lights({ state }: { state: BrewState }) {
  const under = useRef<PointLight>(null)
  const brew = useRef<PointLight>(null)

  useFrame(() => {
    if (under.current) {
      under.current.intensity = 3 + 7 * state.boil
      under.current.color.copy(state.hex)
    }
    if (brew.current) {
      brew.current.intensity = 1.5 + 6 * state.fill + 8 * state.boil
      brew.current.color.copy(state.hex).lerp(state.light, 0.35)
      brew.current.position.y = mouthY(state) + 0.75
    }
  })

  return (
    <>
      <StudioLights />
      <pointLight
        intensity={38}
        position={[-2.6, 4.6, 4.2]}
        color="#ffe6c4"
        distance={12}
      />
      <pointLight ref={under} position={[0, 0.35, 2.1]} distance={8} />
      <pointLight ref={brew} position={[0, 2.3, 0]} distance={7} />
    </>
  )
}
