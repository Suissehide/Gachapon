import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { TcgCardFace } from '../../shared/tcg-card/TcgCardFace.tsx'
import type { Fighter } from './replay.ts'

function Portrait({ fighter }: { fighter: Fighter }) {
  return (
    <TcgCardFace
      rarity={fighter.rarity}
      name={fighter.name}
      setName=""
      imageUrl={fighter.imageUrl}
      isOwned
      compact
      showName={false}
      level={fighter.level}
      element={fighter.element}
    />
  )
}

/** Les cartes du joueur au bas de la scène : vie, bouclier et jauge du sort. */
export function TeamBar({
  fighters,
  casting,
}: {
  fighters: Fighter[]
  casting: Fighter | null
}) {
  return (
    <ul className="pointer-events-none absolute inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 flex justify-center gap-1.5 sm:gap-2.5">
      {fighters.map((f) => {
        const scale = Math.max(f.maxHp, f.hp + f.shield)
        const ready = f.alive && f.energy >= 100
        return (
          <li
            key={f.id}
            aria-label={f.name}
            className={cn(
              'w-12 transition-[transform,opacity,filter] duration-300 sm:w-16',
              casting?.id === f.id && '-translate-y-3 scale-110',
              !f.alive && 'opacity-50 grayscale',
            )}
          >
            <div
              className={cn(
                'relative aspect-[2/3] rounded-lg transition-shadow duration-300',
                ready &&
                  'shadow-[0_0_0_2px_var(--primary),0_0_18px_2px_var(--primary)]',
              )}
            >
              <Portrait fighter={f} />
            </div>
            <div className="mt-1 flex flex-col gap-px rounded-[5px] bg-foreground p-[2px]">
              <div className="flex h-[6px] overflow-hidden rounded-[3px] bg-white/15">
                <div
                  className="h-full bg-emerald-400 transition-[width] duration-300"
                  style={{ width: `${(f.hp / scale) * 100}%` }}
                />
                <div
                  className="h-full bg-white/80 transition-[width] duration-300"
                  style={{ width: `${(f.shield / scale) * 100}%` }}
                />
              </div>
              <div className="h-[4px] overflow-hidden rounded-[2px] bg-white/15">
                <div
                  className={cn(
                    'h-full bg-primary transition-[width] duration-300',
                    ready && 'bg-white',
                  )}
                  style={{ width: `${f.alive ? f.energy : 0}%` }}
                />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/**
 * Un sort part : une bande à la couleur de l'élément traverse l'écran depuis
 * le camp du lanceur, avec sa carte et le nom du sort.
 */
export function SpellCutIn({ fighter }: { fighter: Fighter | null }) {
  // Le dernier lanceur reste affiché pendant la sortie de la bande.
  const last = useRef(fighter)
  const run = useRef(0)
  if (fighter && fighter !== last.current) {
    run.current += 1
  }
  if (fighter) {
    last.current = fighter
  }
  const shown = last.current
  if (!shown) {
    return null
  }
  const enemy = shown.side === 'B'
  const color = shown.element ? ELEMENT_COLOR[shown.element] : 'var(--primary)'
  return (
    <div
      aria-live="polite"
      className={cn(
        'pointer-events-none absolute inset-x-0 top-[16%] z-40 transition-opacity duration-200',
        !fighter && 'opacity-0',
      )}
    >
      <div
        // Une nouvelle clé par sort : l'entrée rejoue même si le lanceur est le même.
        key={run.current}
        className={cn(
          'relative flex h-20 items-center gap-3 px-4 sm:h-28 sm:gap-6 sm:px-12',
          enemy && 'flex-row-reverse text-right',
        )}
      >
        <div
          className={cn(
            'absolute inset-0 -skew-y-2 animate-[spellBandIn_0.28s_cubic-bezier(0.2,0.9,0.2,1)_both]',
            enemy ? 'origin-right' : 'origin-left',
          )}
          style={{
            background: `linear-gradient(${enemy ? '270deg' : '90deg'}, ${color}, color-mix(in srgb, ${color} 35%, var(--foreground)) 45%, transparent)`,
          }}
        />
        <div
          className="relative w-16 shrink-0 animate-[spellSlideIn_0.32s_cubic-bezier(0.2,0.9,0.2,1)_both] drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)] sm:w-28"
          style={{
            ['--spell-dx' as string]: enemy ? '80px' : '-80px',
            rotate: enemy ? '4deg' : '-4deg',
          }}
        >
          <div className="relative aspect-[2/3]">
            <Portrait fighter={shown} />
          </div>
        </div>
        <div
          className="relative min-w-0 animate-[spellSlideIn_0.36s_0.06s_cubic-bezier(0.2,0.9,0.2,1)_both]"
          style={{ ['--spell-dx' as string]: enemy ? '40px' : '-40px' }}
        >
          <div className="font-display text-2xl leading-none font-extrabold text-white italic [text-shadow:0_3px_0_rgba(0,0,0,0.35)] sm:text-5xl">
            {shown.spellName || shown.name}
          </div>
          {shown.spellName && (
            <div className="mt-1 text-xs font-semibold text-white/80 sm:text-base">
              {shown.name}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** L'ouverture d'un combat : joue une fois, puis s'efface d'elle-même. */
export function BattleIntro() {
  const { t } = useTranslation('combat')
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-50 flex animate-[battleIntroVeil_1.3s_ease-out_both] flex-col items-center justify-center gap-2 bg-foreground/60 sm:gap-4"
    >
      <span className="h-[3px] w-[min(70%,36rem)] animate-[battleIntroRule_1.3s_ease-out_both] bg-primary" />
      <span className="animate-[battleIntroText_1.3s_cubic-bezier(0.2,0.9,0.2,1)_both] font-display text-5xl font-extrabold text-white italic [text-shadow:0_4px_0_var(--primary)] sm:text-8xl">
        {t('grid.begin')}
      </span>
      <span className="h-[3px] w-[min(70%,36rem)] animate-[battleIntroRule_1.3s_ease-out_both] bg-primary" />
    </div>
  )
}
