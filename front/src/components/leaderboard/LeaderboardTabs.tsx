import { Layers, Swords, Trophy } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { currentLocale } from '../../i18n/index.ts'
import type { LeaderboardTab } from '../../libs/leaderboardFilters.ts'
import { cn, ordinal } from '../../libs/utils'

const TABS: readonly LeaderboardTab[] = ['collectors', 'combat', 'teams']

const ICON: Record<LeaderboardTab, typeof Trophy> = {
  collectors: Trophy,
  combat: Swords,
  teams: Layers,
}

const TITLE_KEY: Record<LeaderboardTab, string> = {
  collectors: 'page.tabTitleCollectors',
  combat: 'page.tabTitleCombat',
  teams: 'page.tabTitleTeams',
}

const COUNT_KEY: Record<LeaderboardTab, string> = {
  collectors: 'page.rankedPlayersCount',
  combat: 'page.rankedCombatantsCount',
  teams: 'page.rankedTeamsCount',
}

type TabInfo = { count: number | null; myRank: number | null }

type Props = {
  active: LeaderboardTab
  onChange: (tab: LeaderboardTab) => void
  info: Record<LeaderboardTab, TabInfo>
}

/**
 * Bandeau d'onglets fin : titre, nombre de classés et MON rang dans chaque
 * classement — de quoi comparer d'un coup d'œil sans ouvrir chaque onglet.
 */
export function LeaderboardTabs({ active, onChange, info }: Props) {
  const { t } = useTranslation('leaderboard')
  const locale = currentLocale()

  return (
    <div
      role="tablist"
      aria-label={t('page.tabsAriaLabel')}
      className="mt-[22px] grid grid-cols-3 gap-2 sm:gap-[10px]"
      onKeyDown={(ev) => {
        if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') {
          return
        }
        const i = TABS.indexOf(active)
        const next =
          ev.key === 'ArrowRight'
            ? TABS[(i + 1) % TABS.length]
            : TABS[(i - 1 + TABS.length) % TABS.length]
        onChange(next)
        ev.preventDefault()
        ev.currentTarget
          .querySelectorAll<HTMLButtonElement>('[role="tab"]')
          [TABS.indexOf(next)]?.focus()
      }}
    >
      {TABS.map((tab) => {
        const Icon = ICON[tab]
        const on = tab === active
        const { count, myRank } = info[tab]
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(tab)}
            className={cn(
              // Sur mobile, les trois onglets tiennent sur une ligne : titre et rang
              // empilés, sans icône ni compteur.
              'flex min-w-0 cursor-pointer flex-col items-start gap-1 rounded-[14px] border-[1.5px] px-2 py-2 text-left transition-[border-color,box-shadow] duration-200 sm:flex-row sm:items-center sm:gap-[11px] sm:px-[14px] sm:py-[10px]',
              on
                ? 'border-[#f5b942] bg-[linear-gradient(135deg,#fffbeb,#fff)] shadow-[0_12px_26px_-16px_rgba(245,158,11,0.5)]'
                : 'border-[rgba(27,23,38,0.07)] bg-white hover:border-[rgba(27,23,38,0.14)]',
            )}
          >
            <span
              className={cn(
                'hidden h-8 w-8 shrink-0 place-items-center rounded-[10px] sm:grid',
                on
                  ? 'bg-[linear-gradient(135deg,#fde68a,#f59e0b)] text-white'
                  : 'bg-[#f6f3ee] text-[rgba(27,23,38,0.5)]',
              )}
            >
              <Icon size={16} />
            </span>
            <span className="w-full min-w-0 sm:w-auto">
              <span className="block truncate font-display text-[11.5px] font-extrabold tracking-tight sm:text-[15px] sm:tracking-normal leading-tight text-[#1b1726]">
                {t(TITLE_KEY[tab])}
              </span>
              <span className="hidden font-mono text-[10.5px] text-[rgba(27,23,38,0.5)] sm:block">
                {count === null
                  ? '…'
                  : `${count} ${t(COUNT_KEY[tab], { count })}`}
              </span>
            </span>
            <span className="flex shrink-0 items-baseline sm:ml-auto gap-[5px] font-mono text-[9px] tracking-[0.12em] text-[rgba(27,23,38,0.45)]">
              {t('tabs.you')}
              <span className="font-display text-[18px] font-extrabold tracking-normal text-[#b45309]">
                {myRank === null ? '—' : ordinal(myRank, locale)}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}
