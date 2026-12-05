import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  AlchemyStack,
  AlchemyTier,
} from '../../constants/alchemy.constant.ts'
import { cn } from '../../libs/utils.ts'
import {
  CardLoadingFace,
  TcgCardFace,
} from '../shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'
import { NumberStepper } from '../ui/numberStepper.tsx'

const THUMBS = 5
// Éventail des ingrédients au-dessus du chaudron : rotation et décalage.
const FAN = [-14, -6, 2, 9, 16]

type Props = {
  tier: AlchemyTier
  /** Piles choisies, les plus fournies d'abord. */
  chosen: AlchemyStack[]
  picked: number
  count: number
  maxCount: number
  pending: boolean
  onCountChange: (count: number) => void
  onClear: () => void
  onTransmute: () => void
}

export function Cauldron({
  tier,
  chosen,
  picked,
  count,
  maxCount,
  pending,
  onCountChange,
  onClear,
  onTransmute,
}: Props) {
  const { t } = useTranslation(['alchemy', 'common'])
  const needed = tier.cost * count
  const ready = maxCount > 0 && picked === needed
  const spare = tier.candidates.reduce((s, c) => s + c.available, 0)
  const rarity = t(`common:rarity.${tier.toRarity.toLowerCase()}`, {
    count,
  })
  const fill = needed > 0 ? Math.min(1, picked / needed) : 0
  const brew = {
    '--brew': `var(--rarity-${tier.toRarity.toLowerCase()})`,
  } as CSSProperties

  return (
    <Card className="flex flex-col gap-4 rounded-[22px] p-[22px]">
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

      {/* L'alcôve : le chaudron prend la couleur de ce qu'il va donner. */}
      <div style={brew} className="relative pt-1">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-1/4 bottom-0 bg-[radial-gradient(closest-side,var(--brew),transparent)] transition-opacity duration-500"
          style={{ opacity: 0.08 + fill * 0.27 }}
        />

        {/* Ingrédients en éventail, comme jetés dans le chaudron */}
        <div className="relative flex h-[74px] items-end justify-center">
          {chosen.length === 0 ? (
            <p className="mb-3 text-center text-[13px] text-text-light">
              {t('alchemy:cauldron.empty')}
            </p>
          ) : (
            chosen.slice(0, THUMBS).map((c, i) => (
              <div
                key={c.userCardId}
                className="relative -mx-2 aspect-[2/3] h-[62px] drop-shadow-[0_6px_8px_rgba(27,23,38,0.25)]"
                style={{
                  transform: `rotate(${FAN[i]}deg) translateY(${Math.abs(FAN[i]) / 2}px)`,
                }}
              >
                {/* Rendue au double puis réduite : cadre et coins gardent les
                 *  proportions d'une carte de la collection. */}
                <div className="absolute top-0 left-0 h-[200%] w-[200%] origin-top-left scale-50">
                  <TcgCardFace
                    compact
                    rarity={c.rarity}
                    name={c.name}
                    setName=""
                    imageUrl={c.imageUrl}
                    variant="NORMAL"
                    showName={false}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <CauldronPot fill={fill} bubbling={picked > 0} />

        <p className="relative -mt-1 text-center leading-tight">
          <b
            className={cn(
              'font-display text-2xl tabular-nums text-text',
              ready && 'text-success-ink',
            )}
          >
            {t('alchemy:cauldron.progress', { picked, cost: needed })}
          </b>
          <small className="block text-[13px] text-text-light">
            {chosen.length > THUMBS
              ? t('alchemy:cauldron.fromCards', { count: chosen.length })
              : t('alchemy:cauldron.copies', { count: needed })}
          </small>
        </p>
      </div>

      {/* Ce qui en sortira */}
      <div
        className={cn(
          'flex items-center gap-3.5 transition-opacity',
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
        className="h-[54px] w-full flex-none rounded-[14px] text-[17px]"
        disabled={!ready || pending}
        onClick={onTransmute}
      >
        {count > 1
          ? t('alchemy:cauldron.transmuteCount', { count })
          : t('alchemy:cauldron.transmute')}
      </Button>
    </Card>
  )
}

const BUBBLES = [
  { cx: 78, delay: '0s' },
  { cx: 104, delay: '0.7s' },
  { cx: 124, delay: '1.4s' },
]

/** Marmite en fonte : la surface du breuvage s'éclaire à mesure qu'on la
 *  remplit ; des bulles montent dès qu'un ingrédient y est. */
function CauldronPot({ fill, bubbling }: { fill: number; bubbling: boolean }) {
  return (
    <svg
      viewBox="0 0 200 118"
      aria-hidden="true"
      className="relative mx-auto -mt-2 block w-[78%] max-w-[230px] overflow-visible"
    >
      {/* Bulles, derrière le rebord */}
      {bubbling &&
        BUBBLES.map((b) => (
          <circle
            key={b.cx}
            cx={b.cx}
            cy={30}
            r={4}
            fill="var(--brew)"
            className="motion-safe:animate-[brewBubble_2.1s_ease-out_infinite] motion-reduce:hidden"
            style={{ animationDelay: b.delay, transformBox: 'fill-box' }}
          />
        ))}
      {/* Pieds */}
      <path d="M52 100 l-8 16 h12 l6 -12z" fill="var(--alchemy-iron)" />
      <path d="M148 100 l8 16 h-12 l-6 -12z" fill="var(--alchemy-iron)" />
      {/* Panse */}
      <path
        d="M24 34 C24 92 56 110 100 110 C144 110 176 92 176 34 Z"
        fill="var(--alchemy-iron)"
      />
      <path
        d="M40 46 C44 80 64 96 88 101"
        fill="none"
        stroke="var(--alchemy-iron-light)"
        strokeWidth="5"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Rebord et breuvage */}
      <ellipse
        cx="100"
        cy="34"
        rx="80"
        ry="15"
        fill="var(--alchemy-iron-light)"
      />
      <ellipse
        cx="100"
        cy="35"
        rx="70"
        ry="10.5"
        fill="var(--brew)"
        style={{
          opacity: 0.18 + fill * 0.82,
          transition: 'opacity 500ms',
        }}
      />
      <ellipse
        cx="88"
        cy="32.5"
        rx="26"
        ry="3"
        fill="white"
        opacity={0.12 + fill * 0.25}
      />
    </svg>
  )
}
