import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSlot,
} from '../../../api/equipment.api.ts'
import { RARITY_COLOR_VAR } from '../../../libs/rarity.ts'
import { cn } from '../../../libs/utils.ts'
import { statColorVar } from '../../../utils/cardStats.ts'
import { Button } from '../../ui/button.tsx'
import { SLOT_ICONS, SLOT_LABELS, SLOT_ORDER } from '../EquipmentSlotsPanel.tsx'
import { bonusName, bonusValue } from './workshopShared.ts'

/**
 * Les 7 emplacements en tuiles : stat principale, niveau et set de chaque
 * pièce portée se lisent d'un coup d'œil ; un clic ouvre l'emplacement.
 */
export function SlotTiles({
  bySlot,
  slot,
  mainValueOf,
  setColor,
  onSlot,
}: {
  bySlot: Map<EquipmentSlot, EquipmentInstance>
  slot: EquipmentSlot
  mainValueOf: (it: EquipmentInstance) => number
  setColor: Map<string, string>
  onSlot: (slot: EquipmentSlot) => void
}) {
  const { t } = useTranslation('collection')
  return (
    <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 xl:grid-cols-7">
      {SLOT_ORDER.map((s) => {
        const it = bySlot.get(s)
        const Icon = SLOT_ICONS[s]
        const on = s === slot
        return (
          <Button
            key={s}
            variant="transparent"
            size="bare"
            aria-current={on}
            onClick={() => onSlot(s)}
            style={
              {
                '--r': it ? RARITY_COLOR_VAR[it.rarity] : '#cfc9d4',
                '--c': it ? statColorVar(it.mainStat) : undefined,
              } as React.CSSProperties
            }
            className={cn(
              'relative flex min-h-[100px] w-[118px] shrink-0 snap-start flex-col sm:w-auto items-stretch justify-start gap-1.5 rounded-[14px] border-[1.5px] border-[color-mix(in_oklab,var(--r)_30%,transparent)] bg-[linear-gradient(165deg,color-mix(in_oklab,var(--r)_9%,white),white_60%)] p-2.5 text-left font-normal text-text',
              !it &&
                'border-dashed border-[rgba(27,23,38,0.14)] bg-[#fbfaf7] bg-none',
              on &&
                'border-[var(--r)] shadow-[0_0_0_3px_color-mix(in_oklab,var(--r)_22%,transparent)]',
              on && !it && 'border-primary',
            )}
          >
            <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-[rgba(27,23,38,0.5)]">
              {SLOT_LABELS[s]}
            </span>
            <span className="flex items-center justify-between">
              <span
                className={cn(
                  'grid h-[30px] w-[30px] place-items-center rounded-[9px] text-white',
                  it
                    ? 'bg-[linear-gradient(140deg,var(--r),color-mix(in_oklab,var(--r)_55%,black))]'
                    : 'bg-[#f1eee8] text-[rgba(27,23,38,0.35)]',
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              {it && (
                <span className="rounded-[7px] bg-[#f4f1ec] px-1.5 py-0.5 font-display text-[11px] font-extrabold text-[#4a4357]">
                  {t('collection:workshop.itemLevel', { level: it.level })}
                </span>
              )}
            </span>
            {it ? (
              <>
                <span className="font-display text-[15px] font-extrabold leading-none text-[color-mix(in_oklab,var(--c)_85%,var(--text))]">
                  {bonusValue(it.mainStat, mainValueOf(it))}
                  <small className="ml-1 text-[10px] font-bold text-[color-mix(in_oklab,var(--c)_75%,var(--text))]">
                    {bonusName(it.mainStat)}
                  </small>
                </span>
                <span className="truncate pr-3 text-[11px] font-semibold text-[rgba(27,23,38,0.55)]">
                  {it.name}
                </span>
                <i
                  className="absolute bottom-2.5 right-2.5 h-2 w-2 rounded-full"
                  style={{ background: setColor.get(it.setKey) }}
                />
              </>
            ) : (
              <span className="mt-auto text-[11px] font-semibold text-[rgba(27,23,38,0.4)]">
                {t('collection:workshop.slotEmpty')}
              </span>
            )}
          </Button>
        )
      })}
    </div>
  )
}
