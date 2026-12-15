import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '../../../libs/utils.ts'
import { Button } from '../../ui/button.tsx'
import { Select } from '../../ui/input.tsx'
import { Label } from '../../ui/label.tsx'
import { SelectMulti, type SelectMultiOption } from '../../ui/selectMulti.tsx'
import { Switch } from '../../ui/switch.tsx'

export type WorkshopSort = 'gain' | 'rarity' | 'level'

/** Option du filtre Set : « seulement les pièces qui activent un set ». */
export const ACTIVATES_SET = '__activates'

export type WorkshopFilter = {
  sets: string[]
  mainStats: string[]
  rarities: string[]
  substats: string[]
  /** Ajoute à la liste les pièces portées par d'autres cartes. */
  wornElsewhere: boolean
  sort: WorkshopSort
}

export const DEFAULT_FILTER: WorkshopFilter = {
  sets: [],
  mainStats: [],
  rarities: [],
  substats: [],
  wornElsewhere: false,
  sort: 'gain',
}

export function activeFilterCount(f: WorkshopFilter): number {
  return (
    f.sets.length +
    f.mainStats.length +
    f.rarities.length +
    f.substats.length +
    Number(f.wornElsewhere)
  )
}

/**
 * Barre de filtres compacte, sur une ligne : listes à cocher avec le nombre
 * de pièces par option, interrupteur des pièces portées ailleurs, tri.
 */
export function WorkshopFilters({
  filter,
  onChange,
  setOptions,
  mainStatOptions,
  rarityOptions,
  substatOptions,
}: {
  filter: WorkshopFilter
  onChange: (f: WorkshopFilter) => void
  setOptions: SelectMultiOption[]
  mainStatOptions: SelectMultiOption[]
  rarityOptions: SelectMultiOption[]
  substatOptions: SelectMultiOption[]
}) {
  const { t } = useTranslation(['collection', 'equipment'])
  const set = <K extends keyof WorkshopFilter>(k: K, v: WorkshopFilter[K]) =>
    onChange({ ...filter, [k]: v })
  const trigger = 'h-8 text-[13px]'
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <SelectMulti
        inline
        prefix={t('equipment:filters.set')}
        options={setOptions}
        value={filter.sets}
        onChange={(v) => set('sets', v)}
        className={trigger}
      />
      <SelectMulti
        inline
        prefix={t('collection:workshop.filterStat')}
        options={mainStatOptions}
        value={filter.mainStats}
        onChange={(v) => set('mainStats', v)}
        className={trigger}
      />
      <SelectMulti
        inline
        prefix={t('equipment:filters.rarity')}
        options={rarityOptions}
        value={filter.rarities}
        onChange={(v) => set('rarities', v)}
        className={trigger}
      />
      <SelectMulti
        inline
        prefix={t('collection:workshop.filterSubstat')}
        options={substatOptions}
        value={filter.substats}
        onChange={(v) => set('substats', v)}
        className={trigger}
      />
      <span className="ml-1 inline-flex items-center gap-2">
        <Switch
          id="workshop-worn-elsewhere"
          checked={filter.wornElsewhere}
          onCheckedChange={(v) => set('wornElsewhere', v)}
        />
        <Label
          htmlFor="workshop-worn-elsewhere"
          className="mb-0 whitespace-nowrap text-[13px]"
        >
          {t('collection:workshop.wornElsewhere')}
        </Label>
      </span>
      <span className="ml-auto flex items-center gap-1.5">
        <span className="w-[210px]">
          <Select
            id="workshop-sort"
            prefix={t('collection:workshop.sortPrefix')}
            options={(['gain', 'rarity', 'level'] as const).map((v) => ({
              value: v,
              label: t(`equipment:sort.${v}`),
            }))}
            value={filter.sort}
            onValueChange={(v) => set('sort', v as WorkshopSort)}
            clearable={false}
            className={trigger}
          />
        </span>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={t('collection:workshop.clearFilters')}
          title={t('collection:workshop.clearFilters')}
          onClick={() => onChange({ ...DEFAULT_FILTER, sort: filter.sort })}
          className={cn(
            'h-8 w-8 border-[#fde68a] bg-[#fffbeb] text-[#b45309] hover:bg-[#fef3c7]',
            activeFilterCount(filter) === 0 && 'invisible',
          )}
        >
          <X className="h-3.5 w-3.5" />
        </Button>
      </span>
    </div>
  )
}
