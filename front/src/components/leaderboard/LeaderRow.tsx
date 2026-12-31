import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type {
  CollectorEntry,
  PrestigeEntry,
  TeamEntry,
} from '../../constants/leaderboard.constant'
import { currentLocale } from '../../i18n/index.ts'
import { cn, formatNumber } from '../../libs/utils'
import { ProgressBar } from './ProgressBar'
import { leaderRowSurface, RowIdentity } from './RowIdentity'

type Props =
  | { mode: 'collectors'; entry: CollectorEntry; isMe: boolean }
  | { mode: 'teams'; entry: TeamEntry; isMe: boolean }
  | { mode: 'prestige'; entry: PrestigeEntry; isMe: boolean }

const fmt = (n: number) => formatNumber(n, currentLocale())

/** Barres de progression de la ligne ; le classement Prestige n'en a pas. */
function LeaderBars({ mode, entry }: Props) {
  const { t } = useTranslation('leaderboard')
  if (mode === 'prestige') {
    return null
  }
  return (
    <div className="grid grid-cols-2 gap-[18px]">
      <ProgressBar
        variant="cards"
        value={entry.cardPercentage}
        label={t('leaderRow.cardsLabel')}
        displayValue={`${entry.cardPercentage}%`}
      />
      <ProgressBar
        variant="variants"
        value={entry.variantPercentage}
        label={t('leaderRow.variantsLabel')}
        displayValue={`${entry.variantPercentage}%`}
      />
    </div>
  )
}

export function LeaderRow(props: Props) {
  const { t } = useTranslation('leaderboard')
  const { mode, entry, isMe } = props
  const rowClasses = cn(
    leaderRowSurface(isMe),
    // 4-col grid on desktop, stacked on small screens. La dernière colonne est
    // de largeur fixe : les barres tombent au même endroit à chaque ligne.
    'grid items-center gap-x-5 gap-y-3 p-4 sm:p-[16px_22px]',
    'grid-cols-[48px_1fr] sm:grid-cols-[48px_minmax(190px,1.1fr)_2fr_auto] lg:grid-cols-[48px_minmax(190px,1.1fr)_2fr_150px]',
    'hover:-translate-y-[1px] motion-reduce:transform-none',
    'cursor-pointer no-underline',
  )

  const inner = (
    <>
      <RowIdentity {...props} />

      {/* Bars — span full width on mobile (col 2), normal on sm+ (col 3) */}
      <div className="col-span-2 sm:col-span-1">
        <LeaderBars {...props} />
      </div>

      {/* Side metric */}
      <div className="col-span-2 flex min-w-[96px] flex-col items-end gap-[2px] text-right sm:col-span-1">
        {mode === 'collectors' && (
          <>
            <span className="font-display text-[26px] font-extrabold leading-none tabular-nums text-[#1b1726]">
              {fmt(entry.pulls)}
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[rgba(27,23,38,0.5)]">
              {t('leaderRow.pullsLabel')}
            </span>
            {entry.user.prestigeRank > 0 && (
              <span className="font-mono text-[10px] font-bold tracking-[0.04em] text-[#d97706]">
                {t('leaderRow.pullsThisPrestige', {
                  value: fmt(entry.pullsThisPrestige),
                })}
              </span>
            )}
          </>
        )}
        {mode === 'teams' && (
          <>
            <span className="font-display text-[26px] font-extrabold leading-none tabular-nums text-[#1b1726]">
              {fmt(entry.pullsTotal)}
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[rgba(27,23,38,0.5)]">
              {t('leaderRow.totalPullsLabel')}
            </span>
          </>
        )}
        {mode === 'prestige' && (
          <>
            <span className="font-display text-[26px] font-extrabold leading-none tabular-nums text-[#1b1726]">
              {fmt(entry.prestigeRank)}
            </span>
            <span className="font-mono text-[9px] tracking-[0.12em] text-[rgba(27,23,38,0.5)]">
              {t('leaderRow.prestigeRankLabel')}
            </span>
          </>
        )}
      </div>
    </>
  )

  if (mode === 'teams') {
    return (
      <Link
        to="/team/$id"
        params={{ id: entry.team.id }}
        className={rowClasses}
      >
        {inner}
      </Link>
    )
  }
  return (
    <Link
      to="/profile/$username"
      params={{ username: entry.user.username }}
      className={rowClasses}
    >
      {inner}
    </Link>
  )
}
