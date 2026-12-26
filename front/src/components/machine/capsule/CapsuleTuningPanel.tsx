import { Leva, useControls } from 'leva'
import { useEffect } from 'react'

import type { CapsuleTuning } from './capsuleConfig'

/** Curseurs de réglage de l'ouverture de capsule, chargés en dev seulement. */
export default function CapsuleTuningPanel({
  onChange,
}: {
  onChange: (tuning: CapsuleTuning) => void
}) {
  const tuning = useControls('Capsule FX', {
    bloom: { value: 1, min: 0, max: 3, step: 0.05 },
    chargeSpeed: { value: 1, min: 0.3, max: 3, step: 0.05 },
    auraBoost: { value: 1, min: 0, max: 2.5, step: 0.05 },
    vibrateBoost: { value: 1, min: 0, max: 2.5, step: 0.05 },
    dolly: { value: 1, min: 0, max: 2, step: 0.05 },
  })
  useEffect(() => onChange(tuning), [tuning, onChange])
  return <Leva collapsed />
}
