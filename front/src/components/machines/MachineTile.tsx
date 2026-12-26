import { Check, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { machineImage } from '../../constants/machines.constant.ts'
import { cn } from '../../libs/utils.ts'
import { Badge } from '../ui/badge.tsx'
import { Button } from '../ui/button.tsx'

type Props = {
  code: string | null
  name: string
  hint?: string
  locked?: boolean
  selected?: boolean
  isNew?: boolean
  progress?: { current: number; target: number } | null
  /** Absent : la vignette ne se choisit pas. */
  onSelect?: () => void
  action?: ReactNode
}

function MachineArt({ code, locked, selected, isNew }: Props) {
  const { t } = useTranslation('machines')
  return (
    <span
      className={cn(
        'relative block aspect-square w-full rounded-xl border border-border bg-muted p-2 transition-colors group-hover:border-primary',
        selected && 'border-primary bg-primary/10 ring-2 ring-primary',
      )}
    >
      <img
        src={machineImage(code)}
        alt=""
        loading="lazy"
        draggable={false}
        className={cn(
          'h-full w-full object-contain',
          locked && 'opacity-60 grayscale-[.7]',
        )}
      />
      {locked && (
        <span className="absolute right-2 bottom-2 grid h-7 w-7 place-items-center rounded-full bg-foreground/80 text-background">
          <Lock className="h-3.5 w-3.5" />
        </span>
      )}
      {selected && (
        <span className="absolute top-2 right-2 grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-foreground">
          <Check className="h-3.5 w-3.5" strokeWidth={3} />
        </span>
      )}
      {isNew && (
        <Badge
          variant="primary"
          size="sm"
          className="absolute top-2 left-2 bg-primary text-primary-foreground"
        >
          {t('new')}
        </Badge>
      )}
    </span>
  )
}

/** Une machine : son image, son nom, comment l'obtenir et où on en est. */
export function MachineTile(props: Props) {
  const { name, hint, selected, progress, onSelect, action } = props
  const { t } = useTranslation('machines')
  // « 0 / 1 » n'apprend rien : la barre ne sert qu'à une vraie avancée.
  const showProgress = progress && progress.target > 1
  return (
    <div className="flex flex-col gap-2">
      {onSelect ? (
        <Button
          type="button"
          variant="ghost"
          size="bare"
          aria-pressed={selected}
          aria-label={t('choose', { name })}
          onClick={onSelect}
          className="group block w-full rounded-xl hover:bg-transparent"
        >
          <MachineArt {...props} />
        </Button>
      ) : (
        <MachineArt {...props} />
      )}
      <div className="text-center">
        <p className="text-sm font-bold text-text">{name}</p>
        {hint && <p className="text-xs leading-snug text-text-light">{hint}</p>}
      </div>
      {showProgress && (
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="h-1.5 flex-1 overflow-hidden rounded-full bg-track"
          >
            <span
              className="block h-full rounded-full bg-primary"
              style={{
                width: `${(progress.current / progress.target) * 100}%`,
              }}
            />
          </span>
          <span className="text-[11px] font-semibold text-text-light tabular-nums">
            {progress.current}/{progress.target}
          </span>
        </div>
      )}
      {action && <div className="mt-auto">{action}</div>}
    </div>
  )
}
