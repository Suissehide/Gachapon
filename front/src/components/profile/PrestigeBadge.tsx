import { Crown } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Tooltip } from '../ui/tooltip.tsx'

export function PrestigeBadge({ rank }: { rank: number }) {
  const { t } = useTranslation('prestige')
  if (rank === 0) {
    return null
  }
  const label = t('badge', { rank })
  return (
    <Tooltip content={label}>
      <span
        role="img"
        aria-label={label}
        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-xs font-bold text-primary"
      >
        <Crown className="h-4 w-4" />
        {rank}
      </span>
    </Tooltip>
  )
}
