import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import type { PointLight } from 'three'

import { StudioLights } from '../../machine/StudioLights.tsx'
import { type BrewState, mouthY } from './brewState.ts'

const NIGHT = '#0d0a14'

/** Fond uni et lumières de la marmite, réglées sur l'état du breuvage. */
export function Lights({ state }: { state: BrewState }) {
  const under = useRef<PointLight>(null)
  const brew = useRef<PointLight>(null)
  const key = useRef<PointLight>(null)
  const scene = useThree((s) => s.scene)

  useFrame(() => {
    if (under.current) {
      under.current.intensity = (3 + 7 * state.boil) * state.room
      under.current.color.copy(state.hex)
    }
    if (brew.current) {
      brew.current.intensity =
        (1.5 + 6 * state.fill + 8 * state.boil) * state.room
      brew.current.color.copy(state.hex).lerp(state.light, 0.35)
      brew.current.position.y = mouthY(state) + 0.75
    }
    if (key.current) {
      key.current.intensity = 38 * state.room
    }
    scene.environmentIntensity = 0.5 * (0.12 + 0.88 * state.room)
  })

  return (
    <>
      <color attach="background" args={[NIGHT]} />
      <StudioLights />
      <pointLight
        ref={key}
        position={[-2.6, 4.6, 4.2]}
        color="#ffe6c4"
        distance={12}
      />
      <pointLight ref={under} position={[0, 0.35, 2.1]} distance={8} />
      <pointLight ref={brew} position={[0, 2.3, 0]} distance={7} />
    </>
  )
}
