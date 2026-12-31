import { createFileRoute } from '@tanstack/react-router'
import type { TFunction } from 'i18next'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CombatRow } from '../../components/leaderboard/CombatRow'
import { LeaderboardTabs } from '../../components/leaderboard/LeaderboardTabs'
import { LeaderRow } from '../../components/leaderboard/LeaderRow'
import { PrestigeDistribution } from '../../components/leaderboard/PrestigeDistribution'
import { YouBar } from '../../components/leaderboard/YouBar'
import { FoilAvatar } from '../../components/profile/arcade/FoilAvatar'
import { PrestigeBadge } from '../../components/profile/PrestigeBadge'
import { PageHeader } from '../../components/shared/PageHeader'
import { PageShell } from '../../components/shared/PageShell'
import { Pagination } from '../../components/ui/pagination.tsx'
import {
  type CollectorEntry,
  type CombatEntry,
  type LeaderboardResponse,
  type TeamEntry,
  tierWindow,
} from '../../constants/leaderboard.constant'
import { currentLocale } from '../../i18n/index.ts'
import {
  type LeaderboardFilters,
  type LeaderboardTab,
  readLeaderboardFilters,
  type TieredTab,
  writeLeaderboardFilters,
} from '../../libs/leaderboardFilters.ts'
import { cn, ordinal } from '../../libs/utils.ts'
import {
  useCollectorsLeaderboard,
  useCombatLeaderboard,
  useTeamsLeaderboard,
} from '../../queries/useLeaderboard'
import { useAuthStore } from '../../stores/auth.store'

export const Route = createFileRoute('/_authenticated/leaderboard')({
  component: LeaderboardPage,
})

const TAB_TITLE_KEY: Record<LeaderboardTab, string> = {
  collectors: 'page.tabTitleCollectors',
  combat: 'page.tabTitleCombat',
  teams: 'page.tabTitleTeams',
}

const HEAD_RIGHT_KEY: Record<LeaderboardTab, string> = {
  collectors: 'page.headRightCollectorsByPrestige',
  combat: 'page.headRightCombatByPrestige',
  teams: 'page.headRightTeams',
}

const isTiered = (tab: LeaderboardTab): tab is TieredTab => tab !== 'teams'

type AnyEntry = CollectorEntry | CombatEntry | TeamEntry

/** Mon entrée dans une réponse : sur la page, ou à part si je n'y suis pas. */
function findMine<E extends AnyEntry>(
  data: LeaderboardResponse<E> | undefined,
  isMe: (e: E) => boolean,
): E | null {
  if (!data) {
    return null
  }
  return data.currentUserEntry ?? data.entries.find(isMe) ?? null
}

/** « 7 · Prestige 1 », « 11–20 sur 47 Collectionneurs » ou « 7 Équipes ». */
function listHeadLabel(
  t: TFunction<'leaderboard'>,
  v: {
    tab: LeaderboardTab
    tier: number | null
    totalCount: number
    pageSize: number
    rangeFrom: number
    rangeTo: number
  },
): string {
  const tabTitle = t(TAB_TITLE_KEY[v.tab])
  if (v.tier !== null) {
    return t('page.tierHeader', {
      count: v.totalCount,
      tier:
        v.tier === 0
          ? t('distribution.none')
          : t('distribution.tier', { rank: v.tier }),
    })
  }
  if (v.totalCount > v.pageSize && v.rangeTo >= v.rangeFrom) {
    return t('page.entriesRangeHeader', {
      from: v.rangeFrom,
      to: v.rangeTo,
      total: v.totalCount,
      tabTitle,
    })
  }
  return t('page.entriesCountHeader', { count: v.totalCount, tabTitle })
}

/** Pastille « ta position » à droite du titre, pour l'onglet affiché. */
function MyPositionPill({
  rank,
  total,
  name,
  prestigeRank,
}: {
  rank: number
  total: number
  name: string
  prestigeRank: number | null
}) {
  const { t } = useTranslation('leaderboard')
  return (
    <div className="flex items-center gap-3 rounded-[16px] border-[1.5px] border-[#fcd34d] bg-white py-2 max-sm:hidden pr-[14px] pl-2 shadow-[0_12px_26px_-16px_rgba(245,158,11,0.5)]">
      <FoilAvatar initials={name.slice(0, 1).toUpperCase()} size={34} />
      <div>
        <span className="block font-mono text-[9px] tracking-[0.16em] text-[rgba(27,23,38,0.5)]">
          {t('scopeCard.yourPosition')}
        </span>
        <span className="font-display text-[22px] font-extrabold leading-none text-[#b45309]">
          {ordinal(rank, currentLocale())}{' '}
          <span className="font-mono text-[11px] font-semibold text-[rgba(27,23,38,0.5)]">
            {t('page.outOf', { total })}
          </span>
        </span>
      </div>
      {prestigeRank !== null && <PrestigeBadge rank={prestigeRank} />}
    </div>
  )
}

/** Onglet, filtre de prestige (mémorisés) et page de chaque onglet. */
function useLeaderboardView() {
  // Onglet et filtre de prestige : retrouvés d'une visite à l'autre.
  const [filters, setFilters] = useState<LeaderboardFilters>(
    readLeaderboardFilters,
  )
  useEffect(() => writeLeaderboardFilters(filters), [filters])
  const activeTab = filters.tab
  const tierOf = (tab: LeaderboardTab) =>
    isTiered(tab) ? filters.tiers[tab] : null

  const [pages, setPages] = useState<Record<LeaderboardTab, number>>({
    collectors: 1,
    combat: 1,
    teams: 1,
  })
  const setPage = (page: number) =>
    setPages((prev) => ({ ...prev, [activeTab]: page }))
  const setTab = (tab: LeaderboardTab) =>
    setFilters((prev) => ({ ...prev, tab }))
  // Changer de rang de prestige ramène en tête de liste : la page 3 d'un
  // filtre n'a rien à voir avec la page 3 d'un autre.
  const setTier = (tier: number | null) => {
    if (!isTiered(activeTab)) {
      return
    }
    setFilters((prev) => ({
      ...prev,
      tiers: { ...prev.tiers, [activeTab]: tier },
    }))
    setPages((prev) => ({ ...prev, [activeTab]: 1 }))
  }
  return { filters, activeTab, tierOf, pages, setPage, setTab, setTier }
}

type Queries = ReturnType<typeof useLeaderboardQueries>

/** Les lignes de l'onglet affiché, typées par mode. */
function ActiveRows({
  tab,
  list,
  isMe,
}: {
  tab: LeaderboardTab
  list: Queries['list']
  isMe: Queries['isMe']
}) {
  return (
    <>
      {/* Split rendering by mode for type-safe LeaderRow (discriminated union) */}
      {tab === 'collectors' &&
        list.collectors.data?.entries.map((e) => (
          <LeaderRow
            key={e.user.id}
            mode="collectors"
            entry={e}
            isMe={isMe(e)}
          />
        ))}
      {tab === 'combat' &&
        list.combat.data?.entries.map((e) => (
          <CombatRow key={e.user.id} entry={e} isMe={isMe(e)} />
        ))}
      {tab === 'teams' &&
        list.teams.data?.entries.map((e) => (
          <LeaderRow key={e.team.id} mode="teams" entry={e} isMe={isMe(e)} />
        ))}
    </>
  )
}

/** La barre « toi » de l'onglet affiché, typée par mode. */
function ActiveYouBar({
  tab,
  list,
  full,
  total,
  onJump,
}: {
  tab: LeaderboardTab
  list: Queries['list']
  full: Queries['full']
  total: number
  onJump: (rank: number) => void
}) {
  return (
    <>
      {/* Split rendering by mode for type-safe YouBar (discriminated union).
          `currentUserEntry` n'est rempli que si je ne suis PAS sur la page
          affichée — ni filtré sur un autre rang de prestige que le mien. */}
      {tab === 'collectors' && list.collectors.data?.currentUserEntry && (
        <YouBar
          mode="collectors"
          entry={list.collectors.data.currentUserEntry}
          entries={list.collectors.data.entries}
          total={full.collectors.data?.totalCount ?? total}
          onJump={onJump}
          byPrestige
        />
      )}
      {tab === 'combat' && list.combat.data?.currentUserEntry && (
        <YouBar
          mode="combat"
          entry={list.combat.data.currentUserEntry}
          entries={list.combat.data.entries}
          total={full.combat.data?.totalCount ?? total}
          onJump={onJump}
          byPrestige
        />
      )}
      {tab === 'teams' && list.teams.data?.currentUserEntry && (
        <YouBar
          mode="teams"
          entry={list.teams.data.currentUserEntry}
          entries={list.teams.data.entries}
          total={total}
          onJump={onJump}
        />
      )}
    </>
  )
}

/**
 * Les requêtes de la page : la page 1 du classement COMPLET de chaque onglet
 * (mon rang dans le bandeau, la répartition), et la liste de chaque onglet.
 */
function useLeaderboardQueries(
  filters: LeaderboardFilters,
  pages: Record<LeaderboardTab, number>,
) {
  const me = useAuthStore((s) => s.user)
  // Page 1 du classement COMPLET de chaque onglet : mon rang dans le bandeau,
  // la répartition par prestige. Toujours « prestige d'abord ».
  const collectorsQ = useCollectorsLeaderboard(1, 'prestige')
  const combatQ = useCombatLeaderboard(1, 'prestige')
  const teamsQ = useTeamsLeaderboard()
  // La liste, elle, suit la page et le filtre de son onglet — et partage le
  // cache de la page 1 tant qu'on n'a ni bougé ni filtré.
  const collectorsPageQ = useCollectorsLeaderboard(
    pages.collectors,
    'prestige',
    filters.tiers.collectors,
  )
  const combatPageQ = useCombatLeaderboard(
    pages.combat,
    'prestige',
    filters.tiers.combat,
  )
  const teamsPageQ = useTeamsLeaderboard(pages.teams)

  const isMe = (entry: AnyEntry) => {
    if (!me) {
      return false
    }
    if ('team' in entry) {
      return entry.team.id === teamsQ.data?.currentUserTeamId
    }
    return entry.user.id === me.id
  }

  const mine = {
    collectors: findMine(collectorsQ.data, isMe),
    combat: findMine(combatQ.data, isMe),
    teams: findMine(teamsQ.data, isMe),
  }
  const tabInfo = {
    collectors: {
      count: collectorsQ.data?.totalCount ?? null,
      myRank: mine.collectors?.rank ?? null,
    },
    combat: {
      count: combatQ.data?.totalCount ?? null,
      myRank: mine.combat?.rank ?? null,
    },
    teams: {
      count: teamsQ.data?.totalCount ?? null,
      myRank: mine.teams?.rank ?? null,
    },
  }
  return {
    full: { collectors: collectorsQ, combat: combatQ, teams: teamsQ },
    list: {
      collectors: collectorsPageQ,
      combat: combatPageQ,
      teams: teamsPageQ,
    },
    isMe,
    mine,
    tabInfo,
  }
}

/** Ma position dans l'onglet affiché, à droite du titre — rien si non classé. */
function HeaderPosition({
  mine,
  total,
}: {
  mine: AnyEntry | null
  total: number
}) {
  if (!mine || total === 0) {
    return null
  }
  return (
    <MyPositionPill
      rank={mine.rank}
      total={total}
      name={'team' in mine ? mine.team.name : mine.user.username}
      prestigeRank={'user' in mine ? mine.user.prestigeRank : null}
    />
  )
}

function LeaderboardPage() {
  const { t } = useTranslation('leaderboard')
  const { filters, activeTab, tierOf, pages, setPage, setTab, setTier } =
    useLeaderboardView()
  const { full, list, isMe, mine, tabInfo } = useLeaderboardQueries(
    filters,
    pages,
  )

  const fullData = full[activeTab].data as
    | LeaderboardResponse<AnyEntry>
    | undefined
  const activePageQ = list[activeTab]
  const activeData = activePageQ.data as
    | LeaderboardResponse<AnyEntry>
    | undefined
  const activeLoading = activePageQ.isLoading

  const tier = tierOf(activeTab)
  const tiers = activeData?.prestigeTiers ?? fullData?.prestigeTiers ?? []
  // Un filtre mémorisé sur un rang qui n'existe plus (ou plus pour cet
  // onglet) : on revient au classement complet plutôt qu'à une liste vide.
  const tierExists = tier === null || tiers.some((x) => x.prestigeRank === tier)
  const tiersKnown = activeData?.prestigeTiers !== undefined
  // biome-ignore lint/correctness/useExhaustiveDependencies: setTier ne change qu'avec l'onglet, déjà suivi
  useEffect(() => {
    if (tiersKnown && !tierExists) {
      setTier(null)
    }
  }, [tiersKnown, tierExists, activeTab])

  const page = pages[activeTab]
  const totalCount = activeData?.totalCount ?? 0
  const pageSize = activeData?.pageSize ?? 1
  const pageCount = Math.ceil(totalCount / pageSize)
  // Filtré, les rangs restent ceux du classement complet : la page où tombe
  // un rang se compte depuis le début de la tranche.
  const above = tier === null ? 0 : tierWindow(tiers, tier).above
  const rangeFrom = above + (page - 1) * pageSize + 1
  const rangeTo = rangeFrom + (activeData?.entries.length ?? 0) - 1
  const jumpToRank = (rank: number) =>
    setPage(Math.ceil((rank - above) / pageSize))

  const myActive = mine[activeTab]
  const myTier =
    myActive && 'user' in myActive ? myActive.user.prestigeRank : null

  return (
    <PageShell>
      <PageHeader
        title={t('page.title')}
        eyebrow={t('page.eyebrow')}
        right={
          <HeaderPosition mine={myActive} total={fullData?.totalCount ?? 0} />
        }
      />

      <LeaderboardTabs active={activeTab} onChange={setTab} info={tabInfo} />

      {isTiered(activeTab) && (
        <PrestigeDistribution
          tiers={tiers}
          selected={tierExists ? tier : null}
          onSelect={setTier}
          myTier={myTier}
        />
      )}

      <div
        className={cn(
          // Sous la répartition par prestige, l'encart sépare déjà : moins d'air.
          isTiered(activeTab) ? 'mt-4' : 'mt-[26px]',
          'mx-1 mb-3 flex items-center justify-between gap-3 font-mono text-[10px] tracking-[0.18em] text-[rgba(27,23,38,0.55)]',
        )}
      >
        <span className="uppercase">
          {listHeadLabel(t, {
            tab: activeTab,
            tier,
            totalCount,
            pageSize,
            rangeFrom,
            rangeTo,
          })}
        </span>
        <span className="text-right opacity-[0.55]">
          {t(HEAD_RIGHT_KEY[activeTab])}
        </span>
      </div>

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
            {t('page.emptyState')}
          </div>
        )}
        <ActiveRows tab={activeTab} list={list} isMe={isMe} />
      </div>

      <Pagination
        className="mt-5"
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
      />

      <ActiveYouBar
        tab={activeTab}
        list={list}
        full={full}
        total={totalCount}
        onJump={jumpToRank}
      />
    </PageShell>
  )
}
