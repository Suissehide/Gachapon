import { Shield, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '../../libs/utils.ts'
import { useSetReserve } from '../../queries/useAlchemy.ts'
import { Button } from '../ui/button.tsx'
import { Tooltip } from '../ui/tooltip.tsx'

/** Bouclier : garde les doublons des ascensions restantes, hors du chaudron
 *  et du recyclage de masse. Partagé par l'alchimie et la collection. */
export function ReserveToggle({
  userCardId,
  reserved,
  reserve,
  className,
}: {
  userCardId: string
  reserved: boolean
  /** Doublons qu'il faut encore pour les ascensions restantes. */
  reserve: number
  className?: string
}) {
  const { t } = useTranslation('alchemy')
  const setReserve = useSetReserve()
  const label = reserved
    ? t('duplicates.reserveOn', { count: reserve })
    : t('duplicates.reserveOff', { count: reserve })
  const Icon = reserved ? ShieldCheck : Shield
  return (
    <Tooltip content={label}>
      <Button
        type="button"
        variant="none"
        size="bare"
        aria-label={label}
        aria-pressed={reserved}
        disabled={setReserve.isPending}
        onClick={() => setReserve.mutate({ userCardId, reserved: !reserved })}
        className={cn(
          'grid h-7 w-7 shrink-0 place-items-center rounded-full transition-colors',
          reserved
            ? 'bg-primary/15 text-primary-darker'
            : 'text-foreground/35 hover:bg-foreground/5 hover:text-text',
          className,
        )}
      >
        <Icon className="h-4 w-4" />
      </Button>
    </Tooltip>
  )
}
