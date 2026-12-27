import type { LucideIcon } from 'lucide-react'

import { currentLocale } from '../../../i18n/index.ts'
import { formatNumber } from '../../../libs/utils.ts'
import { Card } from '../../ui/card'
import { Tooltip } from '../../ui/tooltip.tsx'
import type { ArcadeRarity } from './utils'
import { RARITY_COLORS } from './utils'

type Props = {
  icon: LucideIcon
  label: string
  value: number
  rarity: ArcadeRarity
  hint?: string
}

export function StatCard({ icon: Icon, label, value, rarity, hint }: Props) {
  const locale = currentLocale()
  const color = RARITY_COLORS[rarity]
  // Au-delà de 5 chiffres, le nombre déborde de la carte : « 123 k », la
  // valeur exacte passe dans l'infobulle.
  const compact = value >= 100_000
  return (
    <Card className="group relative overflow-hidden flex flex-col items-start gap-2.5 p-4 lg:flex-row lg:items-center lg:gap-4 lg:p-[22px] lg:pl-[18px]">
      <span
        className="absolute top-0 left-0 right-0 h-1"
        style={{ background: color }}
      />
      <span
        className="absolute -right-12 -top-12 w-44 h-44 rounded-full -z-0 transition-all duration-300 group-hover:scale-110 group-hover:opacity-30"
        style={{ background: color, opacity: 0.12 }}
      />
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0"
        style={{
          background: `color-mix(in srgb, ${color} 18%, white)`,
          color,
        }}
      >
        <Icon size={20} />
      </div>
      <div className="flex flex-col min-w-0">
        <span className="font-mono text-[11px] uppercase tracking-wider text-text-light">
          {label}
        </span>
        <Tooltip content={compact && formatNumber(value, locale)}>
          <span
            className="font-display text-[32px] lg:text-[40px] font-extrabold leading-none tabular-nums text-text"
            tabIndex={compact ? 0 : undefined}
          >
            {formatNumber(
              value,
              locale,
              compact ? { notation: 'compact' } : undefined,
            )}
          </span>
        </Tooltip>
        {hint && (
          <span className="italic text-xs text-text-light mt-1">{hint}</span>
        )}
      </div>
    </Card>
  )
}
