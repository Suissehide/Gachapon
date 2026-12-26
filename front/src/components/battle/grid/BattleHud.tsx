import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

import { ELEMENT_COLOR } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { TcgCardFace } from '../../shared/tcg-card/TcgCardFace.tsx'
import type { Fighter, Unit } from './replay.ts'
import { stackedBars } from './sceneMath.ts'

function Portrait({ fighter }: { fighter: Unit }) {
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
      badges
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
 * Un sort part : un ruban à la couleur de l'élément entre depuis le bord du
 * lanceur, avec sa carte et le nom du sort. Il tient dans le coin que le plateau
 * en losange laisse libre, pour ne jamais cacher la cible.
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
        'pointer-events-none absolute z-40 w-[78%] transition-opacity duration-200 sm:w-[46%]',
        enemy ? 'right-0 bottom-[24%] sm:bottom-[20%]' : 'top-[9%] left-0',
        !fighter && 'opacity-0',
      )}
    >
      <div
        // Une nouvelle clé par sort : l'entrée rejoue même si le lanceur est le même.
        key={run.current}
        className={cn(
          'relative flex h-16 items-center gap-3 px-3 sm:h-24 sm:gap-5 sm:px-8',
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
          className="relative w-16 shrink-0 animate-[spellSlideIn_0.32s_cubic-bezier(0.2,0.9,0.2,1)_both] drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)] sm:w-24"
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
          <div className="font-display text-2xl leading-none font-extrabold text-white italic [text-shadow:0_3px_0_rgba(0,0,0,0.35)] sm:text-4xl">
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

/** Un camp qui entre : sa bande inclinée et ses cartes, depuis son bord. */
function IntroSide({ units, enemy }: { units: Unit[]; enemy: boolean }) {
  return (
    <div
      className={cn(
        'absolute flex h-[24%] w-[78%] items-center sm:w-[58%]',
        enemy
          ? 'right-0 bottom-[17%] justify-start pl-[9%] animate-[battleIntroSideB_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]'
          : 'top-[17%] left-0 justify-end pr-[9%] animate-[battleIntroSideA_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]',
      )}
    >
      <div
        className={cn(
          'absolute inset-0 -skew-y-6',
          enemy
            ? 'origin-right bg-linear-to-l from-rose-500 to-rose-500/0'
            : 'origin-left bg-linear-to-r from-emerald-500 to-emerald-500/0',
        )}
      />
      <div
        className={cn('relative flex gap-1.5 sm:gap-3', enemy && '-mt-[10%]')}
      >
        {units.map((u, i) => (
          <div
            key={u.id}
            className="relative aspect-[2/3] w-11 drop-shadow-[0_8px_14px_rgba(0,0,0,0.55)] sm:w-20"
            style={{ rotate: `${(i - (units.length - 1) / 2) * 3}deg` }}
          >
            <Portrait fighter={u} />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * L'ouverture d'un combat : les deux équipes entrent chacune de son bord,
 * un éclair les sépare, le cri tombe au centre, puis tout se retire. Joue
 * une fois et s'efface de lui-même.
 */
export function BattleIntro({
  allies,
  enemies,
}: {
  allies: Unit[]
  enemies: Unit[]
}) {
  const { t } = useTranslation('combat')
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-50 overflow-hidden bg-foreground/65 animate-[battleIntroVeil_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]"
    >
      <IntroSide units={allies} enemy={false} />
      <IntroSide units={enemies} enemy />
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="absolute h-1.5 w-[140%] -rotate-6 bg-white shadow-[0_0_30px_8px_var(--primary)] animate-[battleIntroFlash_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]" />
        <span className="absolute aspect-square w-[min(120vw,56rem)] rounded-full border-[6px] border-white/80 animate-[battleIntroRing_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]" />
        <span className="relative px-4 font-display text-5xl whitespace-nowrap leading-none font-extrabold text-white italic [text-shadow:0_5px_0_var(--primary),0_11px_0_rgba(0,0,0,0.4)] sm:text-9xl animate-[battleIntroText_1.7s_cubic-bezier(0.2,0.9,0.2,1)_both]">
          {t('grid.begin')}
        </span>
      </div>
    </div>
  )
}

/** Une couleur par barre : deux barres voisines ne se confondent jamais. */
const BAR_COLORS = ['#ef4444', '#f97316', '#eab308', '#a855f7', '#3b82f6']

/**
 * La vie d'un boss à grosse réserve, en barres empilées : celle qu'on entame
 * par-dessus la couleur de la suivante, le nombre restant à droite.
 */
export function BossHpBar({
  name,
  hp,
  segment,
}: {
  name: string
  hp: number
  segment: number
}) {
  const { bars, fill } = stackedBars(hp, segment)
  const color = (n: number) => BAR_COLORS[n % BAR_COLORS.length]
  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 z-40 mx-auto w-[min(28rem,calc(100%-1.5rem))]">
      <div className="mb-1 truncate text-center font-display text-sm font-extrabold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
        {name}
      </div>
      <div className="flex items-center gap-2">
        <div
          className="relative h-3.5 flex-1 overflow-hidden rounded-full border border-white/70 shadow-[0_2px_6px_rgba(27,23,38,0.35)]"
          style={{
            backgroundColor:
              bars > 1 ? color(bars - 1) : 'rgba(27, 23, 38, 0.6)',
          }}
        >
          <div
            className="h-full transition-[width] duration-300"
            style={{ width: `${fill * 100}%`, backgroundColor: color(bars) }}
          />
        </div>
        <span className="min-w-10 text-right font-display text-base font-extrabold text-white tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
          ×{bars}
        </span>
      </div>
    </div>
  )
}
