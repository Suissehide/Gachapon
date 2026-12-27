import { lazy, type ReactNode, Suspense, useRef } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  AlchemyStack,
  AlchemyTier,
} from '../../constants/alchemy.constant.ts'
import { cn } from '../../libs/utils.ts'
import { CardLoadingFace } from '../shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'
import { NumberStepper } from '../ui/numberStepper.tsx'
import { SHOWN } from './scene/hoverPose.ts'

// three.js hors du chunk de la page.
const CauldronView = lazy(() =>
  import('./CauldronView.tsx').then((m) => ({ default: m.CauldronView })),
)

type Props = {
  tier: AlchemyTier
  /** Piles choisies, les plus fournies d'abord. */
  chosen: AlchemyStack[]
  /** Exemplaires choisis par pile. */
  amounts: Record<string, number>
  picked: number
  count: number
  maxCount: number
  pending: boolean
  reduced: boolean
  onCountChange: (count: number) => void
  onClear: () => void
  onTransmute: () => void
  /** Transmutation en cours, jouée par-dessus le chaudron. */
  fx?: ReactNode
}

export function Cauldron({
  tier,
  chosen,
  amounts,
  picked,
  count,
  maxCount,
  pending,
  reduced,
  onCountChange,
  onClear,
  onTransmute,
  fx,
}: Props) {
  const { t } = useTranslation(['alchemy', 'common'])
  const view = useRef<HTMLDivElement>(null)
  const needed = tier.cost * count
  const ready = maxCount > 0 && picked === needed
  const spare = tier.candidates.reduce((s, c) => s + c.available, 0)
  const rarity = t(`common:rarity.${tier.toRarity.toLowerCase()}`, {
    count,
  })
  const fill = needed > 0 ? Math.min(1, picked / needed) : 0

  return (
    <Card className="flex flex-col gap-3 rounded-[22px] p-4 sm:gap-4 sm:p-[22px]">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-[22px] font-extrabold tracking-[-0.01em] text-text">
          {t('alchemy:cauldron.title')}
        </h2>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2.5 text-text-light hover:text-text"
          disabled={picked === 0 || pending}
          onClick={onClear}
        >
          {t('alchemy:cauldron.clear')}
        </Button>
      </div>

      <div>
        <div
          ref={view}
          className="scroll-mt-[calc(var(--topbar-h)+12px)] relative aspect-[6/5] max-[959px]:aspect-[4/3] max-sm:aspect-[5/2]"
        >
          <Suspense fallback={null}>
            <CauldronView
              toRarity={tier.toRarity}
              chosen={chosen}
              amounts={amounts}
              fill={fill}
              ready={ready}
              brewing={pending && !reduced}
              reduced={reduced}
            />
          </Suspense>
          {fx}
          {chosen.length === 0 && !fx && (
            <p className="pointer-events-none absolute inset-x-4 top-6 text-center text-[13px] text-text-light">
              {t('alchemy:cauldron.empty')}
            </p>
          )}
        </div>

        <p className="mt-3 text-center leading-tight max-sm:mt-2 max-sm:flex max-sm:items-baseline max-sm:justify-center max-sm:gap-2">
          <b
            className={cn(
              'font-display text-2xl tabular-nums text-text',
              ready && 'text-success-ink',
            )}
          >
            {t('alchemy:cauldron.progress', { picked, cost: needed })}
          </b>
          <small className="block text-[13px] text-text-light">
            {chosen.length > SHOWN
              ? t('alchemy:cauldron.fromCards', { count: chosen.length })
              : t('alchemy:cauldron.copies', { count: needed })}
          </small>
        </p>
      </div>

      {/* Ce qui en sortira */}
      <div
        className={cn(
          'flex items-center gap-3.5 transition-opacity max-sm:hidden',
          !ready && 'opacity-50',
        )}
      >
        <div className="relative aspect-[2/3] w-[46px] shrink-0">
          <div className="absolute top-0 left-0 h-[200%] w-[200%] origin-top-left scale-50">
            <CardLoadingFace compact rarity={tier.toRarity} />
          </div>
        </div>
        <p className="leading-tight">
          <small className="block text-[13px] text-text-light">
            {t('alchemy:cauldron.yields')}
          </small>
          <b className="font-display text-lg text-text">
            {t('alchemy:cauldron.result', { count, rarity })}
          </b>
        </p>
      </div>

      {maxCount === 0 ? (
        <p className="text-center text-sm font-semibold text-danger-ink">
          {t('alchemy:cauldron.missing', { count: tier.cost - spare })}
        </p>
      ) : (
        <div className="flex items-center gap-2">
          <NumberStepper
            value={count}
            min={1}
            max={maxCount}
            onChange={onCountChange}
            className="flex-1"
          />
          {[10, maxCount].map((n, i) => (
            <Button
              key={i === 0 ? 'ten' : 'max'}
              type="button"
              variant="outline"
              size="sm"
              className="h-10 rounded-[11px] px-3 font-bold"
              disabled={n > maxCount}
              aria-pressed={count === n}
              onClick={() => onCountChange(n)}
            >
              {i === 0 ? '10' : t('alchemy:cauldron.max')}
            </Button>
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="amber"
        className="h-12 w-full flex-none sm:h-[54px] rounded-[14px] text-[17px]"
        disabled={!ready || pending}
        onClick={() => {
          // Sur téléphone, le chaudron peut être sorti de l'écran
          view.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
          onTransmute()
        }}
      >
        {count > 1
          ? t('alchemy:cauldron.transmuteCount', { count })
          : t('alchemy:cauldron.transmute')}
      </Button>
    </Card>
  )
}
