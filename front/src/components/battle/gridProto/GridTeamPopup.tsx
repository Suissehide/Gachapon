// Choix des cartes d'une équipe sur l'écran de mise au point : la fenêtre de
// composition d'équipe du jeu, ouverte sur tout le catalogue.
import { Save, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  ARCHETYPE_FILTER_OPTIONS,
  type ArchetypeFilter,
  ELEMENT_OPTIONS,
  type ElementFilter,
  FilterField,
  RARITY_OPTIONS,
  type RarityFilter,
} from '../../collection/CollectionFilters.tsx'
import {
  type PickerCard,
  RosterGrid,
  Slot,
} from '../../team/teamPickerParts.tsx'
import { Button } from '../../ui/button.tsx'
import { Input, Select } from '../../ui/input.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../ui/popup.tsx'

const TEAM_SIZE = 5
const SLOT_KEYS = Array.from({ length: TEAM_SIZE }, (_, i) => `slot-${i}`)

export function GridTeamPopup({
  open,
  onOpenChange,
  title,
  cards,
  value,
  onValidate,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  cards: PickerCard[]
  value: string[]
  onValidate: (ids: string[]) => void
}) {
  const { t } = useTranslation(['team', 'collection'])
  const [selectedIds, setSelectedIds] = useState<string[]>(value)
  const [search, setSearch] = useState('')
  const [rarity, setRarity] = useState<RarityFilter>('all')
  const [element, setElement] = useState<ElementFilter>('all')
  const [archetype, setArchetype] = useState<ArchetypeFilter>('all')

  useEffect(() => {
    if (open) {
      setSelectedIds(value)
      setSearch('')
    }
  }, [open, value])

  const query = search.trim().toLowerCase()
  const roster = useMemo(
    () =>
      cards.filter(
        (c) =>
          (rarity === 'all' || c.rarity === rarity) &&
          (element === 'all' || c.element === element) &&
          (archetype === 'all' || c.archetype === archetype) &&
          c.name.toLowerCase().includes(query),
      ),
    [cards, query, rarity, element, archetype],
  )
  const toggle = (id: string) =>
    setSelectedIds((cur) =>
      cur.includes(id)
        ? cur.filter((x) => x !== id)
        : cur.length < TEAM_SIZE
          ? [...cur, id]
          : cur,
    )

  return (
    <Popup open={open} onOpenChange={onOpenChange}>
      <PopupContent size="xl" className="bg-[#fbf8f3]">
        <PopupHeader>
          <PopupTitle icon={<Sparkles className="h-4 w-4" />}>
            {title}
            <span className="ml-2 font-mono text-sm font-bold text-text-light/50">
              {selectedIds.length}/{TEAM_SIZE}
            </span>
          </PopupTitle>
        </PopupHeader>

        <PopupBody className="flex flex-col gap-5">
          <div className="mx-auto grid w-full max-w-[560px] grid-cols-5 gap-3">
            {SLOT_KEYS.map((key, i) => {
              const card = cards.find((c) => c.id === selectedIds[i]) ?? null
              return (
                <Slot
                  key={key}
                  index={i}
                  card={card}
                  onRemove={() =>
                    setSelectedIds((cur) => cur.filter((_, at) => at !== i))
                  }
                />
              )
            })}
          </div>
          <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
            <FilterField
              id="grid-team-search"
              label={t('collection:cardPicker.searchLabel')}
            >
              <Input
                id="grid-team-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('collection:cardPicker.searchPlaceholder')}
              />
            </FilterField>
            <FilterField
              id="grid-team-rarity"
              label={t('collection:filters.labels.rarity')}
            >
              <Select
                id="grid-team-rarity"
                options={RARITY_OPTIONS}
                value={rarity}
                onValueChange={(v) => setRarity(v as RarityFilter)}
                clearable={false}
              />
            </FilterField>
            <FilterField
              id="grid-team-element"
              label={t('collection:filters.labels.element')}
            >
              <Select
                id="grid-team-element"
                options={ELEMENT_OPTIONS}
                value={element}
                onValueChange={(v) => setElement(v as ElementFilter)}
                clearable={false}
              />
            </FilterField>
            <FilterField
              id="grid-team-archetype"
              label={t('collection:filters.labels.archetype')}
            >
              <Select
                id="grid-team-archetype"
                options={ARCHETYPE_FILTER_OPTIONS}
                value={archetype}
                onValueChange={(v) => setArchetype(v as ArchetypeFilter)}
                clearable={false}
              />
            </FilterField>
          </div>
          {roster.length === 0 && (
            <p className="py-8 text-center text-sm text-text-light">
              {t('collection:cardPicker.empty')}
            </p>
          )}
          <RosterGrid
            roster={roster}
            selectedIds={selectedIds}
            maxSize={TEAM_SIZE}
            onToggle={toggle}
          />
        </PopupBody>

        <PopupFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('team:actions.cancel')}
          </Button>
          <Button
            onClick={() => {
              onValidate(selectedIds)
              onOpenChange(false)
            }}
            disabled={selectedIds.length === 0}
            className="gap-2"
          >
            <Save className="h-4 w-4" />
            {t('team:combatTeamPopup.validate')}
          </Button>
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
