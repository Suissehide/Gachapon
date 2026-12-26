import { ArrowRight, Check, Wand2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
  EquipmentSlot,
} from '../../../api/equipment.api.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../../libs/rarity.ts'
import { cn, formatNumber } from '../../../libs/utils.ts'
import {
  LAB_STATS,
  type LabTotals,
  PCT_STATS,
} from '../../../utils/equipWorkshop.ts'
import { Button } from '../../ui/button.tsx'
import {
  Popup,
  PopupBody,
  PopupContent,
  PopupFooter,
  PopupHeader,
  PopupTitle,
} from '../../ui/popup.tsx'
import { SLOT_ICONS, SLOT_LABELS } from '../EquipmentSlotsPanel.tsx'
import { GainBadge } from './PieceRow.tsx'
import { bonusName, bonusValue, fmt, STAT_LABEL } from './workshopShared.ts'

function PieceChip({
  item,
  slot,
  mainValue,
  muted,
}: {
  item: EquipmentInstance | undefined
  slot: EquipmentSlot
  mainValue: number
  muted?: boolean
}) {
  const { t } = useTranslation('collection')
  const Icon = SLOT_ICONS[slot]
  return (
    <span
      className={cn(
        'flex min-w-0 flex-1 items-center gap-2',
        muted && 'opacity-55',
      )}
      style={
        item
          ? ({ '--r': RARITY_COLOR_VAR[item.rarity] } as React.CSSProperties)
          : undefined
      }
    >
      <span
        className={cn(
          'grid h-[26px] w-[26px] shrink-0 place-items-center rounded-lg text-white',
          item
            ? 'bg-[linear-gradient(140deg,var(--r),color-mix(in_oklab,var(--r)_55%,black))]'
            : 'bg-[#f1eee8] text-[rgba(27,23,38,0.35)]',
        )}
      >
        <Icon className="h-3.5 w-3.5" />
      </span>
      <span className="min-w-0">
        <b className="block truncate font-display text-[12.5px] font-extrabold">
          {item ? item.name : t('collection:workshop.empty')}
        </b>
        {item && (
          <small className="block text-[11px] font-semibold text-text-light">
            {bonusValue(item.mainStat, mainValue)} {bonusName(item.mainStat)} ·{' '}
            {t('collection:workshop.itemLevel', { level: item.level })}
          </small>
        )}
      </span>
    </span>
  )
}

/**
 * « Équipement conseillé » : aperçu des pièces libres proposées, emplacement
 * par emplacement, avec l'effet sur la puissance, les stats et les sets,
 * avant de tout poser d'un coup.
 */
export function AdvicePopup({
  cardName,
  plan,
  worn,
  cur,
  next,
  gain,
  setsGained,
  mainValueOf,
  busy,
  onApply,
  onClose,
}: {
  cardName: string
  plan: EquipmentInstance[]
  worn: Map<EquipmentSlot, EquipmentInstance>
  cur: LabTotals
  next: LabTotals
  /** Gain pour le build choisi, en %. */
  gain: number
  setsGained: EquipmentSetDefinition[]
  mainValueOf: (it: EquipmentInstance) => number
  busy: boolean
  onApply: () => void
  onClose: () => void
}) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  const dp = next.power - cur.power
  return (
    <Popup open onOpenChange={(v) => !v && onClose()}>
      <PopupContent size="lg">
        <PopupHeader>
          <PopupTitle
            icon={<Wand2 className="h-4 w-4" />}
            subtitle={t('collection:workshop.adviceSubtitle', {
              name: cardName,
            })}
          >
            {t('collection:workshop.adviceTitle')}
          </PopupTitle>
        </PopupHeader>
        <PopupBody className="flex flex-col gap-3">
          {plan.length === 0 ? (
            <p className="rounded-[14px] border-[1.5px] border-dashed border-[rgba(27,23,38,0.12)] p-5 text-center text-[13px] text-text-light">
              {t('collection:workshop.adviceNone', { name: cardName })}
            </p>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]">
                  {t('collection:workshop.buildGain')}
                </span>
                <GainBadge gain={gain} />
              </div>
              <div className="flex items-center justify-between rounded-xl border border-[#fde68a] bg-[linear-gradient(135deg,#fffbeb,white)] px-3.5 py-2.5">
                <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]">
                  {t('collection:workshop.power')}
                </span>
                <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-[#b45309]">
                  {formatNumber(cur.power, locale)}
                  <ArrowRight className="h-4 w-4" />
                  {formatNumber(next.power, locale)}
                  {dp !== 0 && (
                    <span
                      className={cn(
                        'ml-1.5 text-sm',
                        dp > 0 ? 'text-[#15803d]' : 'text-[#be123c]',
                      )}
                    >
                      {dp > 0 ? '+' : '−'}
                      {formatNumber(Math.abs(dp), locale)}
                    </span>
                  )}
                </span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {plan.map((it) => {
                  const old = worn.get(it.slot)
                  return (
                    <li
                      key={it.id}
                      className="flex items-center gap-2 rounded-[10px] bg-[#faf8f4] px-2.5 py-1.5"
                    >
                      <span className="hidden w-[72px] shrink-0 font-mono sm:block text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-light">
                        {SLOT_LABELS[it.slot]}
                      </span>
                      <PieceChip
                        item={old}
                        slot={it.slot}
                        mainValue={old ? mainValueOf(old) : 0}
                        muted
                      />
                      <ArrowRight className="h-4 w-4 shrink-0 text-text-light" />
                      <PieceChip
                        item={it}
                        slot={it.slot}
                        mainValue={mainValueOf(it)}
                      />
                    </li>
                  )
                })}
              </ul>
              <div className="flex flex-wrap gap-x-3.5 gap-y-1 text-xs font-semibold text-[rgba(27,23,38,0.7)]">
                {LAB_STATS.map((k) => {
                  const d = next[k] - cur[k]
                  if (Math.round(d) === 0) {
                    return null
                  }
                  return (
                    <span key={k} className="inline-flex items-center gap-1">
                      {STAT_LABEL[k]}
                      <b
                        className={cn(
                          'font-mono',
                          d > 0 ? 'text-[#15803d]' : 'text-[#be123c]',
                        )}
                      >
                        {d > 0 ? '+' : '−'}
                        {PCT_STATS.has(k)
                          ? fmt(k, Math.abs(d))
                          : formatNumber(Math.round(Math.abs(d)), locale)}
                      </b>
                    </span>
                  )
                })}
                {setsGained.map((s) => (
                  <span key={s.key} className="font-bold text-[#15803d]">
                    {t('collection:workshop.adviceSetOn', { set: s.label })}
                  </span>
                ))}
              </div>
            </>
          )}
        </PopupBody>
        <PopupFooter>
          <Button variant="outline" onClick={onClose}>
            {plan.length === 0
              ? t('collection:workshop.close')
              : t('collection:workshop.cancel')}
          </Button>
          {plan.length > 0 && (
            <Button
              variant="amber"
              disabled={busy}
              onClick={onApply}
              className="whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              {t('collection:workshop.adviceApply', { count: plan.length })}
            </Button>
          )}
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
