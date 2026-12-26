import { useFrame } from '@react-three/fiber'
import { useMemo } from 'react'

import { createPace } from './quality.ts'

/** Prévient quand la cadence ne tient plus : la scène baisse sa finesse. */
export function Pace({ onSlow }: { onSlow: (frame: number) => void }) {
  const pace = useMemo(createPace, [])
  useFrame((_, dt) => {
    const slow = pace(dt)
    if (slow) {
      onSlow(slow)
    }
  })
  return null
}
