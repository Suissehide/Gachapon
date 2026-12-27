import type React from 'react'
import { useTranslation } from 'react-i18next'

import type { Card } from '../../api/collection.api.ts'
import {
  ARCHETYPE_ICONS,
  archetypeName,
} from '../../constants/archetypes.constant.ts'
import {
  CARD_ARCHETYPES,
  type CardArchetype,
  type CardElement,
  ELEMENT_COLOR,
  ELEMENT_LABELS,
  ELEMENT_ORDER,
} from '../../constants/card.constant.ts'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import i18n from '../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../libs/rarity.ts'
import { FilterSheet } from '../ui/filterSheet.tsx'
import { Select } from '../ui/input.tsx'
import { Label } from '../ui/label.tsx'
import { SegmentedControl } from '../ui/segmentedControl.tsx'
import { RARITY_ORDER } from './CollectionCard.tsx'
import type { FinishFilter } from './collectionEntries.ts'

type Rarity = Card['rarity']
export type RarityFilter = Rarity | 'all'
export type ElementFilter = CardElement | 'all'
export type ArchetypeFilter = CardArchetype | 'all'
export type GroupMode = 'rarity' | 'set' | 'element' | 'none'
export type OwnershipFilter = 'all' | 'owned'
export type SortMode =
  | 'default'
  | 'power'
  | 'level'
  | 'copies'
  | 'rarity'
  | 'name'

const GROUP_OPTIONS = [
  // Toutes les cartes dans une seule grille : le tri s'applique à l'ensemble.
  { value: 'none' as const, label: i18n.t('collection:filters.group.none') },
  {
    value: 'rarity' as const,
    label: i18n.t('collection:filters.group.rarity'),
  },
  {
    value: 'element' as const,
    label: i18n.t('collection:filters.group.element'),
  },
  { value: 'set' as const, label: i18n.t('collection:filters.group.set') },
]

export const ELEMENT_OPTIONS = [
  { value: 'all', label: i18n.t('collection:filters.allMasculine') },
  ...ELEMENT_ORDER.map((el) => ({
    value: el,
    label: ELEMENT_LABELS[el],
    icon: <RarityDot color={ELEMENT_COLOR[el]} />,
  })),
]

export const ARCHETYPE_FILTER_OPTIONS = [
  { value: 'all', label: i18n.t('collection:filters.allMasculine') },
  ...CARD_ARCHETYPES.map((archetype) => {
    const Icon = ARCHETYPE_ICONS[archetype]
    return {
      value: archetype,
      label: archetypeName(archetype),
      icon: <Icon className="h-3.5 w-3.5 text-text-light" />,
    }
  }),
]

const VARIANT_OPTIONS = [
  { value: 'all', label: i18n.t('collection:filters.allMasculine') },
  {
    value: 'BRILLIANT',
    label: i18n.t('collection:filters.variant.brilliant'),
    icon: <Swatch kind="dore" />,
  },
  {
    value: 'HOLOGRAPHIC',
    label: i18n.t('collection:filters.variant.holographic'),
    icon: <Swatch kind="holo" />,
  },
  { value: 'missing', label: i18n.t('collection:filters.variant.missing') },
]

const OWNERSHIP_OPTIONS = [
  {
    value: 'owned' as const,
    label: i18n.t('collection:filters.ownership.owned'),
  },
  { value: 'all' as const, label: i18n.t('collection:filters.ownership.all') },
]

// Copie locale de `RARITY_OPTIONS` (constants/card.constant.ts) : ces options
// qualifient une RARETÉ, donc accord au féminin — `common:rarity.*`
// (« Commune », « Peu commune »), comme la constante partagée corrigée en
// tâche 6, et non `common:cardRarity.*` (masculin) qu'elle lisait avant.
export const RARITY_OPTIONS = [
  { value: 'all', label: i18n.t('collection:filters.allFeminine') },
  ...RARITY_ORDER.map((r) => ({
    value: r,
    label: i18n.t(`common:rarity.${r.toLowerCase()}`),
    icon: <RarityDot color={RARITY_COLOR_VAR[r]} />,
  })),
]

const SORT_OPTIONS = [
  { value: 'default', label: i18n.t('collection:filters.sort.default') },
  { value: 'power', label: i18n.t('collection:filters.sort.power') },
  { value: 'level', label: i18n.t('collection:filters.sort.level') },
  { value: 'copies', label: i18n.t('collection:filters.sort.copies') },
  { value: 'rarity', label: i18n.t('collection:filters.sort.rarity') },
  { value: 'name', label: i18n.t('collection:filters.sort.name') },
]

interface Props {
  group: GroupMode
  onGroupChange: (mode: GroupMode) => void
  rarity: RarityFilter
  onRarityChange: (r: RarityFilter) => void
  variant: FinishFilter
  onVariantChange: (v: FinishFilter) => void
  element: ElementFilter
  onElementChange: (e: ElementFilter) => void
  archetype: ArchetypeFilter
  onArchetypeChange: (a: ArchetypeFilter) => void
  ownership: OwnershipFilter
  onOwnershipChange: (o: OwnershipFilter) => void
  sort: SortMode
  onSortChange: (s: SortMode) => void
  /** Action poussée en haut à droite, sur la ligne des onglets. */
  action?: React.ReactNode
}

export function CollectionFilters({
  group,
  onGroupChange,
  rarity,
  onRarityChange,
  variant,
  onVariantChange,
  element,
  onElementChange,
  archetype,
  onArchetypeChange,
  ownership,
  onOwnershipChange,
  sort,
  onSortChange,
  action,
}: Props) {
  const { t } = useTranslation('collection')
  const isPhone = useMediaQuery('(max-width: 639px)')
  const activeCount = [rarity, variant, element, archetype].filter(
    (v) => v !== 'all',
  ).length
  const reset = () => {
    onRarityChange('all')
    onVariantChange('all')
    onElementChange('all')
    onArchetypeChange('all')
  }

  const grouping = (
    <SegmentedControl
      options={GROUP_OPTIONS}
      value={group}
      onChange={onGroupChange}
      className="flex w-full sm:inline-flex sm:w-auto"
      optionClassName="flex-auto whitespace-nowrap px-1.5 max-sm:h-10 sm:flex-none sm:px-3"
    />
  )
  const selects = (
    <div className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap sm:gap-x-4">
      <FilterField
        id="filter-rarity"
        label={t('collection:filters.labels.rarity')}
      >
        <Select
          id="filter-rarity"
          options={RARITY_OPTIONS}
          value={rarity}
          onValueChange={(v) => onRarityChange(v as RarityFilter)}
          clearable={false}
        />
      </FilterField>
      <FilterField
        id="filter-variant"
        label={t('collection:filters.labels.variant')}
      >
        <Select
          id="filter-variant"
          options={VARIANT_OPTIONS}
          value={variant}
          onValueChange={(v) => onVariantChange(v as FinishFilter)}
          clearable={false}
        />
      </FilterField>
      <FilterField
        id="filter-element"
        label={t('collection:filters.labels.element')}
      >
        <Select
          id="filter-element"
          options={ELEMENT_OPTIONS}
          value={element}
          onValueChange={(v) => onElementChange(v as ElementFilter)}
          clearable={false}
        />
      </FilterField>
      <FilterField
        id="filter-archetype"
        label={t('collection:filters.labels.archetype')}
      >
        <Select
          id="filter-archetype"
          options={ARCHETYPE_FILTER_OPTIONS}
          value={archetype}
          onValueChange={(v) => onArchetypeChange(v as ArchetypeFilter)}
          clearable={false}
        />
      </FilterField>
      <FilterField id="filter-sort" label={t('collection:filters.labels.sort')}>
        <Select
          id="filter-sort"
          options={SORT_OPTIONS}
          value={sort}
          onValueChange={(v) => onSortChange(v as SortMode)}
          clearable={false}
        />
      </FilterField>
    </div>
  )

  // Au téléphone, une seule ligne : les cartes arrivent tout de suite.
  if (isPhone) {
    return (
      <div className="flex items-center justify-between gap-2">
        <SegmentedControl
          options={OWNERSHIP_OPTIONS}
          value={ownership}
          onChange={onOwnershipChange}
          optionClassName="h-9 whitespace-nowrap px-2.5"
        />
        <FilterSheet activeCount={activeCount} onReset={reset}>
          {grouping}
          {selects}
          {action}
        </FilterSheet>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <SegmentedControl
          options={OWNERSHIP_OPTIONS}
          value={ownership}
          onChange={onOwnershipChange}
          optionClassName="whitespace-nowrap"
        />
        <Divider />
        {grouping}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {selects}
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────────────────

export function FilterField({
  id,
  label,
  children,
}: {
  id: string
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 sm:w-40">
      <Label htmlFor={id} className="text-xs text-text-light">
        {label}
      </Label>
      {children}
    </div>
  )
}

function Divider() {
  return (
    <span
      aria-hidden
      className="hidden h-7 w-px bg-[rgba(27,23,38,0.12)] sm:block"
    />
  )
}

function Swatch({ kind }: { kind: 'holo' | 'dore' }) {
  const bg = kind === 'holo' ? 'var(--finish-holo)' : 'var(--finish-brilliant)'
  return (
    <span
      aria-hidden
      className="inline-block h-3 w-3 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6),0_0_0_1px_rgba(27,23,38,0.08)]"
      style={{ background: bg }}
    />
  )
}

export function RarityDot({ color }: { color: string }) {
  return (
    <span
      aria-hidden
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,0.1)]"
      style={{ background: color }}
    />
  )
}
