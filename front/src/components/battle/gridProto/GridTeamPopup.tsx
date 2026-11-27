// Choix des cartes d'une équipe sur l'écran de mise au point : la fenêtre de
// composition d'équipe du jeu, ouverte sur tout le catalogue.
import { Save, Sparkles } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  type PickerCard,
  RosterGrid,
  Slot,
} from '../../team/teamPickerParts.tsx'
import { Button } from '../../ui/button.tsx'
import { Input } from '../../ui/input.tsx'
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
  const { t } = useTranslation(['team', 'common'])
  const [selectedIds, setSelectedIds] = useState<string[]>(value)
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (open) {
      setSelectedIds(value)
      setSearch('')
    }
  }, [open, value])

  const query = search.trim().toLowerCase()
  const roster = useMemo(
    () =>
      query ? cards.filter((c) => c.name.toLowerCase().includes(query)) : cards,
    [cards, query],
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
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('common:multiSelect.searchPlaceholder')}
          />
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
