import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

import { makeSprite } from './ChargeSparks'

const COUNT = 60

// Poussière en suspension, pour la profondeur. Remplace le `Sparkles` de
// drei : son shader divise par la distance au centre du point, un infini que
// le bloom étale en image noire d'une frame.
export function AmbientDust() {
  const ref = useRef<THREE.Points>(null)
  const sprite = useMemo(makeSprite, [])
  const positions = useMemo(() => {
    const r = (size: number) => (Math.random() - 0.5) * size
    return Float32Array.from(
      Array.from({ length: COUNT }, () => [r(7), r(6), r(4)]).flat(),
    )
  }, [])

  useFrame(({ clock }) => {
    if (ref.current) {
      ref.current.rotation.y = clock.elapsedTime * 0.03
      ref.current.position.y = Math.sin(clock.elapsedTime * 0.3) * 0.15
    }
  })

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        map={sprite ?? undefined}
        color="#c9d4ff"
        size={0.055}
        transparent
        opacity={0.5}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}
