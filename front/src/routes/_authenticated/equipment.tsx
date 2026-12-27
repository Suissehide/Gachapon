import { createFileRoute } from '@tanstack/react-router'
import {
  AlertTriangle,
  ChevronsUp,
  CircleHelp,
  Coins,
  Loader2,
  Search,
  ShieldOff,
  Sword,
  X,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Trans, useTranslation } from 'react-i18next'

import type {
  EquipmentDrop,
  EquipmentInstance,
  EquipmentRarity,
  EquipmentSetKey,
  EquipmentSlot,
  SubstatKey,
} from '../../api/equipment.api'
import {
  FilterField,
  RarityDot,
} from '../../components/collection/CollectionFilters.tsx'
import { SLOT_ICONS } from '../../components/collection/EquipmentSlotsPanel.tsx'
import { PowerCardPicker } from '../../components/collection/PowerCardPicker.tsx'
import {
  bonusLabel,
  SUBSTAT_ORDER,
  substatMatches,
} from '../../components/collection/workshop/workshopShared.ts'
import { EquipmentDropCard } from '../../components/equipment/EquipmentDropCard.tsx'
import { EquipmentTile } from '../../components/equipment/EquipmentTile.tsx'
import { SetBonusGuide } from '../../components/equipment/SetBonusGuide.tsx'
import { PageHeader } from '../../components/shared/PageHeader.tsx'
import { PageShell } from '../../components/shared/PageShell.tsx'
import {
  ActionBar,
  ActionBarDangerButton,
} from '../../components/ui/actionBar.tsx'
import { Button } from '../../components/ui/button.tsx'
import { FilterSheet } from '../../components/ui/filterSheet.tsx'
import { Checkbox, Input, Select } from '../../components/ui/input.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../components/ui/popup.tsx'
import { SelectMulti } from '../../components/ui/selectMulti.tsx'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { useProgressiveCount } from '../../hooks/useProgressiveCount.ts'
import { useStoredState } from '../../hooks/useStoredState.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { RARITY_COLOR_VAR, RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import {
  useEquipItem,
  useEquipmentList,
  useEquipmentSets,
  useSalvageGold,
  useSalvageItems,
  useUnequipItem,
  useUpgradeItem,
} from '../../queries/useEquipment.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
import { formatBonusKey, statColorVar } from '../../utils/cardStats.ts'

// Options de rareté — mêmes libellés et mêmes pastilles que la page
// Collection, dont on réutilise RARITY_LABEL_FR et RARITY_COLOR_VAR plutôt
// que d'en recopier une seconde table.
// Du moins au plus rare — sert au filtre comme au tri, d'où l'ordre unique.
const RARITY_ORDER: EquipmentRarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
]
const RARITY_RANK = new Map(RARITY_ORDER.map((r, i) => [r, i]))

const RARITY_FILTER_OPTIONS = RARITY_ORDER.map((r) => ({
  value: r,
  label: RARITY_LABEL_FR[r] ?? r,
  icon: <RarityDot color={RARITY_COLOR_VAR[r] ?? ''} />,
}))

export const Route = createFileRoute('/_authenticated/equipment')({
  component: EquipmentPage,
})

const SLOT_LABELS: Record<EquipmentSlot, string> = {
  WEAPON: i18n.t('equipment:slots.weapon'),
  ARMOR: i18n.t('equipment:slots.armor'),
  RING: i18n.t('equipment:slots.ring'),
  AMULET: i18n.t('equipment:slots.amulet'),
  GLOVES: i18n.t('equipment:slots.gloves'),
  BOOTS: i18n.t('equipment:slots.boots'),
  BELT: i18n.t('equipment:slots.belt'),
}
// Ordre d'affichage du filtre de slot, dérivé de SLOT_LABELS plutôt que
// recopié : une seule liste des 7 slots dans ce fichier.
const SLOT_FILTER_OPTIONS = (
  Object.entries(SLOT_LABELS) as [EquipmentSlot, string][]
).map(([value, label]) => ({ value, label }))
const SLOT_RANK = new Map(
  SLOT_FILTER_OPTIONS.map((o, i) => [o.value, i] as const),
)

// Stats principales possibles, dans l'ordre d'affichage du filtre : chaque
// stat plate suivie de sa version en pourcentage, puis les stats de stuff.
// Miroir des pools de SLOT_MAIN_STATS (back/prisma/seed/equipment.ts) — la
// vitesse n'existe qu'en plat, le vol de vie n'est jamais une principale.
// Les libellés passent par formatBonusKey, comme sur la fiche de pièce, pour
// qu'un renommage de stat n'ait pas deux endroits à corriger.
const MAIN_STAT_ORDER: SubstatKey[] = [
  'atkFlat',
  'atkPct',
  'hpFlat',
  'hpPct',
  'defFlat',
  'defPct',
  'spdFlat',
  'critRatePct',
  'critDmgPct',
  'armorPenPct',
]
const MAIN_STAT_FILTER_OPTIONS = MAIN_STAT_ORDER.map((key) => ({
  value: key,
  label: formatBonusKey(key),
}))

// Mêmes libellés et mêmes pastilles que le filtre de l'atelier d'une carte.
const SUBSTAT_FILTER_OPTIONS = SUBSTAT_ORDER.map((key) => ({
  value: key,
  label: bonusLabel(key),
  icon: <RarityDot color={statColorVar(key)} />,
}))

// Tri de l'inventaire, sur le modèle de la page Collection : un Select
// « Tri » dont le choix est persisté. Par défaut rareté puis niveau — ce
// qu'on cherche presque toujours ; `default` garde l'ordre du serveur
// (plus récentes d'abord).
// Seuils du raccourci de sélection « niveau inférieur à N ».
const LEVEL_PICK_THRESHOLDS = [3, 6, 9, 12] as const

/** Tuiles ajoutées à chaque tranche : de quoi remplir un grand écran. */
const TILES_PER_STEP = 120

type SortMode = 'default' | 'rarity' | 'level' | 'slot' | 'set' | 'name'

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'default', label: i18n.t('equipment:sort.default') },
  { value: 'rarity', label: i18n.t('equipment:sort.rarity') },
  { value: 'level', label: i18n.t('equipment:sort.level') },
  { value: 'slot', label: i18n.t('equipment:sort.slot') },
  { value: 'set', label: i18n.t('equipment:sort.set') },
  { value: 'name', label: i18n.t('equipment:sort.name') },
]
const SORT_VALUES = SORT_OPTIONS.map((o) => o.value)

const byRarityDesc = (a: EquipmentInstance, b: EquipmentInstance) =>
  (RARITY_RANK.get(b.rarity) ?? -1) - (RARITY_RANK.get(a.rarity) ?? -1)

// Array.prototype.sort est stable : les égalités conservent l'ordre d'entrée,
// donc l'ancienneté reste le départage final de tous les tris.
function sortItems(
  items: EquipmentInstance[],
  sort: SortMode,
): EquipmentInstance[] {
  if (sort === 'default') {
    return items
  }
  const sorted = [...items]
  if (sort === 'rarity') {
    sorted.sort((a, b) => byRarityDesc(a, b) || b.level - a.level)
  } else if (sort === 'level') {
    sorted.sort((a, b) => b.level - a.level || byRarityDesc(a, b))
  } else if (sort === 'slot') {
    sorted.sort(
      (a, b) =>
        (SLOT_RANK.get(a.slot) ?? 0) - (SLOT_RANK.get(b.slot) ?? 0) ||
        byRarityDesc(a, b),
    )
  } else if (sort === 'set') {
    sorted.sort(
      (a, b) =>
        a.setLabel.localeCompare(b.setLabel, currentLocale()) ||
        byRarityDesc(a, b),
    )
  } else {
    sorted.sort((a, b) => a.name.localeCompare(b.name, currentLocale()))
  }
  return sorted
}

// Réordonne `sorted` selon les rangs figés `ids` : une pièce déjà connue
// reprend son rang, une pièce nouvelle se glisse derrière la dernière connue
// qui la précède dans le tri (en tête si elle les devance toutes). Les rangs
// étant uniques, le tri final est déterministe.
function applyFrozenOrder(
  sorted: EquipmentInstance[],
  ids: string[],
): EquipmentInstance[] {
  const rank = new Map(ids.map((id, index) => [id, index]))
  let lastRank = -1
  let offset = 0
  return sorted
    .map((item) => {
      const known = rank.get(item.id)
      if (known !== undefined) {
        lastRank = known
        offset = 0
        return { item, rank: known, offset: 0 }
      }
      offset += 1
      return { item, rank: lastRank, offset }
    })
    .sort((a, b) => a.rank - b.rank || a.offset - b.offset)
    .map((entry) => entry.item)
}

// Le tri se fige tant que ni le tri ni les filtres ne changent : « Améliorer »
// monte le niveau d'une pièce, et les tris Rareté et Niveau la feraient sauter
// ailleurs dans la grille au moment même où on clique dessus. L'ordre se
// recalcule au prochain changement de tri ou de filtre, et au retour sur la
// page.
function useFrozenOrder(
  sorted: EquipmentInstance[],
  signature: string,
): EquipmentInstance[] {
  const frozen = useRef<{ signature: string; ids: string[] }>({
    signature: '',
    ids: [],
  })
  if (frozen.current.signature !== signature) {
    frozen.current = { signature, ids: sorted.map((item) => item.id) }
    return sorted
  }
  const ordered = applyFrozenOrder(sorted, frozen.current.ids)
  frozen.current.ids = ordered.map((item) => item.id)
  return ordered
}

/** Ajoute ou retire une valeur d'une sélection multiple. */
function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((v) => v !== value)
    : [...list, value]
}

/** Rangée de puces de filtre, intitulée. */
function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="w-16 shrink-0 font-mono text-[9.5px] font-bold tracking-[0.16em] text-text-light uppercase">
        {label}
      </span>
      {children}
    </div>
  )
}

/**
 * Nombre de pièces de l'inventaire, à la hauteur du bouton « Bonus de sets »
 * voisin (même gabarit que `InfoButton`) pour que les deux s'alignent.
 */
function InventoryCount({ total }: { total: number }) {
  const { t } = useTranslation('equipment')
  return (
    <div className="flex h-8 items-baseline gap-1.5 rounded-md border border-border bg-card px-3 leading-8">
      <span className="font-display text-[15px] font-extrabold tabular-nums">
        {total}
      </span>
      <span className="font-mono text-[10px] tracking-[0.12em] text-text-light uppercase">
        {t('page.countPieces', { count: total })}
      </span>
    </div>
  )
}

function EquipmentPage() {
  const { t } = useTranslation(['equipment', 'common'])
  const locale = currentLocale()
  const equipment = useEquipmentList()
  const equipmentSets = useEquipmentSets()
  const equipItem = useEquipItem()
  const unequipItem = useUnequipItem()
  const salvageItems = useSalvageItems()
  const salvageGoldOf = useSalvageGold()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()

  const [slotFilter, setSlotFilter] = useState<EquipmentSlot[]>([])
  const [rarityFilter, setRarityFilter] = useState<EquipmentRarity[]>([])
  // Filtre par set : indispensable dès que l'inventaire grossit (tours
  // élémentaires). Multi-sélection, sur le modèle de DropdownFilter ailleurs
  // dans l'app (voir admin.cards.tsx).
  const [setFilter, setSetFilter] = useState<EquipmentSetKey[]>([])
  // Filtre par stat principale : depuis que chaque emplacement en propose
  // plusieurs, deux pièces du même nom peuvent ne rien avoir en commun.
  const [mainStatFilter, setMainStatFilter] = useState<SubstatKey[]>([])
  // Comme dans l'atelier d'une carte : au moins une des sous-stats cochées, les
  // pièces qui en portent le plus en tête.
  const [substatFilter, setSubstatFilter] = useState<SubstatKey[]>([])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useStoredState<SortMode>(
    'equipment-filters/sort-v2',
    'rarity',
    SORT_VALUES,
  )
  // Sélection pour la vente groupée. Un Set d'identifiants : l'inventaire peut
  // compter des centaines de pièces, et un tableau imposerait un parcours à
  // chaque case cochée.
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmSell, setConfirmSell] = useState(false)
  // Seuil du raccourci « niveau inférieur à N » ('' = aucun) : affiché tant
  // que la sélection en découle, remis à zéro dès qu'on la change autrement.
  const [levelPick, setLevelPick] = useState('')
  const [pickerFor, setPickerFor] = useState<EquipmentInstance | null>(null)

  const sets = equipmentSets.data?.sets ?? []
  const items = equipment.data?.items ?? []
  const sorted = useMemo(() => {
    // Les quatre filtres suivent la même règle — sélection vide = tout passe,
    // sinon la pièce doit être dans la sélection. Les décrire en table plutôt
    // qu'en quatre `if` évite d'en réécrire la logique à chaque nouveau
    // critère (et garde la fonction sous le seuil de complexité de Biome).
    const criteres: [readonly string[], (i: EquipmentInstance) => string][] = [
      [slotFilter, (i) => i.slot],
      [rarityFilter, (i) => i.rarity],
      [setFilter, (i) => i.setKey],
      [mainStatFilter, (i) => i.mainStat],
    ]
    const needle = search.trim().toLocaleLowerCase(currentLocale())
    const kept = sortItems(
      items.filter(
        (i) =>
          criteres.every(
            ([selection, valeur]) =>
              selection.length === 0 || selection.includes(valeur(i)),
          ) &&
          (substatFilter.length === 0 ||
            substatMatches(i, substatFilter) > 0) &&
          (needle === '' ||
            `${i.name} ${i.setLabel}`
              .toLocaleLowerCase(currentLocale())
              .includes(needle)),
      ),
      sort,
    )
    // Tri stable : à nombre égal de sous-stats cherchées, le tri choisi reste.
    return substatFilter.length < 2
      ? kept
      : kept.sort(
          (a, b) =>
            substatMatches(b, substatFilter) - substatMatches(a, substatFilter),
        )
  }, [
    items,
    slotFilter,
    rarityFilter,
    setFilter,
    mainStatFilter,
    substatFilter,
    sort,
    search,
  ])
  const listSignature = [
    sort,
    slotFilter.join(),
    rarityFilter.join(),
    setFilter.join(),
    mainStatFilter.join(),
    substatFilter.join(),
    search,
  ].join('|')
  const filtered = useFrozenOrder(sorted, listSignature)
  // Un inventaire compte des centaines de pièces : les tuiles hors de l'écran
  // n'existent qu'à l'approche du défilement.
  const { count: shownCount, sentinelRef } = useProgressiveCount(
    filtered.length,
    TILES_PER_STEP,
    listSignature,
  )

  // Une pièce portée ne se vend pas : le serveur la refuse, donc elle n'entre
  // jamais dans la sélection.
  const sellable = filtered.filter((i) => !i.equippedOnId)
  const selectedItems = items.filter((i) => selected.has(i.id))
  const selectionGold = salvageGoldOf(selectedItems)
  const allSellableSelected =
    sellable.length > 0 && sellable.every((i) => selected.has(i.id))

  const toggleSelected = (id: string, checked: boolean) => {
    setLevelPick('')
    setSelected((prev) => {
      const next = new Set(prev)
      if (checked) {
        next.add(id)
      } else {
        next.delete(id)
      }
      return next
    })
  }

  // Sélectionne d'un coup les pièces vendables (filtres courants respectés)
  // sous un niveau donné : le tri des restes de farm sans tout cocher à la main.
  const selectBelowLevel = (value: string) => {
    setLevelPick(value)
    const max = Number(value)
    setSelected(
      value === ''
        ? new Set()
        : new Set(sellable.filter((i) => i.level < max).map((i) => i.id)),
    )
  }

  // Vendre un légendaire est irréversible et coûte cher à refarmer : on
  // demande confirmation plutôt que de laisser un clic distrait le détruire.
  const legendariesSelected = selectedItems.filter(
    (i) => i.rarity === 'LEGENDARY',
  )

  const sellSelection = () => {
    salvageItems.mutate(
      selectedItems.map((i) => i.id),
      {
        onSuccess: () => {
          setSelected(new Set())
          setLevelPick('')
          setConfirmSell(false)
        },
      },
    )
  }

  const handleSellSelection = () => {
    if (selectedItems.length === 0) {
      return
    }
    if (legendariesSelected.length > 0) {
      setConfirmSell(true)
      return
    }
    sellSelection()
  }

  const handleEquipOn = (targetUserCardId: string) => {
    if (!pickerFor) {
      return
    }
    equipItem.mutate(
      { userEquipmentId: pickerFor.id, targetUserCardId },
      { onSuccess: () => setPickerFor(null) },
    )
  }

  const handleUnequip = (id: string) => unequipItem.mutate(id)
  const isPhone = useMediaQuery('(max-width: 639px)')

  const searchField = (
    <div className="relative w-full sm:w-52">
      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-light" />
      <Input
        aria-label={t('equipment:filters.searchAria')}
        placeholder={t('equipment:filters.searchPlaceholder')}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="pl-8"
      />
    </div>
  )
  const selectFields = (
    <>
      <FilterField id="filter-equip-set" label={t('equipment:filters.set')}>
        <SelectMulti
          id="filter-equip-set"
          options={sets.map((st) => ({ value: st.key, label: st.label }))}
          value={setFilter}
          onChange={(v) => setSetFilter(v as EquipmentSetKey[])}
        />
      </FilterField>
      <FilterField
        id="filter-equip-mainstat"
        label={t('equipment:filters.mainStat')}
      >
        <SelectMulti
          id="filter-equip-mainstat"
          options={MAIN_STAT_FILTER_OPTIONS}
          value={mainStatFilter}
          onChange={(v) => setMainStatFilter(v as SubstatKey[])}
        />
      </FilterField>
      <FilterField
        id="filter-equip-substat"
        label={t('equipment:filters.substat')}
      >
        <SelectMulti
          id="filter-equip-substat"
          options={SUBSTAT_FILTER_OPTIONS}
          value={substatFilter}
          onChange={(v) => setSubstatFilter(v as SubstatKey[])}
        />
      </FilterField>
      <FilterField id="filter-equip-sort" label={t('equipment:filters.sort')}>
        <Select
          id="filter-equip-sort"
          options={SORT_OPTIONS}
          value={sort}
          onValueChange={(v) => setSort(v as SortMode)}
          clearable={false}
        />
      </FilterField>
    </>
  )
  const slotChips = (
    <>
      <Button
        variant="chip"
        size="sm"
        className="rounded-full"
        aria-pressed={slotFilter.length === 0}
        onClick={() => setSlotFilter([])}
      >
        {t('equipment:filters.all')}
        <span className="font-mono text-[10.5px] opacity-55">
          {items.length}
        </span>
      </Button>
      {SLOT_FILTER_OPTIONS.map((o) => {
        const Icon = SLOT_ICONS[o.value]
        return (
          <Button
            key={o.value}
            variant="chip"
            size="sm"
            className="rounded-full"
            aria-pressed={slotFilter.includes(o.value)}
            onClick={() => setSlotFilter((prev) => toggle(prev, o.value))}
          >
            <Icon />
            {o.label}
            <span className="font-mono text-[10.5px] opacity-55">
              {items.filter((i) => i.slot === o.value).length}
            </span>
          </Button>
        )
      })}
    </>
  )
  const rarityChips = (
    <>
      {RARITY_FILTER_OPTIONS.map((o) => (
        <Button
          key={o.value}
          variant="chip"
          size="sm"
          className="rounded-full"
          aria-pressed={rarityFilter.includes(o.value)}
          onClick={() => setRarityFilter((prev) => toggle(prev, o.value))}
        >
          {o.icon}
          {o.label}
        </Button>
      ))}
    </>
  )

  return (
    <PageShell>
      <PageHeader
        breadcrumbs={[
          { label: 'Gachapon', to: '/play' },
          { label: t('equipment:page.breadcrumbEquipment') },
        ]}
        title={t('equipment:page.title')}
        subtitle={t('equipment:page.subtitle')}
        // Aide de référence, pas un filtre : elle se lit une fois, au niveau
        // du titre, plutôt que d'occuper une place dans la barre de filtres.
        right={
          <div className="flex flex-wrap items-center gap-2">
            {items.length > 0 && <InventoryCount total={items.length} />}
            <SetBonusGuide sets={sets} />
          </div>
        }
      />

      {isPhone ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex gap-2">
            {searchField}
            <FilterSheet
              activeCount={
                rarityFilter.length +
                setFilter.length +
                mainStatFilter.length +
                substatFilter.length
              }
              onReset={() => {
                setRarityFilter([])
                setSetFilter([])
                setMainStatFilter([])
                setSubstatFilter([])
              }}
            >
              <ChipRow label={t('equipment:filters.rarity')}>
                {rarityChips}
              </ChipRow>
              <div className="grid grid-cols-2 gap-3">{selectFields}</div>
            </FilterSheet>
          </div>
          {/* Le type reste sous la main : c'est le filtre le plus utilisé. */}
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] [&>*]:shrink-0">
            {slotChips}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
            {searchField}
            {selectFields}
          </div>
          <ChipRow label={t('equipment:filters.slot')}>{slotChips}</ChipRow>
          <ChipRow label={t('equipment:filters.rarity')}>{rarityChips}</ChipRow>
        </div>
      )}

      {items.length === 0 ? (
        <div className="mt-12 rounded-2xl border border-dashed border-border bg-muted/20 p-8 text-center text-text-light">
          <CircleHelp className="mx-auto mb-2 h-8 w-8" />
          {t('equipment:page.emptyTitle')}
          <br />
          {t('equipment:page.emptyHint')}
        </div>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(118px,1fr))] gap-2.5">
            {filtered.slice(0, shownCount).map((item) => (
              <EquipmentTile
                key={item.id}
                item={item}
                equipLevelScale={economy.equip.levelScale}
                selected={selected.has(item.id)}
                selectionActive={selected.size > 0}
                wantedSubstats={substatFilter}
                onSelectedChange={(v) => toggleSelected(item.id, v)}
                sheet={
                  <EquipmentCard
                    item={item}
                    onEquipClick={() => setPickerFor(item)}
                    onUnequipClick={() => handleUnequip(item.id)}
                    isPending={equipItem.isPending || unequipItem.isPending}
                  />
                }
              />
            ))}
          </div>
          <div ref={sentinelRef} aria-hidden="true" />
        </>
      )}

      {sellable.length > 0 && (
        <ActionBar>
          {/* Une sélection partielle (seuil de niveau, cases cochées à la
              main) s'affiche en tiret ; cliquer la case vide alors tout,
              comme une sélection complète. */}
          <Checkbox
            checked={allSellableSelected}
            indeterminate={selected.size > 0}
            onChange={() => {
              setLevelPick('')
              setSelected(
                selected.size > 0
                  ? new Set()
                  : new Set(sellable.map((i) => i.id)),
              )
            }}
          />
          <span>
            {selected.size > 0
              ? t('equipment:bulk.selectedCount', { count: selected.size })
              : t('equipment:bulk.selectAll')}
            {selected.size === 0 && (
              <span className="max-sm:hidden text-white/60">
                {' · '}
                {t('equipment:bulk.freeCount', { count: sellable.length })}
              </span>
            )}
          </span>
          {selected.size > 0 && (
            <Button
              size="sm"
              variant="ghost"
              className="gap-1 text-white/80 hover:bg-white/10 hover:text-white"
              onClick={() => {
                setLevelPick('')
                setSelected(new Set())
              }}
            >
              <X className="h-3.5 w-3.5" />
              {t('equipment:bulk.clearSelection')}
            </Button>
          )}
          <div className="w-36 whitespace-nowrap max-sm:ml-auto sm:w-44">
            <Select
              id="bulk-select-below-level"
              placeholder={t('equipment:bulk.belowLevelPlaceholder')}
              options={LEVEL_PICK_THRESHOLDS.map((n) => ({
                value: String(n),
                label: t('equipment:bulk.belowLevel', { level: n }),
              }))}
              value={levelPick}
              onValueChange={selectBelowLevel}
            />
          </div>
          <ActionBarDangerButton
            // Sur mobile, le bouton n'apparaît qu'avec une sélection : la barre
            // tient sur une ligne et laisse voir la liste.
            className={cn(
              'ml-auto gap-1 max-sm:w-full',
              selected.size === 0 && !salvageItems.progress && 'max-sm:hidden',
            )}
            disabled={selected.size === 0 || salvageItems.isPending}
            onClick={handleSellSelection}
          >
            {salvageItems.progress ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {t('equipment:bulk.selling', {
                  done: formatNumber(salvageItems.progress.done, locale),
                  total: formatNumber(salvageItems.progress.total, locale),
                })}
              </>
            ) : (
              <>
                <Coins className="h-3.5 w-3.5" />
                {t('equipment:bulk.sellSelection')}
                <span className="font-mono text-[10px] opacity-70">
                  {t('common:gold.amountPlus', {
                    amount: formatNumber(selectionGold, locale),
                  })}
                </span>
              </>
            )}
          </ActionBarDangerButton>
        </ActionBar>
      )}

      <Popup open={confirmSell} onOpenChange={setConfirmSell}>
        <PopupContent>
          <PopupHeader>
            <PopupTitle
              icon={<AlertTriangle className="h-4 w-4" />}
              subtitle={t('equipment:sellConfirm.subtitle')}
            >
              {t('equipment:sellConfirm.title', {
                count: legendariesSelected.length,
              })}
            </PopupTitle>
          </PopupHeader>
          <PopupBody>
            <p className="text-sm text-text-light">
              <Trans
                t={t}
                i18nKey="equipment:sellConfirm.body"
                count={legendariesSelected.length}
                values={{
                  total: selectedItems.length,
                  gold: formatNumber(selectionGold, locale),
                }}
                components={{
                  pieces: <span className="font-semibold text-text" />,
                  gold: <span className="font-semibold text-text" />,
                }}
              />
            </p>
            <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto">
              {legendariesSelected.map((i) => (
                <li key={i.id} className="font-mono text-xs text-text-light">
                  · {i.name}
                </li>
              ))}
            </ul>
          </PopupBody>
          <PopupFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setConfirmSell(false)}>
              {t('equipment:actions.cancel')}
            </Button>
            <Button
              variant="destructive"
              disabled={salvageItems.isPending}
              onClick={sellSelection}
            >
              {t('equipment:sellConfirm.confirm')}
            </Button>
          </PopupFooter>
        </PopupContent>
      </Popup>

      {pickerFor && (
        <Popup open onOpenChange={(v) => !v && setPickerFor(null)}>
          <PopupContent size="xl">
            <PopupHeader>
              <PopupTitle
                icon={<Sword className="h-4 w-4" />}
                subtitle={t('equipment:picker.subtitle')}
              >
                {t('equipment:picker.title', { name: pickerFor.name })}
              </PopupTitle>
            </PopupHeader>
            <PopupBody className="flex flex-col gap-4">
              <PowerCardPicker
                idPrefix="equip-on"
                onPick={(targetUserCardId) => {
                  if (!equipItem.isPending) {
                    handleEquipOn(targetUserCardId)
                  }
                }}
              />
            </PopupBody>
            <PopupFooter>
              <Button variant="outline" onClick={() => setPickerFor(null)}>
                {t('equipment:actions.cancel')}
              </Button>
            </PopupFooter>
          </PopupContent>
        </Popup>
      )}
    </PageShell>
  )
}

function EquipmentCard({
  item,
  onEquipClick,
  onUnequipClick,
  isPending,
}: {
  item: EquipmentInstance
  onEquipClick: () => void
  onUnequipClick: () => void
  isPending: boolean
}) {
  const { t } = useTranslation(['equipment', 'common'])
  const locale = currentLocale()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const upgradeItem = useUpgradeItem()
  const salvageItems = useSalvageItems()
  const salvageGoldOf = useSalvageGold()
  const gold = useAuthStore((st) => st.user?.gold ?? 0)
  // Écart de la dernière amélioration, effacé au bout de quelques secondes :
  // c'est un accusé de réception, pas une information permanente.
  const [gain, setGain] = useState<{ key: string; delta: number } | null>(null)
  const [confirmSellMax, setConfirmSellMax] = useState(false)

  useEffect(() => {
    if (!gain) {
      return
    }
    const t = setTimeout(() => setGain(null), 4000)
    return () => clearTimeout(t)
  }, [gain])

  // Même fiche que l'écran de victoire, avec les actions d'inventaire à la
  // place du bouton « Détruire ». `EquipmentInstance` porte déjà tous les
  // champs d'`EquipmentDrop` ; seul l'identifiant change de nom.
  const drop: EquipmentDrop = {
    userEquipmentId: item.id,
    equipmentId: item.equipmentId,
    name: item.name,
    rarity: item.rarity,
    slot: item.slot,
    setKey: item.setKey,
    level: item.level,
    bonuses: item.bonuses,
    substats: item.substats,
    baseBoost: item.baseBoost,
  }

  // Coût d'amélioration : renvoyé PAR LE SERVEUR, remise du bonus d'équipe
  // forge déjà appliquée (`nextUpgradeCost`, null au niveau maximum).
  // Jamais recalculé ici — `useEconomyConfig` ne porte aucune donnée de
  // bonus d'équipe, un recalcul afficherait le prix plein pendant que le
  // serveur facture le prix remisé.
  const atMaxLevel = item.nextUpgradeCost === null
  const upgradeCost = item.nextUpgradeCost ?? 0
  const salvageGold = salvageGoldOf([item])
  const busy = isPending || upgradeItem.isPending || salvageItems.isPending
  // On ne vend pas une pièce portée : le serveur la refuse, autant le dire
  // avant le clic plutôt qu'après l'erreur.
  const canSalvage = !item.equippedOnId && !busy
  const sell = () =>
    salvageItems.mutate([item.id], {
      onSuccess: () => setConfirmSellMax(false),
    })
  // Une pièce montée au niveau maximum a coûté beaucoup d'or : on demande
  // confirmation avant de la vendre d'un clic.
  const handleSell = () => (atMaxLevel ? setConfirmSellMax(true) : sell())

  return (
    <EquipmentDropCard
      className="h-full"
      // Sélection pour la vente groupée, en haut à droite au-dessus de la
      // pastille de rareté. Jamais sur une pièce portée : le serveur
      // refuserait de la vendre.
      drop={drop}
      equipLevelScale={economy.equip.levelScale}
      highlight={gain}
      reserveSubstats={economy.equip.maxSubstats}
      actions={
        <div className="flex flex-col gap-2">
          {item.equippedOnId ? (
            <Button
              size="sm"
              variant="outline"
              onClick={onUnequipClick}
              disabled={busy}
              className="w-full"
            >
              <ShieldOff className="mr-1 h-3 w-3" />
              {t('equipment:card.unequipFrom', {
                name: item.equippedOnCardName ?? '…',
              })}
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={onEquipClick}
              disabled={busy}
              className="w-full"
            >
              {t('equipment:card.equip')}
            </Button>
          )}

          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-auto flex-1 flex-col gap-0 py-1.5"
              disabled={busy || atMaxLevel || gold < upgradeCost}
              onClick={() =>
                upgradeItem.mutate(item.id, {
                  onSuccess: (res) => {
                    if (res.milestone) {
                      setGain({
                        key: res.milestone.key,
                        delta: res.milestone.rolledValue,
                      })
                    }
                  },
                })
              }
            >
              <span className="inline-flex items-center gap-1">
                <ChevronsUp className="h-3.5 w-3.5" />
                {atMaxLevel
                  ? t('equipment:card.maxLevel')
                  : t('equipment:card.upgrade')}
              </span>
              {/* Le prix se lit SOUS le libellé : l'action d'abord, son coût
                  ensuite. */}
              <span className="font-mono text-[10px] opacity-70">
                {atMaxLevel
                  ? '—'
                  : t('common:gold.amount', {
                      amount: formatNumber(upgradeCost, locale),
                    })}
              </span>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-auto flex-1 flex-col gap-0 border-destructive/25 py-1.5 text-destructive hover:bg-destructive/10"
              disabled={!canSalvage}
              onClick={handleSell}
              title={
                item.equippedOnId
                  ? t('equipment:card.sellBlockedTitle')
                  : undefined
              }
            >
              <span className="inline-flex items-center gap-1">
                <Coins className="h-3.5 w-3.5" />
                {t('equipment:card.sell')}
              </span>
              <span className="font-mono text-[10px] opacity-70">
                {t('common:gold.amountPlus', {
                  amount: formatNumber(salvageGold, locale),
                })}
              </span>
            </Button>
          </div>

          <Popup open={confirmSellMax} onOpenChange={setConfirmSellMax}>
            <PopupContent>
              <PopupHeader>
                <PopupTitle
                  icon={<AlertTriangle className="h-4 w-4" />}
                  subtitle={t('equipment:sellConfirm.subtitle')}
                >
                  {t('equipment:sellMaxConfirm.title', { name: item.name })}
                </PopupTitle>
              </PopupHeader>
              <PopupBody>
                <p className="text-sm text-text-light">
                  <Trans
                    t={t}
                    i18nKey="equipment:sellMaxConfirm.body"
                    values={{
                      level: item.level,
                      gold: formatNumber(salvageGold, locale),
                    }}
                    components={{
                      gold: <span className="font-semibold text-text" />,
                    }}
                  />
                </p>
              </PopupBody>
              <PopupFooter className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button
                  variant="outline"
                  onClick={() => setConfirmSellMax(false)}
                >
                  {t('equipment:actions.cancel')}
                </Button>
                <Button
                  variant="destructive"
                  disabled={salvageItems.isPending}
                  onClick={sell}
                >
                  {t('equipment:sellConfirm.confirm')}
                </Button>
              </PopupFooter>
            </PopupContent>
          </Popup>
        </div>
      }
    />
  )
}
