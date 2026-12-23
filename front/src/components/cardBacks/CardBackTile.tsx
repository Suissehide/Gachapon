import { Check, Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { cardBackImage } from '../../constants/cardBacks.constant.ts'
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

function CardBackArt({ code, locked, selected, isNew }: Props) {
  const { t } = useTranslation('cardBacks')
  return (
    <span
      className={cn(
        'relative block aspect-[2/3] w-full rounded-xl shadow-md transition-transform duration-200 group-hover:-translate-y-1',
        selected &&
          'ring-3 ring-primary ring-offset-2 ring-offset-card group-hover:translate-y-0',
      )}
    >
      <img
        src={cardBackImage(code)}
        alt=""
        loading="lazy"
        draggable={false}
        className={cn(
          'h-full w-full rounded-xl object-cover',
          locked && 'opacity-60 grayscale-[.55]',
        )}
      />
      {locked && (
        <span className="absolute right-2 bottom-2 grid h-8 w-8 place-items-center rounded-full bg-foreground/80 text-background">
          <Lock className="h-4 w-4" />
        </span>
      )}
      {selected && (
        <span className="absolute -top-2 -right-2 grid h-7 w-7 place-items-center rounded-full bg-primary text-primary-foreground shadow-md">
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
      )}
      {isNew && !selected && (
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

/** Un dos de carte : son image, son nom, comment l'obtenir et où on en est. */
export function CardBackTile(props: Props) {
  const { name, hint, selected, progress, onSelect, action } = props
  const { t } = useTranslation('cardBacks')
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
          <CardBackArt {...props} />
        </Button>
      ) : (
        <CardBackArt {...props} />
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
      {action}
    </div>
  )
}

export function CardBackGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-x-5 gap-y-7 sm:grid-cols-4 lg:grid-cols-6">
      {children}
    </div>
  )
}
