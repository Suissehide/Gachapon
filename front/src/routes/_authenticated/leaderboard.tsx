import { createFileRoute } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { LeaderRow } from '../../components/leaderboard/LeaderRow'
import { ScopeCard } from '../../components/leaderboard/ScopeCard'
import { YouBar } from '../../components/leaderboard/YouBar'
import { PageHeader } from '../../components/shared/PageHeader'
import { PageShell } from '../../components/shared/PageShell'
import { Pagination } from '../../components/ui/pagination.tsx'
import { SegmentedControl } from '../../components/ui/segmentedControl.tsx'
import type {
  CollectorEntry,
  CombatEntry,
  LeaderboardResponse,
  LeaderboardSort,
  PrestigeEntry,
  TeamEntry,
} from '../../constants/leaderboard.constant'
import { currentLocale } from '../../i18n/index.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import {
  useCollectorsLeaderboard,
  useCombatLeaderboard,
  usePrestigeLeaderboard,
  useTeamsLeaderboard,
} from '../../queries/useLeaderboard'
import { useAuthStore } from '../../stores/auth.store'

export const Route = createFileRoute('/_authenticated/leaderboard')({
  component: LeaderboardPage,
})

type Tab = 'collectors' | 'teams' | 'combat' | 'prestige'
const TABS: Tab[] = ['collectors', 'teams', 'combat', 'prestige']

const HEAD_RIGHT_KEY: Record<Tab, string> = {
  collectors: 'page.headRightCollectors',
  teams: 'page.headRightTeams',
  combat: 'page.headRightCombat',
  prestige: 'page.headRightPrestige',
}

/** Onglets qui se trient aussi par prestige. */
type SortableTab = 'collectors' | 'combat'
const isSortable = (tab: Tab): tab is SortableTab =>
  tab === 'collectors' || tab === 'combat'

const HEAD_RIGHT_PRESTIGE_KEY: Record<SortableTab, string> = {
  collectors: 'page.headRightCollectorsByPrestige',
  combat: 'page.headRightCombatByPrestige',
}

function headRightKey(tab: Tab, sorts: Record<SortableTab, LeaderboardSort>) {
  return isSortable(tab) && sorts[tab] === 'prestige'
    ? HEAD_RIGHT_PRESTIGE_KEY[tab]
    : HEAD_RIGHT_KEY[tab]
}

/** Bascule « collection / progression » ↔ « prestige d'abord ». */
function SortToolbar({
  tab,
  value,
  onChange,
}: {
  tab: SortableTab
  value: LeaderboardSort
  onChange: (sort: LeaderboardSort) => void
}) {
  const { t } = useTranslation('leaderboard')
  return (
    <div className="mx-1 mb-3 flex items-center gap-3">
      <span className="font-mono text-[10px] tracking-[0.18em] text-[rgba(27,23,38,0.55)] uppercase">
        {t('page.sortLabel')}
      </span>
      <SegmentedControl<LeaderboardSort>
        value={value}
        onChange={onChange}
        options={[
          {
            value: 'progress',
            label: t(
              tab === 'collectors'
                ? 'page.sortProgressCollectors'
                : 'page.sortProgressCombat',
            ),
          },
          { value: 'prestige', label: t('page.sortPrestige') },
        ]}
      />
    </div>
  )
}

const COUNT_LABEL_KEY: Record<Tab, string> = {
  collectors: 'page.rankedPlayersCount',
  teams: 'page.rankedTeamsCount',
  combat: 'page.rankedCombatantsCount',
  prestige: 'page.rankedPrestigeCount',
}

const TAB_TITLE_KEY: Record<Tab, string> = {
  collectors: 'page.tabTitleCollectors',
  teams: 'page.tabTitleTeams',
  combat: 'page.tabTitleCombat',
  prestige: 'page.tabTitlePrestige',
}

function totalKnown<E>(data: LeaderboardResponse<E> | undefined): number {
  return data?.totalCount ?? 0
}

/** Où se situe la page affichée dans le classement complet. */
function pageWindow(
  data: LeaderboardResponse<unknown> | undefined,
  page: number,
) {
  const totalCount = data?.totalCount ?? 0
  const pageSize = data?.pageSize ?? 1
  const rangeFrom = (page - 1) * pageSize + 1
  const rangeTo = rangeFrom + (data?.entries.length ?? 0) - 1
  return {
    totalCount,
    pageSize,
    pageCount: Math.ceil(totalCount / pageSize),
    rangeFrom,
    rangeTo,
    // « 11–20 sur 47 » seulement quand il y a vraiment plusieurs pages ;
    // sinon « 7 collectionneurs » dit déjà tout.
    showRange: totalCount > pageSize && rangeTo >= rangeFrom,
  }
}

function prestigeScope(
  q: {
    data: LeaderboardResponse<PrestigeEntry> | undefined
    isLoading: boolean
  },
  meId: string | undefined,
  t: TFunction<'leaderboard'>,
) {
  const first = q.data?.entries[0]
  const mine =
    q.data?.currentUserEntry ?? q.data?.entries.find((x) => x.user.id === meId)
  return {
    data: q.data,
    loading: q.isLoading,
    leader: first
      ? {
          name: first.user.username,
          metric: t('page.leaderMetricPrestige', { rank: first.prestigeRank }),
        }
      : null,
    mine: q.data
      ? {
          rank: mine?.rank ?? null,
          sub: mine
            ? t('page.mineSubPrestige', { rank: mine.prestigeRank })
            : t('page.noRankYetPrestige'),
        }
      : null,
  }
}

function LeaderboardPage() {
  const { t } = useTranslation('leaderboard')
  const locale = currentLocale()
  const [activeTab, setActiveTab] = useState<Tab>('collectors')
  const tabTitle = (mode: Tab) => t(TAB_TITLE_KEY[mode])
  const countLabelFor = (mode: Tab, count: number) =>
    t(COUNT_LABEL_KEY[mode], { count })
  const me = useAuthStore((s) => s.user)
  // Les cartes du haut (leader, ma position) lisent TOUJOURS la page 1 :
  // le leader, c'est la première ligne de la première page, pas de celle
  // qu'on feuillette. La liste, elle, suit la page de son onglet — et
  // partage le cache de la page 1 tant qu'on n'a pas bougé.
  const [sorts, setSorts] = useState<Record<SortableTab, LeaderboardSort>>({
    collectors: 'progress',
    combat: 'progress',
  })
  const collectorsQ = useCollectorsLeaderboard(1, sorts.collectors)
  const teamsQ = useTeamsLeaderboard()
  const combatQ = useCombatLeaderboard(1, sorts.combat)
  const prestigeQ = usePrestigeLeaderboard()
  const [pages, setPages] = useState<Record<Tab, number>>({
    collectors: 1,
    teams: 1,
    combat: 1,
    prestige: 1,
  })
  const setPage = (page: number) =>
    setPages((prev) => ({ ...prev, [activeTab]: page }))
  // Changer d'ordre ramène en tête : la page 3 d'un tri n'a rien à voir
  // avec la page 3 de l'autre.
  const setSort = (tab: SortableTab, sort: LeaderboardSort) => {
    setSorts((prev) => ({ ...prev, [tab]: sort }))
    setPages((prev) => ({ ...prev, [tab]: 1 }))
  }
  const collectorsPageQ = useCollectorsLeaderboard(
    pages.collectors,
    sorts.collectors,
  )
  const teamsPageQ = useTeamsLeaderboard(pages.teams)
  const combatPageQ = useCombatLeaderboard(pages.combat, sorts.combat)
  const prestigePageQ = usePrestigeLeaderboard(pages.prestige)

  const scopes = useMemo(
    () => ({
      collectors: {
        data: collectorsQ.data,
        loading: collectorsQ.isLoading,
        leader: collectorsQ.data?.entries[0]
          ? {
              name: collectorsQ.data.entries[0].user.username,
              metric: t('page.leaderMetricCollection', {
                pct: collectorsQ.data.entries[0].cardPercentage,
              }),
            }
          : null,
        mine: collectorsQ.data
          ? {
              rank:
                collectorsQ.data.currentUserEntry?.rank ??
                collectorsQ.data.entries.find((e) => e.user.id === me?.id)
                  ?.rank ??
                null,
              sub: (() => {
                const e =
                  collectorsQ.data?.currentUserEntry ??
                  collectorsQ.data?.entries.find((x) => x.user.id === me?.id)
                if (!e) {
                  return t('page.noRankYetCollectors')
                }
                return t('page.mineSubCollectors', {
                  total: totalKnown(collectorsQ.data),
                  pct: e.cardPercentage,
                })
              })(),
            }
          : null,
      },
      teams: {
        data: teamsQ.data,
        loading: teamsQ.isLoading,
        leader: teamsQ.data?.entries[0]
          ? {
              name: teamsQ.data.entries[0].team.name,
              metric: t('page.leaderMetricCollection', {
                pct: teamsQ.data.entries[0].cardPercentage,
              }),
            }
          : null,
        mine: teamsQ.data
          ? (() => {
              const myTeamId = teamsQ.data?.currentUserTeamId ?? null
              const inTop = myTeamId
                ? teamsQ.data?.entries.find((e) => e.team.id === myTeamId)
                : undefined
              const mineEntry = inTop ?? teamsQ.data?.currentUserEntry
              return {
                rank: mineEntry?.rank ?? null,
                sub: mineEntry
                  ? t('page.mineSubTeams', {
                      teamName: mineEntry.team.name,
                      count: mineEntry.team.memberCount,
                    })
                  : t('page.noTeamYet'),
              }
            })()
          : null,
      },
      combat: {
        data: combatQ.data,
        loading: combatQ.isLoading,
        leader: combatQ.data?.entries[0]
          ? {
              name: combatQ.data.entries[0].user.username,
              metric: t('page.leaderMetricCombat', {
                palier: combatQ.data.entries[0].palier,
                power: formatNumber(
                  combatQ.data.entries[0].combatPower,
                  locale,
                ),
              }),
            }
          : null,
        mine: combatQ.data
          ? (() => {
              const e =
                combatQ.data?.currentUserEntry ??
                combatQ.data?.entries.find((x) => x.user.id === me?.id)
              return {
                rank: e?.rank ?? null,
                sub: e
                  ? t('page.mineSubCombat', {
                      palier: e.palier,
                      power: formatNumber(e.combatPower, locale),
                    })
                  : t('page.noRankYetCombat'),
              }
            })()
          : null,
      },
      prestige: prestigeScope(
        { data: prestigeQ.data, isLoading: prestigeQ.isLoading },
        me?.id,
        t,
      ),
    }),
    [
      collectorsQ.data,
      collectorsQ.isLoading,
      teamsQ.data,
      teamsQ.isLoading,
      combatQ.data,
      combatQ.isLoading,
      prestigeQ.data,
      prestigeQ.isLoading,
      me?.id,
      locale,
      t,
    ],
  )

  const activePageQ = {
    collectors: collectorsPageQ,
    teams: teamsPageQ,
    combat: combatPageQ,
    prestige: prestigePageQ,
  }[activeTab]
  const activeData = activePageQ.data as
    | LeaderboardResponse<unknown>
    | undefined
  const activeLoading = activePageQ.isLoading

  const page = pages[activeTab]
  const { totalCount, pageSize, pageCount, rangeFrom, rangeTo, showRange } =
    pageWindow(activeData, page)
  // « Y aller » de la barre « toi » : ouvre la page où tombe mon rang.
  const jumpToRank = (rank: number) => setPage(Math.ceil(rank / pageSize))

  const isMe = (
    entry: CollectorEntry | TeamEntry | CombatEntry | PrestigeEntry,
  ) => {
    if (!me) {
      return false
    }
    if ('team' in entry) {
      return entry.team.id === teamsQ.data?.currentUserTeamId
    }
    return entry.user.id === me.id
  }

  return (
    <PageShell>
      <PageHeader title={t('page.title')} eyebrow={t('page.eyebrow')} />

      <div
        role="tablist"
        aria-label={t('page.tabsAriaLabel')}
        className="grid grid-cols-1 gap-[14px] md:grid-cols-2 xl:grid-cols-4"
        onKeyDown={(ev) => {
          if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') {
            return
          }
          const order = TABS
          const i = order.indexOf(activeTab)
          const next =
            ev.key === 'ArrowRight'
              ? order[(i + 1) % order.length]
              : order[(i - 1 + order.length) % order.length]
          setActiveTab(next)
          ev.preventDefault()
          // Move focus to the newly active tab button for screen-reader users.
          const target = (
            ev.currentTarget as HTMLElement
          ).querySelectorAll<HTMLButtonElement>('[role="tab"]')[
            order.indexOf(next)
          ]
          target?.focus()
        }}
      >
        {TABS.map((mode) => {
          const s = scopes[mode]
          return (
            <ScopeCard
              key={mode}
              mode={mode}
              active={activeTab === mode}
              onSelect={() => setActiveTab(mode)}
              title={tabTitle(mode)}
              count={
                s.data ? totalKnown(s.data as LeaderboardResponse<unknown>) : 0
              }
              countLabel={countLabelFor(
                mode,
                s.data ? totalKnown(s.data as LeaderboardResponse<unknown>) : 0,
              )}
              leaderName={s.leader?.name ?? null}
              leaderMetric={s.leader?.metric ?? null}
              mineRank={s.mine?.rank ?? null}
              mineSub={s.mine?.sub ?? ''}
              mineIsTop={s.mine?.rank === 1}
              isLoading={s.loading || !s.data}
            />
          )
        })}
      </div>

      <div className="mx-1 mt-[26px] mb-3 flex items-center justify-between font-mono text-[10px] tracking-[0.18em] text-[rgba(27,23,38,0.55)]">
        <span className="uppercase">
          {showRange
            ? t('page.entriesRangeHeader', {
                from: rangeFrom,
                to: rangeTo,
                total: totalCount,
                tabTitle: tabTitle(activeTab),
              })
            : t('page.entriesCountHeader', {
                count: totalCount,
                tabTitle: tabTitle(activeTab),
              })}
        </span>
        <span className="opacity-[0.55]">
          {t(headRightKey(activeTab, sorts))}
        </span>
      </div>

      {isSortable(activeTab) && (
        <SortToolbar
          tab={activeTab}
          value={sorts[activeTab]}
          onChange={(sort) => setSort(activeTab, sort)}
        />
      )}

      <div
        className={cn(
          'flex flex-col gap-[10px] transition-opacity',
          activePageQ.isPlaceholderData && 'opacity-60',
        )}
      >
        {activeLoading && !activeData && (
          <div className="flex h-32 items-center justify-center text-sm text-[rgba(27,23,38,0.5)]">
            {t('page.loading')}
          </div>
        )}
        {activeData?.totalCount === 0 && !activeLoading && (
          <div className="rounded-[16px] border border-[rgba(27,23,38,0.06)] bg-white p-10 text-center text-sm text-[rgba(27,23,38,0.5)]">
            {t(
              activeTab === 'prestige'
                ? 'page.emptyStatePrestige'
                : 'page.emptyState',
            )}
          </div>
        )}

        {/* Split rendering by mode for type-safe LeaderRow (discriminated union) */}
        {activeTab === 'collectors' &&
          collectorsPageQ.data?.entries.map((e) => (
            <LeaderRow
              key={e.user.id}
              mode="collectors"
              entry={e}
              isMe={isMe(e)}
            />
          ))}
        {activeTab === 'teams' &&
          teamsPageQ.data?.entries.map((e) => (
            <LeaderRow key={e.team.id} mode="teams" entry={e} isMe={isMe(e)} />
          ))}
        {activeTab === 'combat' &&
          combatPageQ.data?.entries.map((e) => (
            <LeaderRow key={e.user.id} mode="combat" entry={e} isMe={isMe(e)} />
          ))}
        {activeTab === 'prestige' &&
          prestigePageQ.data?.entries.map((e) => (
            <LeaderRow
              key={e.user.id}
              mode="prestige"
              entry={e}
              isMe={isMe(e)}
            />
          ))}
      </div>

      <Pagination
        className="mt-5"
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
      />

      {/* Split rendering by mode for type-safe YouBar (discriminated union).
          `currentUserEntry` n'est rempli que si je ne suis PAS sur la page
          affichée : la barre suit donc la page, pas seulement le top. */}
      {activeTab === 'collectors' && collectorsPageQ.data?.currentUserEntry && (
        <YouBar
          mode="collectors"
          entry={collectorsPageQ.data.currentUserEntry}
          entries={collectorsPageQ.data.entries}
          total={totalKnown(collectorsPageQ.data)}
          onJump={jumpToRank}
          byPrestige={sorts.collectors === 'prestige'}
        />
      )}
      {activeTab === 'teams' && teamsPageQ.data?.currentUserEntry && (
        <YouBar
          mode="teams"
          entry={teamsPageQ.data.currentUserEntry}
          entries={teamsPageQ.data.entries}
          total={totalKnown(teamsPageQ.data)}
          onJump={jumpToRank}
        />
      )}
      {activeTab === 'combat' && combatPageQ.data?.currentUserEntry && (
        <YouBar
          mode="combat"
          entry={combatPageQ.data.currentUserEntry}
          entries={combatPageQ.data.entries}
          total={totalKnown(combatPageQ.data)}
          onJump={jumpToRank}
          byPrestige={sorts.combat === 'prestige'}
        />
      )}
    </PageShell>
  )
}
