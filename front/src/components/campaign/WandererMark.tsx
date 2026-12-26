import { Swords } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { WandererView } from '../../api/campaign.api.ts'
import { cn } from '../../libs/utils.ts'
import { Tooltip } from '../ui/tooltip.tsx'
import { type MapLayout, markSide } from './mapLayout.ts'
import { CHAPTER_LABELS, LEVEL_SPOTS } from './worldMap.data.ts'

/** Le monstre errant sur la carte : son portrait, planté sur son niveau. */
export function WandererMark({
  wanderer,
  image,
  onOpen,
}: {
  wanderer: WandererView
  image: MapLayout['image']
  onOpen: () => void
}) {
  const { t } = useTranslation('wanderer')
  const spot = LEVEL_SPOTS[(wanderer.chapter - 1) * 10 + wanderer.index - 1]
  if (!spot) {
    return null
  }
  const below = markSide(spot, CHAPTER_LABELS, image) === 'below'
  return (
    <div
      className={cn(
        'absolute z-20 -translate-x-1/2',
        below ? 'pt-1' : '-translate-y-full pb-1',
      )}
      style={{ left: `${spot[0] * 100}%`, top: `${spot[1] * 100}%` }}
    >
      <Tooltip
        side={below ? 'bottom' : 'top'}
        content={
          <>
            <span className="block font-bold">{wanderer.name}</span>
            {t('wanderer:eyebrowStage', { stage: wanderer.stageLabel })}
          </>
        }
      >
        <button
          type="button"
          onClick={onOpen}
          aria-label={t('wanderer:levelCard.ariaLabel', {
            stage: wanderer.stageLabel,
          })}
          className={cn(
            'group relative flex cursor-pointer items-center outline-none',
            below ? 'flex-col-reverse' : 'flex-col',
          )}
        >
          <span className="relative h-12 w-12 rounded-full bg-currency-energy p-[3px] shadow-[0_5px_12px_rgba(27,23,38,0.45)] transition-transform group-hover:scale-110 group-focus-visible:scale-110 group-focus-visible:ring-3 group-focus-visible:ring-info motion-reduce:transition-none">
            <span className="absolute inset-0 -z-10 animate-ping rounded-full bg-currency-energy opacity-60 [animation-duration:2.2s] motion-reduce:animate-none" />
            <span className="grid h-full w-full place-items-center overflow-hidden rounded-full border-2 border-card bg-currency-energy text-white">
              {wanderer.imageUrl ? (
                <img
                  src={wanderer.imageUrl}
                  alt=""
                  draggable={false}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <Swords className="h-5 w-5" />
              )}
            </span>
          </span>
          <span
            className={cn(
              'h-2 w-3.5 bg-currency-energy',
              below
                ? '-mb-px [clip-path:polygon(50%_0,100%_100%,0_100%)]'
                : '-mt-px [clip-path:polygon(0_0,100%_0,50%_100%)]',
            )}
          />
        </button>
      </Tooltip>
    </div>
  )
}
