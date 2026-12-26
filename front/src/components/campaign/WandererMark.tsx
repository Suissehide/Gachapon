import { type CSSProperties, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { WandererView } from '../../api/campaign.api.ts'
import { cutoutUrl } from '../battle/grid/combat/cutout.ts'
import { Tooltip } from '../ui/tooltip.tsx'
import { LEVEL_SPOTS } from './worldMap.data.ts'

type Puff = {
  /** Centre et demi-largeur, en pixels depuis le niveau. */
  x: number
  y: number
  r: number
  opacity: number
  /** Durée d'un aller-retour, en secondes. */
  lasts: number
}
const BEHIND: Puff[] = [
  { x: -22, y: -30, r: 34, opacity: 0.75, lasts: 4 },
  { x: 22, y: -36, r: 36, opacity: 0.7, lasts: 5 },
  { x: 0, y: -56, r: 32, opacity: 0.65, lasts: 3.5 },
]
const BEFORE: Puff[] = [
  { x: -24, y: -4, r: 28, opacity: 0.85, lasts: 4.5 },
  { x: 20, y: -2, r: 30, opacity: 0.85, lasts: 3.8 },
  { x: 0, y: 2, r: 26, opacity: 0.7, lasts: 5.4 },
]

function Mist({ puffs, color }: { puffs: Puff[]; color: string }) {
  return puffs.map(({ x, y, r, opacity, lasts }) => (
    <span
      key={`${x}:${y}`}
      className="absolute animate-[mistDrift_ease-in-out_infinite] rounded-full motion-reduce:animate-none"
      style={{
        left: x - r,
        top: y - r * 0.72,
        width: r * 2,
        height: r * 1.44,
        opacity,
        background: `radial-gradient(closest-side, ${color} 35%, transparent)`,
        animationDuration: `${lasts}s`,
        animationDelay: `${-lasts / 3}s`,
      }}
    />
  ))
}

/**
 * Le monstre errant sur la carte : une silhouette dans la brume, sur son
 * niveau. On ne découvre qui il est qu'en ouvrant son combat.
 *
 * À rendre avant les noms de chapitre, qui restent lisibles par-dessus ; seul
 * le bouton, invisible, passe devant eux.
 */
export function WandererMark({
  wanderer,
  onOpen,
}: {
  wanderer: WandererView
  onOpen: () => void
}) {
  const { t } = useTranslation('wanderer')
  const cutout = wanderer.imageUrl && cutoutUrl(wanderer.imageUrl)
  // Sans image détourée, la brume et son point d'interrogation suffisent.
  const [missing, setMissing] = useState<string | null>(null)
  const spot = LEVEL_SPOTS[(wanderer.chapter - 1) * 10 + wanderer.index - 1]
  if (!spot) {
    return null
  }
  const at: CSSProperties = {
    left: `${spot[0] * 100}%`,
    top: `${spot[1] * 100}%`,
  }
  return (
    <>
      <Tooltip
        side="bottom"
        content={t('wanderer:eyebrowStage', { stage: wanderer.stageLabel })}
      >
        <button
          type="button"
          onClick={onOpen}
          aria-label={t('wanderer:levelCard.ariaLabel', {
            stage: wanderer.stageLabel,
          })}
          className="peer absolute z-20 h-18 w-18 -translate-x-1/2 -translate-y-[85%] cursor-pointer rounded-full outline-none focus-visible:ring-3 focus-visible:ring-info"
          style={at}
        />
      </Tooltip>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute transition-transform peer-hover:scale-115 peer-focus-visible:scale-115 motion-reduce:transition-none"
        style={at}
      >
        <Mist
          puffs={BEHIND}
          color="color-mix(in oklab, var(--currency-energy-ink), black 40%)"
        />
        {cutout && cutout !== missing && (
          <img
            src={cutout}
            alt=""
            draggable={false}
            onError={() => setMissing(cutout)}
            className="absolute -bottom-0.5 h-15 w-20 max-w-none -translate-x-1/2 object-contain object-bottom [filter:brightness(0)_drop-shadow(0_0_1px_white)_drop-shadow(0_0_3px_var(--currency-energy))_drop-shadow(0_0_6px_var(--currency-energy))]"
          />
        )}
        <span className="absolute -top-[46px] w-10 -translate-x-1/2 text-center font-display text-[24px] leading-none font-extrabold text-white [text-shadow:0_0_8px_var(--currency-energy),0_0_2px_var(--currency-energy)]">
          ?
        </span>
        <Mist puffs={BEFORE} color="var(--currency-energy)" />
      </span>
    </>
  )
}
