import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '../ui/button.tsx'
import { Tooltip } from '../ui/tooltip.tsx'

export type SceneSpeed = 1 | 2 | 4

const NEXT_SPEED: Record<SceneSpeed, SceneSpeed> = { 1: 2, 2: 4, 4: 1 }

type Props = {
  speed: SceneSpeed
  onSpeedChange: (s: SceneSpeed) => void
  onSkip: () => void
  onReplay: () => void
  isPaused: boolean
  onTogglePause: () => void
  isDone: boolean
  /** Commandes propres à l'écran, à la suite des autres. */
  extra?: ReactNode
}

/** Une pastille ronde sans libellé : le nom vit dans l'infobulle. */
export function StageButton({
  label,
  pressed,
  onClick,
  children,
}: {
  label: string
  pressed?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip content={label} side="top">
      <Button
        type="button"
        variant="glass"
        size="icon"
        className="rounded-full font-display font-extrabold tabular-nums aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        aria-label={label}
        aria-pressed={pressed}
        onClick={onClick}
      >
        {children}
      </Button>
    </Tooltip>
  )
}

/** Les commandes de lecture ; l'écran les pose où il veut sur la scène. */
export function BattleControls({
  speed,
  onSpeedChange,
  onSkip,
  onReplay,
  isPaused,
  onTogglePause,
  isDone,
  extra,
}: Props) {
  const { t } = useTranslation('combat')
  return (
    <div className="flex gap-2 opacity-70 transition-opacity focus-within:opacity-100 hover:opacity-100">
      {isDone ? (
        <StageButton label={t('battle.replay')} onClick={onReplay}>
          <RotateCcw className="h-4 w-4" />
        </StageButton>
      ) : (
        <>
          <StageButton
            label={isPaused ? t('controls.resume') : t('controls.pause')}
            onClick={onTogglePause}
          >
            {isPaused ? (
              <Play className="h-4 w-4" />
            ) : (
              <Pause className="h-4 w-4" />
            )}
          </StageButton>
          <StageButton
            label={t('controls.speed', { speed })}
            onClick={() => onSpeedChange(NEXT_SPEED[speed])}
          >
            ×{speed}
          </StageButton>
          <StageButton label={t('controls.skip')} onClick={onSkip}>
            <SkipForward className="h-4 w-4" />
          </StageButton>
        </>
      )}
      {extra}
    </div>
  )
}
