import { ArrowRight, Check, Wand2, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
  EquipmentSlot,
} from '../../../api/equipment.api.ts'
import type { UserCard } from '../../../constants/card.constant.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../../libs/rarity.ts'
import { cn, formatNumber } from '../../../libs/utils.ts'
import { statColorVar } from '../../../utils/cardStats.ts'
import {
  type BuildId,
  LAB_STATS,
  type LabStat,
  type LabTotals,
} from '../../../utils/equipWorkshop.ts'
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
import { SLOT_ICONS, SLOT_LABELS } from '../EquipmentSlotsPanel.tsx'
import { GainBadge } from './PieceRow.tsx'
import {
  bonusName,
  bonusValue,
  fmt,
  KICKER,
  STAT_LABEL,
  scoreLabel,
} from './workshopShared.ts'

/** Effet d'une sélection de pièces sur la carte. */
export type AdvicePreview = {
  totals: LabTotals
  score: number
  gained: EquipmentSetDefinition[]
  lost: EquipmentSetDefinition[]
}

function SlotIcon({
  item,
  slot,
  size = 34,
}: {
  item: EquipmentInstance | undefined
  slot: EquipmentSlot
  size?: number
}) {
  const Icon = SLOT_ICONS[slot]
  return (
    <span
      style={
        {
          width: size,
          height: size,
          '--r': item ? RARITY_COLOR_VAR[item.rarity] : undefined,
        } as React.CSSProperties
      }
      className={cn(
        'grid shrink-0 place-items-center rounded-[10px]',
        item
          ? 'bg-[linear-gradient(140deg,var(--r),color-mix(in_oklab,var(--r)_55%,black))] text-white'
          : 'border border-dashed border-[rgba(27,23,38,0.18)] text-[rgba(27,23,38,0.3)]',
      )}
    >
      <Icon className="h-[45%] w-[45%]" />
    </span>
  )
}

/** Une pièce, au même format avant et après : icône, nom, stat principale · niveau. */
function PieceCell({
  item,
  slot,
  mainValueOf,
  className,
}: {
  item: EquipmentInstance | undefined
  slot: EquipmentSlot
  mainValueOf: (it: EquipmentInstance) => number
  className?: string
}) {
  const { t } = useTranslation('collection')
  return (
    <span
      style={
        item
          ? ({ '--c': statColorVar(item.mainStat) } as React.CSSProperties)
          : undefined
      }
      className={cn('flex min-w-0 items-center gap-2.5', className)}
    >
      <SlotIcon item={item} slot={slot} />
      <span className="min-w-0">
        <b
          className={cn(
            'block truncate font-display text-[13.5px] font-extrabold',
            !item && 'text-text-light',
          )}
        >
          {item ? item.name : t('collection:workshop.empty')}
        </b>
        {item && (
          <span className="block truncate text-[11.5px] font-semibold text-text-light">
            <b className="font-display font-extrabold text-[color-mix(in_oklab,var(--c)_85%,var(--text))]">
              {bonusValue(item.mainStat, mainValueOf(item))}{' '}
              {bonusName(item.mainStat)}
            </b>
            {' · '}
            {t('collection:workshop.itemLevel', { level: item.level })}
          </span>
        )}
      </span>
    </span>
  )
}

/** Une ligne : emplacement, pièce actuelle → pièce proposée, gain, case à cocher. */
function ChangeRow({
  item,
  old,
  on,
  gain,
  mainValueOf,
  onToggle,
}: {
  item: EquipmentInstance
  old: EquipmentInstance | undefined
  on: boolean
  gain: number
  mainValueOf: (it: EquipmentInstance) => number
  onToggle: () => void
}) {
  const { t } = useTranslation('collection')
  return (
    <li>
      <Button
        variant="transparent"
        size="bare"
        aria-pressed={on}
        title={t('collection:workshop.adviceToggle')}
        onClick={onToggle}
        style={
          {
            '--r': RARITY_COLOR_VAR[item.rarity],
          } as React.CSSProperties
        }
        className={cn(
          'grid w-full grid-cols-[20px_minmax(0,1fr)_auto] items-center justify-normal gap-3 sm:grid-cols-[20px_64px_minmax(0,1fr)_16px_minmax(0,1fr)_auto] rounded-[14px] border border-[rgba(27,23,38,0.07)] bg-card px-3 py-2.5 text-left font-normal text-text transition-colors hover:border-[#fcd34d]',
          on &&
            'border-[color-mix(in_oklab,var(--r)_35%,transparent)] bg-[linear-gradient(100deg,white_40%,color-mix(in_oklab,var(--r)_8%,white))]',
          !on && 'bg-[#faf8f4] opacity-60',
        )}
      >
        <span
          className={cn(
            'grid h-5 w-5 place-items-center rounded-md border-[1.5px] border-[rgba(27,23,38,0.25)] bg-card text-white',
            on && 'border-primary bg-primary',
          )}
        >
          {on && <Check className="h-3.5 w-3.5" />}
        </span>
        <span className="hidden font-mono text-[9.5px] font-bold uppercase tracking-[0.14em] text-text-light sm:block">
          {SLOT_LABELS[item.slot]}
        </span>
        <PieceCell
          item={old}
          slot={item.slot}
          mainValueOf={mainValueOf}
          className="hidden opacity-55 sm:flex"
        />
        <ArrowRight className="hidden h-4 w-4 text-[rgba(27,23,38,0.3)] sm:block" />
        <PieceCell item={item} slot={item.slot} mainValueOf={mainValueOf} />
        <GainBadge gain={gain} />
      </Button>
    </li>
  )
}

/** Écart d'une stat : pastille de couleur, nom, valeur gagnée ou perdue. */
function StatDelta({ k, d }: { k: LabStat; d: number }) {
  return (
    <li
      style={{ '--c': statColorVar(k) } as React.CSSProperties}
      className="flex items-center gap-2 text-[12.5px] text-[rgba(27,23,38,0.7)]"
    >
      <i className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--c)]" />
      <span className="min-w-0 flex-1 truncate">{STAT_LABEL[k]}</span>
      <b
        className={cn(
          'font-display font-extrabold tabular-nums',
          d > 0 ? 'text-[#15803d]' : 'text-[#be123c]',
        )}
      >
        {d > 0 ? '+' : '−'}
        {fmt(k, Math.abs(d))}
      </b>
    </li>
  )
}

/** Set activé (coche) ou perdu (croix), à sa couleur. */
function SetChange({
  def,
  color,
  gained,
}: {
  def: EquipmentSetDefinition
  color: string | undefined
  gained: boolean
}) {
  const { t } = useTranslation('collection')
  const Icon = gained ? Check : X
  return (
    <li
      style={{ '--s': color } as React.CSSProperties}
      className="flex items-start gap-2 text-[12.5px]"
    >
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--s)]" />
      <span className="min-w-0">
        <b
          className={cn(
            'font-bold text-[color-mix(in_oklab,var(--s)_80%,var(--text))]',
            !gained && 'line-through',
          )}
        >
          {def.label}
        </b>{' '}
        <span className="text-text-light">
          {gained ? def.bonus.label : t('collection:workshop.adviceSetLost')}
        </span>
      </span>
    </li>
  )
}

/**
 * « Équipement conseillé » : la carte et le gain en tête, puis une ligne par
 * changement proposé, à garder ou écarter, et l'effet de la sélection sur
 * les stats et les sets avant de tout poser d'un coup.
 */
export function AdvicePopup({
  userCard,
  plan,
  worn,
  cur,
  build,
  curScore,
  preview,
  pieceGain,
  mainValueOf,
  setColor,
  busy,
  onApply,
  onClose,
}: {
  userCard: UserCard
  plan: EquipmentInstance[]
  worn: Map<EquipmentSlot, EquipmentInstance>
  cur: LabTotals
  build: BuildId
  curScore: number
  /** Effet des pièces gardées, recalculé à chaque case cochée. */
  preview: (pieces: EquipmentInstance[]) => AdvicePreview
  /** Points gagnés par une pièce seule. */
  pieceGain: (piece: EquipmentInstance) => number
  mainValueOf: (it: EquipmentInstance) => number
  setColor: Map<string, string>
  busy: boolean
  onApply: (ids: string[]) => void
  onClose: () => void
}) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  const { card } = userCard
  const [off, setOff] = useState<string[]>([])
  const chosen = plan.filter((p) => !off.includes(p.id))
  const next = preview(chosen)
  const toggle = (id: string) =>
    setOff((o) => (o.includes(id) ? o.filter((x) => x !== id) : [...o, id]))
  const deltas = LAB_STATS.map((k) => ({
    k,
    d: next.totals[k] - cur[k],
  })).filter(({ d }) => Math.round(d) !== 0)

  return (
    <Popup open onOpenChange={(v) => !v && onClose()}>
      <PopupContent size="xl">
        <PopupHeader>
          <PopupTitle
            icon={<Wand2 className="h-4 w-4" />}
            subtitle={t('collection:workshop.adviceSubtitle', {
              name: card.name,
            })}
          >
            {t('collection:workshop.adviceTitle')}
          </PopupTitle>
        </PopupHeader>
        <PopupBody className="flex flex-col gap-4">
          {plan.length === 0 ? (
            <p className="rounded-[14px] border-[1.5px] border-dashed border-[rgba(27,23,38,0.12)] p-5 text-center text-[13px] text-text-light">
              {t('collection:workshop.adviceNone', { name: card.name })}
            </p>
          ) : (
            <>
              {/* La carte et ce qu'elle gagne. */}
              <div className="flex items-center gap-4 rounded-[18px] border border-[#fde68a] bg-[linear-gradient(135deg,#fffbeb,white_70%)] p-3 pr-4">
                <span className="relative block aspect-[2/3] w-[52px] shrink-0">
                  <TcgCardFace
                    rarity={card.rarity}
                    name={card.name}
                    setName={card.set.name}
                    imageUrl={card.imageUrl}
                    variant={userCard.displayedFinish}
                    element={card.element}
                    isOwned
                    compact
                    showName={false}
                  />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className={KICKER}>{scoreLabel(build)}</span>
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-display font-extrabold tabular-nums">
                    <span className="text-lg text-[rgba(27,23,38,0.4)]">
                      {formatNumber(curScore, locale)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-[#d97706]" />
                    <span className="text-[28px] leading-none text-[#d97706]">
                      {formatNumber(next.score, locale)}
                    </span>
                    <GainBadge gain={next.score - curScore} />
                  </span>
                  {build !== 'advised' && (
                    <span className="text-[12px] font-semibold text-text-light">
                      {t('collection:workshop.power')}{' '}
                      {formatNumber(cur.power, locale)} →{' '}
                      {formatNumber(next.totals.power, locale)}
                    </span>
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_210px]">
                <div className="flex min-w-0 flex-col gap-2">
                  <div className="flex items-baseline justify-between">
                    <span className={KICKER}>
                      {t('collection:workshop.adviceChanges', {
                        count: chosen.length,
                        total: plan.length,
                      })}
                    </span>
                    <span className="hidden text-[11.5px] text-text-light sm:inline">
                      {t('collection:workshop.adviceToggle')}
                    </span>
                  </div>
                  <ul className="flex flex-col gap-1.5">
                    {plan.map((it) => (
                      <ChangeRow
                        key={it.id}
                        item={it}
                        old={worn.get(it.slot)}
                        on={!off.includes(it.id)}
                        gain={pieceGain(it)}
                        mainValueOf={mainValueOf}
                        onToggle={() => toggle(it.id)}
                      />
                    ))}
                  </ul>
                </div>

                <aside className="flex flex-col gap-3 rounded-[14px] bg-[#faf8f4] p-3 md:sticky md:top-0">
                  <span className={KICKER}>
                    {t('collection:workshop.adviceEffect')}
                  </span>
                  {deltas.length > 0 ? (
                    <ul className="flex flex-col gap-1.5">
                      {deltas.map(({ k, d }) => (
                        <StatDelta key={k} k={k} d={d} />
                      ))}
                    </ul>
                  ) : (
                    <span className="text-[12.5px] text-text-light">—</span>
                  )}
                  {(next.gained.length > 0 || next.lost.length > 0) && (
                    <>
                      <span
                        className={cn(
                          KICKER,
                          'border-t border-[rgba(27,23,38,0.07)] pt-3',
                        )}
                      >
                        {t('collection:workshop.sets')}
                      </span>
                      <ul className="flex flex-col gap-1.5">
                        {next.gained.map((s) => (
                          <SetChange
                            key={s.key}
                            def={s}
                            color={setColor.get(s.key)}
                            gained
                          />
                        ))}
                        {next.lost.map((s) => (
                          <SetChange
                            key={s.key}
                            def={s}
                            color={setColor.get(s.key)}
                            gained={false}
                          />
                        ))}
                      </ul>
                    </>
                  )}
                </aside>
              </div>
            </>
          )}
        </PopupBody>
        <PopupFooter className="max-sm:px-4">
          <Button variant="outline" onClick={onClose}>
            {plan.length === 0
              ? t('collection:workshop.close')
              : t('collection:workshop.cancel')}
          </Button>
          {plan.length > 0 && (
            <Button
              variant="amber"
              disabled={busy || chosen.length === 0}
              onClick={() => onApply(chosen.map((p) => p.id))}
              className="whitespace-nowrap max-sm:flex-1 max-sm:px-3"
            >
              <Check className="h-4 w-4 max-sm:hidden" />
              {t('collection:workshop.adviceApply', { count: chosen.length })}
            </Button>
          )}
        </PopupFooter>
      </PopupContent>
    </Popup>
  )
}
