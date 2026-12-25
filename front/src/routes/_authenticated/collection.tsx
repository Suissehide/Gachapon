import { createFileRoute } from '@tanstack/react-router'
import { RefreshCw } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import * as z from 'zod/v4-mini'

import type { CardVariant } from '../../api/collection.api.ts'
import { CardViewModal } from '../../components/collection/CardViewModal.tsx'
import {
  RARITY_LABELS,
  RARITY_ORDER,
} from '../../components/collection/CollectionCard.tsx'
import {
  type ArchetypeFilter,
  CollectionFilters,
  type ElementFilter,
  type GroupMode,
  type OwnershipFilter,
  type RarityFilter,
  type SortMode,
} from '../../components/collection/CollectionFilters.tsx'
import {
  CollectionSection,
  computeSectionStats,
} from '../../components/collection/CollectionSection.tsx'
import {
  buildDisplayEntries,
  type DisplayEntry,
  entryKeyFromSearch,
  FINISH_FILTER_VALUES,
  type FinishFilter,
  finishesPerCard,
  flatSortMode,
  matchesFinishFilter,
  ownedFinishCount,
  sortEntries,
} from '../../components/collection/collectionEntries.ts'
import { RecycleAllModal } from '../../components/collection/RecycleAllModal.tsx'
import { RecycleModal } from '../../components/collection/RecycleModal.tsx'
import { ArcadeCard } from '../../components/shared/ArcadeCard.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import { Button } from '../../components/ui/button.tsx'
import {
  CARD_ARCHETYPES,
  ELEMENT_LABELS,
  ELEMENT_ORDER,
} from '../../constants/card.constant.ts'
import { useStoredState } from '../../hooks/useStoredState.ts'
import {
  type UserCard,
  useCards,
  useSetDisplayedFinish,
  useUserCollection,
} from '../../queries/useCollection'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import {
  useEquipmentList,
  useEquipmentSets,
} from '../../queries/useEquipment.ts'
import { useMyDuel } from '../../queries/useMyDuel.ts'
import { useAuthStore } from '../../stores/auth.store'
import {
  aggregateEquipmentBonuses,
  type StatBonuses,
} from '../../utils/cardStats.ts'

export const Route = createFileRoute('/_authenticated/collection')({
  // `card` = clé de l'entrée dont la fiche est ouverte : l'atelier
  // d'équipement y renvoie, et le retour navigateur y ramène.
  validateSearch: z.object({ card: z.optional(z.string()) }),
  component: Collection,
})

function Collection() {
  const { t } = useTranslation('collection')
  const user = useAuthStore((s) => s.user)
  // Cartes verrouillées par un duel en cours : sans équipe, `useMyDuel`
  // n'émet aucune requête de duel et l'ensemble reste vide.
  const { engagedCardIds } = useMyDuel()
  const [group, setGroup] = useStoredState<GroupMode>(
    'collection-filters/group',
    'rarity',
    ['rarity', 'element', 'set', 'none'],
  )
  const [rarity, setRarity] = useStoredState<RarityFilter>(
    'collection-filters/rarity',
    'all',
    ['all', ...RARITY_ORDER],
  )
  const [variant, setVariant] = useStoredState<FinishFilter>(
    'collection-filters/variant',
    'all',
    FINISH_FILTER_VALUES,
  )
  const [element, setElement] = useStoredState<ElementFilter>(
    'collection-filters/element',
    'all',
    ['all', ...ELEMENT_ORDER],
  )
  const [archetype, setArchetype] = useStoredState<ArchetypeFilter>(
    'collection-filters/archetype',
    'all',
    ['all', ...CARD_ARCHETYPES],
  )
  const [ownership, setOwnership] = useStoredState<OwnershipFilter>(
    'collection-filters/ownership',
    'owned',
    ['owned', 'all'],
  )
  const [sort, setSort] = useStoredState<SortMode>(
    'collection-filters/sort',
    'default',
    ['default', 'power', 'level', 'copies', 'rarity', 'name'],
  )
  const [recycleTarget, setRecycleTarget] = useState<UserCard | null>(null)
  const [recycleAllOpen, setRecycleAllOpen] = useState(false)
  // Store just the key so we always re-derive the *fresh* entry from
  // displayEntries. Storing the entry itself would freeze level/palier/quantity
  // at the moment of click — subsequent level-ups / ascensions wouldn't be
  // reflected until the modal is reopened.
  const { card: detailKey } = Route.useSearch()
  const navigate = Route.useNavigate()
  const setDetailKey = useCallback(
    (key: string | null) =>
      navigate({ search: key ? { card: key } : {}, replace: true }),
    [navigate],
  )

  const { data: catalogData } = useCards()
  const { data: userColl } = useUserCollection(user?.id)
  const { data: equipData } = useEquipmentList()
  const { data: setsData } = useEquipmentSets()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()

  const allCards = useMemo(() => catalogData?.cards ?? [], [catalogData?.cards])
  const userCards = useMemo(() => userColl?.cards ?? [], [userColl?.cards])

  // Bonus d'équipement par carte possédée, pour que le tri « Puissance »
  // corresponde à la pastille de la grille et au panneau de détail.
  const equipBonusByCardId = useMemo(() => {
    const items = equipData?.items ?? []
    const map = new Map<string, StatBonuses>()
    for (const uc of userCards) {
      map.set(
        uc.id,
        aggregateEquipmentBonuses(
          items,
          uc.id,
          economy.equip.levelScale,
          setsData?.sets ?? [],
        ),
      )
    }
    return map
  }, [equipData?.items, setsData, userCards, economy.equip.levelScale])

  const displayEntries = useMemo(
    () => buildDisplayEntries(allCards, userCards),
    [allCards, userCards],
  )

  const filteredEntries = useMemo(() => {
    return displayEntries
      .filter((e) => rarity === 'all' || e.card.rarity === rarity)
      .filter((e) => matchesFinishFilter(e, variant))
      .filter((e) => element === 'all' || e.card.element === element)
      .filter((e) => archetype === 'all' || e.card.archetype === archetype)
      .filter((e) => ownership === 'all' || e.isOwned)
  }, [displayEntries, rarity, variant, element, archetype, ownership])

  const collectionStats = useMemo(() => {
    const distinctCards = userCards.length
    const totalOwnedVariants = userCards.reduce(
      (sum, uc) => sum + ownedFinishCount(uc),
      0,
    )
    const totalCards = allCards.length
    const totalPossibleVariants = allCards.reduce(
      (sum, c) => sum + finishesPerCard(c.rarity),
      0,
    )

    return {
      distinctCards,
      totalCards,
      totalOwnedVariants,
      totalPossibleVariants,
    }
  }, [allCards, userCards])

  const sections = useMemo(() => {
    if (group === 'none') {
      const entries = sortEntries(
        filteredEntries,
        flatSortMode(sort),
        economy.card,
        equipBonusByCardId,
      )
      return entries.length === 0
        ? []
        : [
            {
              key: 'all',
              title: t('collection:filters.group.allTitle'),
              entries,
              stats: computeSectionStats(allCards, userCards),
            },
          ]
    }
    if (group === 'rarity') {
      // Most rare → least rare (LEGENDARY first, COMMON last).
      return [...RARITY_ORDER]
        .reverse()
        .map((r) => ({
          key: r,
          title: RARITY_LABELS[r],
          entries: sortEntries(
            filteredEntries.filter((e) => e.card.rarity === r),
            sort,
            economy.card,
            equipBonusByCardId,
          ),
          stats: computeSectionStats(
            allCards.filter((c) => c.rarity === r),
            userCards,
          ),
        }))
        .filter((g) => g.entries.length > 0)
    }
    if (group === 'element') {
      return ELEMENT_ORDER.map((el) => ({
        key: el,
        title: ELEMENT_LABELS[el],
        entries: sortEntries(
          filteredEntries.filter((e) => e.card.element === el),
          sort,
          economy.card,
          equipBonusByCardId,
        ),
        stats: computeSectionStats(
          allCards.filter((c) => c.element === el),
          userCards,
        ),
      })).filter((g) => g.entries.length > 0)
    }
    // group === 'set'
    const order: string[] = []
    const byId = new Map<string, { name: string; entries: DisplayEntry[] }>()
    for (const entry of filteredEntries) {
      const setId = entry.card.set.id
      if (!byId.has(setId)) {
        order.push(setId)
        byId.set(setId, { name: entry.card.set.name, entries: [] })
      }
      byId.get(setId)?.entries.push(entry)
    }
    return order.map((id) => {
      const group = byId.get(id)
      return {
        key: id,
        title: group?.name ?? '',
        entries: sortEntries(
          group?.entries ?? [],
          sort,
          economy.card,
          equipBonusByCardId,
        ),
        stats: computeSectionStats(
          allCards.filter((c) => c.set.id === id),
          userCards,
        ),
      }
    })
  }, [
    group,
    filteredEntries,
    allCards,
    userCards,
    sort,
    economy.card,
    equipBonusByCardId,
    t,
  ])

  const detailTarget = useMemo(
    () =>
      detailKey
        ? (displayEntries.find(
            (e) => e.key === entryKeyFromSearch(detailKey),
          ) ?? null)
        : null,
    [detailKey, displayEntries],
  )

  const { mutate: setDisplayedFinish } = useSetDisplayedFinish()
  const pickFinish = useCallback(
    (uc: UserCard, finish: CardVariant) => {
      if (finish !== uc.displayedFinish) {
        setDisplayedFinish({
          userCardId: uc.id,
          finish,
          previous: uc.displayedFinish,
        })
      }
    },
    [setDisplayedFinish],
  )

  const handleRecycleFromDetail = () => {
    if (detailTarget?.userCard) {
      setRecycleTarget(detailTarget.userCard)
    }
  }

  return (
    <PageShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Gachapon', to: '/play' },
          {
            label: t('collection:page.breadcrumbProfile'),
            to: '/profile/$username',
            params: { username: user?.username ?? '' },
          },
          { label: t('collection:page.breadcrumbCollection') },
        ]}
        title={t('collection:page.title')}
        subtitle={
          <span className="font-mono">
            {t('collection:page.statsCards')}{' '}
            <b className="font-bold text-text">
              {collectionStats.distinctCards}/{collectionStats.totalCards}
            </b>{' '}
            {t('collection:page.statsVariants')}{' '}
            <b className="font-bold text-text">
              {collectionStats.totalOwnedVariants}/
              {collectionStats.totalPossibleVariants}
            </b>
          </span>
        }
      />

      <ArcadeCard>
        <CollectionFilters
          group={group}
          onGroupChange={setGroup}
          rarity={rarity}
          onRarityChange={setRarity}
          variant={variant}
          onVariantChange={setVariant}
          element={element}
          onElementChange={setElement}
          archetype={archetype}
          onArchetypeChange={setArchetype}
          ownership={ownership}
          onOwnershipChange={setOwnership}
          sort={sort}
          onSortChange={setSort}
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRecycleAllOpen(true)}
            >
              <RefreshCw className="h-4 w-4" />
              {t('collection:page.recycleAll')}
            </Button>
          }
        />
      </ArcadeCard>

      {sections.length === 0 ? (
        <ArcadeCard>
          <p className="py-14 text-center font-mono text-sm tracking-[0.04em] text-text-light/60">
            {t('collection:page.noMatch')}
          </p>
        </ArcadeCard>
      ) : (
        sections.map((section) => (
          <CollectionSection
            key={section.key}
            title={section.title}
            entries={section.entries}
            stats={section.stats}
            onDetail={setDetailKey}
            onPickFinish={pickFinish}
            showWishlist
            engagedCardIds={engagedCardIds}
          />
        ))
      )}

      <CardViewModal
        entry={detailTarget}
        onClose={() => setDetailKey(null)}
        onRecycle={handleRecycleFromDetail}
        onPickFinish={pickFinish}
      />
      {recycleTarget && (
        <RecycleModal
          open={!!recycleTarget}
          onOpenChange={(open) => {
            if (!open) {
              setRecycleTarget(null)
            }
          }}
          onRecycled={() => {
            setRecycleTarget(null)
            setDetailKey(null)
          }}
          card={{ ...recycleTarget.card, quantity: recycleTarget.quantity }}
        />
      )}
      <RecycleAllModal
        open={recycleAllOpen}
        onOpenChange={setRecycleAllOpen}
        userCards={userCards}
      />
    </PageShell>
  )
}
