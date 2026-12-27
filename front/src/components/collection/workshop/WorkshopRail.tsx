import { ChevronDown, ChevronUp, LayoutGrid } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { EquipmentInstance } from '../../../api/equipment.api.ts'
import type { UserCard } from '../../../constants/card.constant.ts'
import { cn } from '../../../libs/utils.ts'
import { TcgCardFace } from '../../shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../ui/popup.tsx'
import { SLOT_ORDER } from '../EquipmentSlotsPanel.tsx'
import { PowerCardPicker } from '../PowerCardPicker.tsx'
import { KICKER } from './workshopShared.ts'

/**
 * Rail des cartes de l'atelier : l'équipe de campagne, puis les dernières
 * cartes ouvertes ici. On reconnaît une carte à son visuel bien plus qu'à son
 * nom, d'où les vignettes. « Toutes » ouvre le sélecteur de la collection.
 */
export function WorkshopRail({
  current,
  team,
  recent,
  items,
  onPick,
}: {
  current: UserCard
  team: UserCard[]
  recent: UserCard[]
  items: EquipmentInstance[]
  onPick: (userCardId: string) => void
}) {
  const { t } = useTranslation('collection')
  const [pickerOpen, setPickerOpen] = useState(false)
  // Les flèches parcourent l'équipe, ou la carte courante seule hors équipe.
  const loop = team.some((c) => c.id === current.id) ? team : []
  const step = (dir: 1 | -1) => {
    const i = loop.findIndex((c) => c.id === current.id)
    const next = loop[(i + dir + loop.length) % loop.length]
    if (next && next.id !== current.id) {
      onPick(next.id)
    }
  }
  const worn = (id: string) => items.filter((i) => i.equippedOnId === id).length

  const thumb = (uc: UserCard) => {
    const on = uc.id === current.id
    const n = worn(uc.id)
    return (
      <Button
        key={uc.id}
        variant="transparent"
        size="bare"
        title={uc.card.name}
        aria-current={on}
        onClick={() => !on && onPick(uc.id)}
        className={cn(
          'flex shrink-0 flex-col items-center gap-1.5 font-normal text-text opacity-60 transition hover:-translate-y-0.5 hover:opacity-100',
          on && 'opacity-100 hover:translate-y-0',
        )}
      >
        <span
          className={cn(
            'relative block aspect-[2/3] w-[52px] rounded-[9px]',
            'max-lg:w-[42px]',
            on &&
              'w-[60px] max-lg:w-[42px] shadow-[0_0_0_2px_var(--card),0_0_0_4px_var(--primary),0_10px_22px_-10px_rgba(245,158,11,0.8)]',
          )}
        >
          <TcgCardFace
            rarity={uc.card.rarity}
            name={uc.card.name}
            setName={uc.card.set.name}
            imageUrl={uc.card.imageUrl}
            variant={uc.displayedFinish}
            element={uc.card.element}
            isOwned
            compact
            showName={false}
          />
          <span
            className={cn(
              'absolute bottom-3.5 left-1 rounded-[5px] bg-[rgba(27,23,38,0.72)] px-1 font-display text-[10px] font-extrabold text-white',
              n === SLOT_ORDER.length && 'bg-[#15803d]',
            )}
          >
            {n}/{SLOT_ORDER.length}
          </span>
        </span>
        <span
          className={cn(
            'max-w-[72px] truncate font-display max-lg:hidden text-[11.5px] font-bold text-[rgba(27,23,38,0.6)]',
            on && 'font-extrabold text-text',
          )}
        >
          {uc.card.name}
        </span>
      </Button>
    )
  }

  const recentOnly = recent.filter((r) => !team.some((c) => c.id === r.id))
  const showCurrent =
    !team.some((c) => c.id === current.id) &&
    !recentOnly.some((c) => c.id === current.id)

  return (
    <nav
      aria-label={t('collection:workshop.railLabel')}
      className="flex items-center gap-3 overflow-x-auto rounded-[22px] border border-[rgba(27,23,38,0.06)] bg-card p-3 lg:sticky lg:top-5 lg:flex-col lg:overflow-visible lg:py-3.5"
    >
      {loop.length > 1 && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('collection:workshop.railPrev')}
          onClick={() => step(-1)}
          className="hidden lg:inline-flex"
        >
          <ChevronUp className="h-4 w-4" />
        </Button>
      )}
      {showCurrent && thumb(current)}
      {team.length > 0 && (
        <>
          <span className={cn(KICKER, 'hidden text-[9.5px] lg:block')}>
            {t('collection:workshop.railTeam')}
          </span>
          {team.map(thumb)}
        </>
      )}
      {recentOnly.length > 0 && (
        <>
          <span className="h-px w-[46px] shrink-0 bg-[rgba(27,23,38,0.08)] max-lg:h-10 max-lg:w-px" />
          <span className={cn(KICKER, 'text-[9.5px]')}>
            {t('collection:workshop.railRecent')}
          </span>
          {recentOnly.map(thumb)}
        </>
      )}
      <Button
        variant="dashed"
        onClick={() => setPickerOpen(true)}
        className="h-16 w-[62px] shrink-0 lg:w-[70px] flex-col gap-1 rounded-[14px] px-1 text-[11.5px] font-bold"
      >
        <LayoutGrid className="h-4 w-4" />
        {t('collection:workshop.railAll')}
      </Button>
      {loop.length > 1 && (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('collection:workshop.railNext')}
          onClick={() => step(1)}
          className="hidden lg:inline-flex"
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
      )}

      {pickerOpen && (
        <Popup open onOpenChange={(v) => !v && setPickerOpen(false)}>
          <PopupContent size="xl">
            <PopupHeader>
              <PopupTitle
                icon={<LayoutGrid className="h-4 w-4" />}
                subtitle={t('collection:workshop.railAllSubtitle')}
              >
                {t('collection:workshop.railAllTitle')}
              </PopupTitle>
            </PopupHeader>
            <PopupBody className="flex flex-col gap-4">
              <PowerCardPicker
                idPrefix="workshop-pick"
                excludeUserCardId={current.id}
                onPick={(id) => {
                  setPickerOpen(false)
                  onPick(id)
                }}
              />
            </PopupBody>
            <PopupFooter>
              <Button variant="outline" onClick={() => setPickerOpen(false)}>
                {t('collection:workshop.cancel')}
              </Button>
            </PopupFooter>
          </PopupContent>
        </Popup>
      )}
    </nav>
  )
}
