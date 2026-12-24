import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { TOAST_SEVERITY } from '../../../constants/ui.constant.ts'
import { useToastStore } from '../../../store/useToastStore.ts'
import {
  useGraphicsStore,
  useGraphicsTier,
} from '../../../stores/graphics.store.ts'
import { LIGHT_SHARPNESS, OVERWHELMED, SHARPNESS } from './quality.ts'

/**
 * La finesse d'une scène 3D, qui baisse quand la cadence ne tient plus. À bout
 * de crans, l'appareil passe au mode léger, et le joueur l'apprend.
 */
export function useGraphics() {
  const tier = useGraphicsTier()
  const struggle = useGraphicsStore((s) => s.struggle)
  const toast = useToastStore((s) => s.addToast)
  const { t } = useTranslation('settings')
  const [step, setStep] = useState(0)
  const steps = tier === 'light' ? LIGHT_SHARPNESS : SHARPNESS
  const at = Math.min(step, steps.length - 1)
  const onSlow = useCallback(
    (frame: number) => {
      if (at < steps.length - 1) {
        // Vraiment à la peine : inutile de descendre cran par cran.
        setStep(frame > OVERWHELMED * 2 ? steps.length - 1 : at + 1)
      } else if (frame > OVERWHELMED && struggle()) {
        setStep(0)
        toast({
          title: t('graphics.switched.title'),
          message: t('graphics.switched.message'),
          severity: TOAST_SEVERITY.INFO,
        })
      }
    },
    [at, steps, struggle, toast, t],
  )
  const sharpness = steps[at]
  const dpr = useMemo<[number, number]>(
    () => [Math.min(1, sharpness), sharpness],
    [sharpness],
  )
  return { tier, dpr, onSlow }
}
