import { Check, Crown, Lock, Swords } from 'lucide-react'

import { cn } from '../../libs/utils.ts'
import { MiniBoard } from './MiniBoard.tsx'

export type PinState = 'cleared' | 'current' | 'wanderer' | 'locked'

const LOOK: Record<PinState, { card: string; arrow: string; board: string }> = {
  cleared: { card: 'bg-card text-text', arrow: 'bg-card', board: '' },
  current: {
    card: 'bg-primary text-white',
    arrow: 'bg-primary',
    board: 'bg-card',
  },
  wanderer: {
    card: 'bg-currency-energy text-white',
    arrow: 'bg-currency-energy',
    board: 'bg-card',
  },
  locked: {
    card: 'bg-card/80 text-text-light',
    arrow: 'bg-card/80',
    board: 'opacity-60 grayscale',
  },
}
const ICON = {
  cleared: Check,
  current: Swords,
  wanderer: Swords,
  locked: Lock,
} as const

/**
 * L'étiquette d'un combat, plantée sur sa case d'une scène 3D : son plateau
 * (ou le portrait du monstre) et son numéro.
 */
export function MapPin({
  state,
  spot,
  label,
  isBoss = false,
  boardId,
  imageUrl,
  name,
  onOpen,
}: {
  state: PinState
  /** Pointe de l'étiquette, dans le conteneur positionné. */
  spot: { x: number; y: number }
  label: string | number
  isBoss?: boolean
  boardId: string
  imageUrl?: string | null
  /** Tout ce que l'étiquette montre, pour un lecteur d'écran. */
  name: string
  onOpen: () => void
}) {
  const locked = state === 'locked'
  const look = LOOK[state]
  const boss = isBoss && state !== 'wanderer'
  const Icon = boss ? Crown : ICON[state]
  return (
    <li
      className="absolute -translate-x-1/2 -translate-y-full"
      // Un combat plus bas à l'écran est devant.
      style={{ left: spot.x, top: spot.y, zIndex: Math.round(spot.y) }}
    >
      <button
        type="button"
        onClick={onOpen}
        disabled={locked}
        aria-label={name}
        aria-current={state === 'current' ? 'step' : undefined}
        className={cn(
          'group flex flex-col items-center transition-transform outline-none motion-reduce:transition-none',
          locked
            ? 'cursor-not-allowed'
            : 'cursor-pointer hover:-translate-y-1.5 focus-visible:-translate-y-1.5',
        )}
      >
        <span
          className={cn(
            'relative flex flex-col gap-1 rounded-2xl px-2 pt-1.5 pb-2 shadow-[0_5px_9px_rgba(27,23,38,0.32)] group-focus-visible:ring-3 group-focus-visible:ring-info',
            look.card,
          )}
        >
          {(state === 'current' || state === 'wanderer') && (
            <span
              className={cn(
                'absolute inset-0 -z-10 animate-ping rounded-2xl opacity-50 [animation-duration:2.2s] motion-reduce:animate-none',
                look.arrow,
              )}
            />
          )}
          <span
            className={cn(
              'grid h-9 w-15 place-items-center overflow-hidden rounded-[10px] sm:h-12 sm:w-20',
              look.board,
            )}
          >
            {imageUrl ? (
              <img
                src={imageUrl}
                alt=""
                className="h-full w-full object-cover object-top"
              />
            ) : (
              <MiniBoard boardId={boardId} className="h-full w-full" />
            )}
          </span>
          <span className="flex items-center justify-center gap-1 font-display text-[13px] leading-none font-extrabold sm:text-sm">
            {label}
            <Icon
              className={cn(
                'h-3.5 w-3.5',
                state === 'cleared' && (boss ? 'text-warning' : 'text-success'),
              )}
              strokeWidth={2.75}
            />
          </span>
        </span>
        <span
          className={cn(
            '-mt-px h-2 w-3.5 [clip-path:polygon(0_0,100%_0,50%_100%)]',
            look.arrow,
          )}
        />
      </button>
    </li>
  )
}
