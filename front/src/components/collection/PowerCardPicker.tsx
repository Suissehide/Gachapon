import { Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { UserCard } from '../../constants/card.constant.ts'
import { RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { useCardsByPower } from '../../queries/useEquipment.ts'
import { Button } from '../ui/button.tsx'
import { Input, Select } from '../ui/input.tsx'
import { CollectionCard } from './CollectionCard.tsx'
import {
  ARCHETYPE_FILTER_OPTIONS,
  type ArchetypeFilter,
  ELEMENT_OPTIONS,
  type ElementFilter,
  RARITY_OPTIONS,
  type RarityFilter,
} from './CollectionFilters.tsx'

// Toute la collection en faces de carte complètes fige le mobile, jusqu'au
// crash : on affiche par tranches, les plus puissantes d'abord.
const PAGE_SIZE = 30

type PickerSort = 'power' | 'level' | 'rarity' | 'name'

const RARITY_RANK = new Map(Object.keys(RARITY_LABEL_FR).map((r, i) => [r, i]))

/** Tri d'une liste déjà classée par puissance (tri stable : elle départage). */
function sortCards(cards: UserCard[], sort: PickerSort): UserCard[] {
  if (sort === 'power') {
    return cards
  }
  return [...cards].sort((a, b) => {
    if (sort === 'level') {
      return b.level - a.level
    }
    if (sort === 'rarity') {
      return (
        (RARITY_RANK.get(b.card.rarity) ?? 0) -
        (RARITY_RANK.get(a.card.rarity) ?? 0)
      )
    }
    return a.card.name.localeCompare(b.card.name)
  })
}

/**
 * Grille de choix d'une carte possédée, avec recherche, filtres (rareté,
 * élément, archétype), tri et « Charger plus ». Sert aux fenêtres « Équiper
 * sur… », « Échanger l'équipement avec… » et « Choisir une carte ».
 */
export function PowerCardPicker({
  idPrefix,
  excludeUserCardId,
  onPick,
}: {
  idPrefix: string
  excludeUserCardId?: string
  onPick: (userCardId: string) => void
}) {
  const { t } = useTranslation('collection')
  const [search, setSearch] = useState('')
  const [rarity, setRarity] = useState<RarityFilter>('all')
  const [element, setElement] = useState<ElementFilter>('all')
  const [archetype, setArchetype] = useState<ArchetypeFilter>('all')
  const [sort, setSort] = useState<PickerSort>('power')
  const [limit, setLimit] = useState(PAGE_SIZE)
  const query = search.trim().toLowerCase()
  const cards = sortCards(
    useCardsByPower().filter(
      (uc) =>
        uc.id !== excludeUserCardId &&
        (rarity === 'all' || uc.card.rarity === rarity) &&
        (element === 'all' || uc.card.element === element) &&
        (archetype === 'all' || uc.card.archetype === archetype) &&
        uc.card.name.toLowerCase().includes(query),
    ),
    sort,
  )
  const remaining = cards.length - limit
  const trigger = 'h-9 text-[13px]'
  return (
    <>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,1.5fr)_repeat(4,minmax(0,1fr))]">
        <label
          htmlFor={`${idPrefix}-search`}
          className="col-span-2 flex h-9 items-center gap-2 rounded-md border border-border bg-input px-3 text-text-light focus-within:border-ring md:col-span-1"
        >
          <Search className="h-4 w-4 shrink-0" />
          <Input
            id={`${idPrefix}-search`}
            aria-label={t('collection:cardPicker.searchLabel')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('collection:cardPicker.searchPlaceholder')}
            className="h-auto border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
          />
        </label>
        <Select
          id={`${idPrefix}-rarity`}
          prefix={t('collection:filters.labels.rarity')}
          options={RARITY_OPTIONS}
          value={rarity}
          onValueChange={(v) => setRarity(v as RarityFilter)}
          clearable={false}
          className={trigger}
        />
        <Select
          id={`${idPrefix}-element`}
          prefix={t('collection:filters.labels.element')}
          options={ELEMENT_OPTIONS}
          value={element}
          onValueChange={(v) => setElement(v as ElementFilter)}
          clearable={false}
          className={trigger}
        />
        <Select
          id={`${idPrefix}-archetype`}
          prefix={t('collection:filters.labels.archetype')}
          options={ARCHETYPE_FILTER_OPTIONS}
          value={archetype}
          onValueChange={(v) => setArchetype(v as ArchetypeFilter)}
          clearable={false}
          className={trigger}
        />
        <Select
          id={`${idPrefix}-sort`}
          prefix={t('collection:filters.labels.sort')}
          options={(['power', 'level', 'rarity', 'name'] as const).map((v) => ({
            value: v,
            label: t(`collection:filters.sort.${v}`),
          }))}
          value={sort}
          onValueChange={(v) => setSort(v as PickerSort)}
          clearable={false}
          className={trigger}
        />
      </div>
      {cards.length === 0 && (
        <p className="py-8 text-center text-sm text-text-light">
          {t('collection:cardPicker.empty')}
        </p>
      )}
      <div className="max-h-[60vh] overflow-y-auto p-1.5">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {cards.slice(0, limit).map((uc) => (
            <CollectionCard
              key={uc.id}
              card={uc.card}
              variant={uc.displayedFinish}
              finishes={uc.finishes}
              // Pas de pastille ×N : les doublons n'ont pas de sens ici.
              quantity={1}
              isOwned
              userCardId={uc.id}
              level={uc.level}
              palier={uc.palier}
              entryKey={uc.id}
              onClick={onPick}
            />
          ))}
        </div>
        {remaining > 0 && (
          <Button
            variant="outline"
            className="mt-3 w-full"
            onClick={() => setLimit((l) => l + PAGE_SIZE)}
          >
            {t('collection:cardPicker.loadMore', { count: remaining })}
          </Button>
        )}
      </div>
    </>
  )
}
