import { Crown } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import type { PrestigeTier } from '../../constants/leaderboard.constant'
import { cn } from '../../libs/utils'

/** Teinte d'un rang : plus le prestige est haut, plus l'or est profond. */
function tierStyle(rank: number): CSSProperties {
  if (rank === 0) {
    return {
      background: 'linear-gradient(135deg,#f4f2ee,#e7e3dc)',
      color: '#6b6475',
    }
  }
  if (rank === 1) {
    return {
      background: 'linear-gradient(135deg,#fef3c7,#fde68a)',
      color: '#92400e',
    }
  }
  if (rank === 2) {
    return {
      background: 'linear-gradient(135deg,#fde68a,#fbbf24)',
      color: '#5b3a00',
    }
  }
  if (rank === 3) {
    return {
      background: 'linear-gradient(135deg,#fcd34d,#f59e0b)',
      color: '#3b2300',
    }
  }
  return {
    background: 'linear-gradient(135deg,#fbbf24,#d97706)',
    color: '#fff',
  }
}

type Props = {
  tiers: PrestigeTier[]
  /** Rang de prestige filtré ; `null` = tout le classement. */
  selected: number | null
  onSelect: (prestigeRank: number | null) => void
  /** Mon rang de prestige, pour marquer « toi » ; `null` si je ne suis pas classé. */
  myTier: number | null
}

/**
 * Combien de classés à chaque rang de prestige, en une barre : chaque segment
 * est large comme son effectif. Un clic filtre la liste sur ce rang, un
 * second clic (ou « Tous ») revient au classement complet.
 */
export function PrestigeDistribution({
  tiers,
  selected,
  onSelect,
  myTier,
}: Props) {
  const { t } = useTranslation('leaderboard')
  const total = tiers.reduce((n, tier) => n + tier.count, 0)
  if (tiers.length === 0) {
    return null
  }

  return (
    <div className="mt-3 rounded-[16px] border border-[rgba(27,23,38,0.07)] bg-white px-[14px] pt-3 pb-[14px]">
      <div className="mb-[10px] flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.18em] text-[rgba(27,23,38,0.55)] uppercase">
        <span>{t('distribution.title')}</span>
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-pressed={selected === null}
          className={cn(
            'shrink-0 cursor-pointer whitespace-nowrap rounded-full px-[9px] py-1 font-bold tracking-[0.12em] uppercase transition-colors',
            selected === null
              ? 'bg-[#1b1726] text-white'
              : 'text-[rgba(27,23,38,0.5)] hover:text-[#1b1726]',
          )}
        >
          {t('distribution.all', { count: total })}
        </button>
      </div>
      {/* `overflow-x-auto` rogne aussi en hauteur : la marge intérieure laisse
          la place à l'anneau du segment choisi (4 px), à son survol et à la
          pastille « toi » ; la marge négative garde l'alignement. */}
      <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pt-2.5 pb-1">
        {tiers.map((tier) => {
          const on = selected === tier.prestigeRank
          const label =
            tier.prestigeRank === 0
              ? t('distribution.none')
              : t('distribution.tier', { rank: tier.prestigeRank })
          return (
            <button
              key={tier.prestigeRank}
              type="button"
              aria-pressed={on}
              aria-label={t('distribution.segmentAria', {
                label,
                count: tier.count,
              })}
              onClick={() => onSelect(on ? null : tier.prestigeRank)}
              style={{ ...tierStyle(tier.prestigeRank), flexGrow: tier.count }}
              className={cn(
                'relative flex h-[50px] cursor-pointer min-w-[58px] basis-0 flex-col items-start justify-center rounded-[10px] px-[10px] transition-[opacity,transform,box-shadow] duration-200 hover:-translate-y-[2px] motion-reduce:transform-none',
                on && 'shadow-[0_0_0_2px_#fff,0_0_0_4px_#1b1726]',
                selected !== null && !on && 'opacity-35',
              )}
            >
              <span className="inline-flex items-center gap-[3px] text-[11px] font-bold opacity-85">
                {tier.prestigeRank === 0 ? (
                  t('distribution.noneShort')
                ) : (
                  <>
                    <Crown size={12} strokeWidth={2.4} />
                    {tier.prestigeRank}
                  </>
                )}
              </span>
              <span className="font-display text-[19px] font-extrabold leading-none tabular-nums">
                {tier.count}
              </span>
              {myTier === tier.prestigeRank && (
                <span className="absolute -top-2 right-1.5 rounded-full bg-[#1b1726] px-1.5 py-[2px] font-mono text-[8.5px] tracking-[0.1em] text-[#fde68a]">
                  {t('tabs.you')}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
