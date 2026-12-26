import {
  ArrowRight,
  Check,
  Coins,
  Equal,
  Plus,
  Repeat,
  Sparkles,
  X,
  Zap,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { EquipmentInstance } from '../../../api/equipment.api.ts'
import type { UserCard } from '../../../constants/card.constant.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../../libs/rarity.ts'
import { cn, formatNumber } from '../../../libs/utils.ts'
import { scaledBaseBonus, statColorVar } from '../../../utils/cardStats.ts'
import type { LabStat } from '../../../utils/equipWorkshop.ts'
import { Button } from '../../ui/button.tsx'
import { Tooltip } from '../../ui/tooltip.tsx'
import { SLOT_ICONS } from '../EquipmentSlotsPanel.tsx'
import {
  bonusName,
  bonusStat,
  bonusValue,
  type SetEffect,
  STAT_LABEL,
  type SubstatHighlight,
} from './workshopShared.ts'

/**
 * Gain d'une pièce pour le build choisi, en % de valeur en combat. C'est le
 * chiffre sur lequel la liste est triée.
 */
export function GainBadge({ gain }: { gain: number }) {
  const { t } = useTranslation('collection')
  // Une décimale sous 10 % : les petits écarts sont les plus fréquents.
  const digits = Math.abs(gain) < 10 ? 1 : 0
  const factor = 10 ** digits
  const v = Math.round(gain * factor) / factor
  const tone =
    v > 0
      ? 'bg-[#dcfce7] text-[#15803d]'
      : v < 0
        ? 'bg-[#ffe4e6] text-[#be123c]'
        : 'bg-[rgba(27,23,38,0.05)] text-[rgba(27,23,38,0.5)]'
  return (
    <Tooltip content={t('collection:workshop.gainHint')}>
      <span
        className={cn(
          'inline-flex items-center gap-1 justify-self-end whitespace-nowrap rounded-full px-2 py-1 font-display text-[12px] font-extrabold tabular-nums',
          tone,
        )}
      >
        {v === 0 ? (
          <Equal className="h-3 w-3" />
        ) : (
          `${v > 0 ? '+' : '−'}${formatNumber(Math.abs(v), currentLocale())} %`
        )}
      </span>
    </Tooltip>
  )
}

function SubChips({
  item,
  highlight,
  useful,
  wanted,
  maxSubstats,
}: {
  item: EquipmentInstance
  highlight: SubstatHighlight | null
  useful: LabStat[]
  wanted: string[]
  maxSubstats: number
}) {
  const { t } = useTranslation('collection')
  const hl = highlight?.itemId === item.id ? highlight : null
  // Clés positionnelles : les emplacements libres n'ont pas d'identité.
  const free = Array.from(
    { length: Math.max(0, maxSubstats - item.substats.length) },
    (_, i) => `free-${item.substats.length + i}`,
  )
  return (
    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      {item.substats.map((s) => {
        const on = hl?.key === s.key
        const helps = useful.includes(bonusStat(s.key))
        return (
          <span
            key={s.key}
            style={{ '--c': statColorVar(s.key) } as React.CSSProperties}
            className={cn(
              'inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 text-[12px]',
              helps
                ? 'bg-[color-mix(in_oklab,var(--c)_12%,white)]'
                : 'text-[rgba(27,23,38,0.55)]',
              wanted.includes(s.key) && 'shadow-[0_0_0_1.5px_var(--c)]',
              on &&
                'animate-[workshop-pop_1.2s_ease-out] bg-[#fef3c7] shadow-[0_0_0_1.5px_var(--primary)]',
            )}
          >
            <i className="h-1.5 w-1.5 rounded-full bg-[var(--c)]" />
            <span
              className={cn(
                'font-semibold',
                helps && 'text-[rgba(27,23,38,0.75)]',
              )}
            >
              {bonusName(s.key)}
            </span>
            <b
              className={cn(
                'font-display',
                helps ? 'font-extrabold' : 'font-semibold',
              )}
            >
              {bonusValue(s.key, s.value)}
            </b>
            {on && (
              <sup className="ml-0.5 font-mono text-[8.5px] font-extrabold tracking-[0.06em] text-[#b45309]">
                {hl.type === 'added'
                  ? t('collection:workshop.subNew')
                  : bonusValue(s.key, hl.rolledValue)}
              </sup>
            )}
          </span>
        )
      })}
      {free.map((key) => (
        <span
          key={key}
          title={t('collection:workshop.emptySub')}
          className="rounded-md border border-dashed border-[rgba(27,23,38,0.15)] px-1.5 text-[10.5px] font-semibold leading-4 text-[rgba(27,23,38,0.3)]"
        >
          {t('collection:workshop.emptySubShort')}
        </span>
      ))}
    </span>
  )
}

function RowMarker({
  destroy,
  checked,
  slot,
}: {
  destroy: boolean
  checked: boolean
  slot: EquipmentInstance['slot']
}) {
  const Icon = SLOT_ICONS[slot]
  if (destroy) {
    return (
      <span
        className={cn(
          'grid h-[42px] w-[42px] place-items-center rounded-[10px] border-[1.5px] border-[rgba(27,23,38,0.25)] bg-card text-white',
          checked && 'border-[#be123c] bg-[#be123c]',
        )}
      >
        {checked && <Check className="h-4 w-4" />}
      </span>
    )
  }
  return (
    <span className="grid h-[42px] w-[42px] place-items-center rounded-[10px] bg-[linear-gradient(140deg,var(--r),color-mix(in_oklab,var(--r)_55%,black))] text-white">
      <Icon className="h-5 w-5" />
    </span>
  )
}

function PieceTitle({
  item: it,
  isCur,
  setLabel,
  takenFrom,
  wornBy,
  fx,
}: {
  item: EquipmentInstance
  isCur: boolean
  setLabel: string | undefined
  takenFrom: string | null
  wornBy: UserCard | undefined
  fx: SetEffect | null
}) {
  const { t } = useTranslation('collection')
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {isCur && (
        <span className="rounded-full bg-[#dcfce7] px-2 py-0.5 font-mono text-[9.5px] font-extrabold tracking-[0.14em] text-[#166534]">
          {t('collection:workshop.equippedTag')}
        </span>
      )}
      <b className="font-display text-[14px] font-extrabold">{it.name}</b>
      <span
        className={cn(
          'rounded-[7px] bg-[#f4f1ec] px-1.5 py-px font-display text-[11px] font-extrabold text-[#4a4357]',
          it.nextUpgradeCost === null &&
            'bg-[linear-gradient(135deg,#fde68a,#f59e0b)] text-[#5b3a00]',
        )}
      >
        {it.nextUpgradeCost === null
          ? t('collection:workshop.maxShort')
          : t('collection:workshop.itemLevel', { level: it.level })}
      </span>
      {setLabel && (
        <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[color-mix(in_oklab,var(--s)_70%,var(--text))]">
          <i className="h-[7px] w-[7px] rounded-full bg-[var(--s)]" />
          {setLabel}
        </span>
      )}
      {takenFrom && (
        <span className="inline-flex items-center gap-1 rounded-full border border-[#fde68a] bg-[#fffbeb] py-px pl-px pr-2 text-[11px] font-semibold text-[#92400e]">
          {wornBy?.card.imageUrl && (
            <img
              src={wornBy.card.imageUrl}
              alt=""
              className="h-[18px] w-[18px] rounded-full object-cover object-[center_15%]"
            />
          )}
          {t('collection:workshop.on', { name: takenFrom })}
        </span>
      )}
      {fx && (
        <span
          className={cn(
            'text-[11.5px] font-bold',
            fx.up ? 'text-[#15803d]' : 'text-[#be123c]',
          )}
        >
          {fx.up
            ? t('collection:workshop.activatesShort', {
                set: fx.def.label,
              })
            : t('collection:workshop.breaksShort', {
                set: fx.def.label,
              })}
        </span>
      )}
    </span>
  )
}

function RowAction({
  isCur,
  takenFrom,
  slotTaken,
  busy,
  onHover,
  onClick,
}: {
  isCur: boolean
  takenFrom: string | null
  slotTaken: boolean
  busy: boolean
  onHover: (on: boolean) => void
  onClick: () => void
}) {
  const { t } = useTranslation('collection')
  let label = t('collection:workshop.equip')
  let Icon = Plus
  if (isCur) {
    label = t('collection:workshop.unequip')
    Icon = X
  } else if (takenFrom) {
    label = t('collection:workshop.recover', { name: takenFrom })
    Icon = Repeat
  } else if (slotTaken) {
    label = t('collection:workshop.replace')
  }
  return (
    <Button
      variant="outline"
      size="icon-sm"
      disabled={busy}
      aria-label={label}
      title={label}
      onMouseEnter={() => onHover(true)}
      onMouseLeave={() => onHover(false)}
      onClick={onClick}
      className={cn(
        'mr-3 shrink-0 rounded-[10px] bg-card max-sm:h-10 max-sm:w-10 max-sm:p-0 hover:border-primary hover:bg-primary hover:text-white',
        takenFrom &&
          'border-[#fde68a] bg-[#fffbeb] text-[#92400e] hover:border-primary',
        isCur &&
          'hover:border-[#fecdd3] hover:bg-[#fff1f2] hover:text-[#be123c]',
      )}
    >
      <Icon className="h-4 w-4" />
    </Button>
  )
}

type RowProps = {
  item: EquipmentInstance
  isCur: boolean
  open: boolean
  gain: number | null
  fx: SetEffect | null
  mainValue: number
  setLabel: string | undefined
  setColor: string | undefined
  wornBy: UserCard | undefined
  highlight: SubstatHighlight | null
  /** Stats qui servent le build : leurs sous-stats ressortent. */
  useful: LabStat[]
  /** Sous-stats cochées dans le filtre. */
  wanted: string[]
  maxSubstats: number
  busy: boolean
  slotTaken: boolean
  destroy: boolean
  checked: boolean
  onToggle: () => void
  onHover: (on: boolean) => void
  onAction: () => void
  detail: React.ReactNode
}

/**
 * Une pièce de la liste — ou la pièce équipée, épinglée au-dessus des
 * filtres. Stat principale en gros à droite, gain, puis le bouton d'action
 * (équiper, récupérer d'une autre carte, retirer). Un clic ouvre le détail.
 */
export function PieceRow(p: RowProps) {
  const it = p.item
  const free = it.equippedOnId === null
  const takenFrom = !p.isCur && !free ? it.equippedOnCardName : null
  return (
    <div
      style={
        {
          '--r': RARITY_COLOR_VAR[it.rarity],
          '--s': p.setColor,
          '--c': statColorVar(it.mainStat),
        } as React.CSSProperties
      }
      className={cn(
        'rounded-[14px] border border-[rgba(27,23,38,0.07)] bg-[#fcfbf8] transition-colors hover:border-[#fcd34d] hover:bg-card',
        p.isCur &&
          'border-[1.5px] border-[#86efac] bg-[linear-gradient(90deg,#f0fdf4,white)] hover:border-[#4ade80]',
        p.open &&
          'border-primary bg-card shadow-[0_14px_28px_-18px_rgba(245,158,11,0.5)] hover:border-primary',
        p.destroy && !free && 'opacity-45',
      )}
    >
      <div className="flex items-center">
        <Button
          variant="transparent"
          size="bare"
          disabled={p.destroy && !free}
          aria-expanded={p.destroy ? undefined : p.open}
          aria-pressed={p.destroy ? p.checked : undefined}
          onMouseEnter={() => p.onHover(true)}
          onMouseLeave={() => p.onHover(false)}
          onClick={p.onToggle}
          className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)_auto] items-center justify-normal gap-x-3 gap-y-1.5 rounded-[14px] py-2.5 pl-3 pr-2 text-left font-normal text-text disabled:opacity-100 sm:grid-cols-[auto_minmax(0,1fr)_auto_74px]"
        >
          <span className="sm:row-span-2">
            <RowMarker destroy={p.destroy} checked={p.checked} slot={it.slot} />
          </span>
          <span className="min-w-0 self-end max-sm:self-center">
            <PieceTitle
              item={it}
              isCur={p.isCur}
              setLabel={p.setLabel}
              takenFrom={takenFrom}
              wornBy={p.wornBy}
              fx={p.fx}
            />
          </span>
          {/* Sur mobile, les sous-stats prennent toute la largeur de la ligne. */}
          <span className="order-last col-span-full min-w-0 self-start sm:order-none sm:col-span-1 sm:col-start-2 sm:row-start-2">
            <SubChips
              item={it}
              highlight={p.highlight}
              useful={p.useful}
              wanted={p.wanted}
              maxSubstats={p.maxSubstats}
            />
          </span>
          <span className="whitespace-nowrap text-right sm:col-start-3 sm:row-span-2 sm:row-start-1 font-display text-lg font-extrabold leading-tight text-[color-mix(in_oklab,var(--c)_85%,var(--text))]">
            {bonusValue(it.mainStat, p.mainValue)}
            <small className="block text-[10px] font-bold text-[color-mix(in_oklab,var(--c)_75%,var(--text))]">
              {bonusName(it.mainStat)}
            </small>
            {p.gain !== null && (
              <span className="mt-1 flex justify-end sm:hidden">
                <GainBadge gain={p.gain} />
              </span>
            )}
          </span>
          <span className="hidden justify-end sm:col-start-4 sm:row-span-2 sm:row-start-1 sm:flex">
            {p.gain !== null ? <GainBadge gain={p.gain} /> : <span />}
          </span>
        </Button>
        {!p.destroy && (
          <RowAction
            isCur={p.isCur}
            takenFrom={takenFrom}
            slotTaken={p.slotTaken}
            busy={p.busy}
            onHover={p.onHover}
            onClick={p.onAction}
          />
        )}
      </div>
      {p.open && p.detail}
    </div>
  )
}

function EquipButton({
  takenFrom,
  slotTaken,
  busy,
  onClick,
}: {
  takenFrom: string | null
  slotTaken: boolean
  busy: boolean
  onClick: () => void
}) {
  const { t } = useTranslation('collection')
  let label = t('collection:workshop.equip')
  if (takenFrom) {
    label = t('collection:workshop.recover', { name: takenFrom })
  } else if (slotTaken) {
    label = t('collection:workshop.replace')
  }
  const Icon = takenFrom ? Repeat : Plus
  return (
    <Button
      variant="amber"
      disabled={busy}
      onClick={onClick}
      className="h-9 flex-1 whitespace-nowrap rounded-[10px] text-[13px] sm:flex-none"
    >
      <Icon className="h-4 w-4" />
      {label}
    </Button>
  )
}

/**
 * Détail d'une pièce ouverte : amélioration (stat principale avant/après,
 * palier à venir), puis équiper / récupérer et vendre.
 */
export function PieceDetail({
  item,
  isCur,
  mainValue,
  levelScale,
  milestone,
  maxLevel,
  maxSubstats,
  gold,
  busy,
  slotTaken,
  sellGold,
  confirmSell,
  onUpgrade,
  onEquip,
  onSell,
}: {
  item: EquipmentInstance
  isCur: boolean
  mainValue: number
  levelScale: number
  milestone: number
  maxLevel: number
  maxSubstats: number
  gold: number
  busy: boolean
  slotTaken: boolean
  sellGold: number
  confirmSell: boolean
  onUpgrade: () => void
  onEquip: () => void
  onSell: () => void
}) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  const worn = item.equippedOnId !== null
  // Coût renvoyé par le serveur, remise d'équipe incluse ; null au niveau max.
  const cost = item.nextUpgradeCost
  const next = item.level + 1
  const nextMain = scaledBaseBonus(
    item.bonuses[item.mainStat] ?? 0,
    next,
    levelScale,
    item.baseBoost,
  )
  const nextMilestone = Math.ceil(next / milestone) * milestone
  const what =
    item.substats.length < maxSubstats
      ? t('collection:workshop.milestoneNew')
      : t('collection:workshop.milestoneImprove')
  const milestones = Array.from(
    { length: Math.floor(maxLevel / milestone) },
    (_, i) => (i + 1) * milestone,
  )
  const takenFrom =
    !isCur && item.equippedOnId !== null ? item.equippedOnCardName : null
  const k = bonusStat(item.mainStat)

  return (
    <div className="flex flex-wrap items-center gap-2.5 border-t border-dashed border-[#fde68a] px-3 pb-3 pt-2.5">
      <div className="flex w-full flex-wrap items-center gap-2.5 rounded-xl border border-[rgba(27,23,38,0.07)] bg-card py-1.5 pl-1.5 pr-3 sm:w-auto">
        {cost === null ? (
          <span className="px-2 text-[13px] font-bold text-text-light">
            {t('collection:workshop.maxLevel')}
          </span>
        ) : (
          <>
            <Button
              variant="secondary"
              disabled={busy || gold < cost}
              onClick={onUpgrade}
              className="h-9 gap-2 rounded-[10px] border-transparent bg-[#faf8f4] font-display text-[13px] font-bold"
            >
              <Sparkles className="h-4 w-4" />
              {t('collection:workshop.upgradeShort')}
              <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-text-light">
                {t('collection:workshop.itemLevel', { level: item.level })}
                <ArrowRight className="h-3 w-3" />
                {next}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#fffbeb] px-1.5 font-display text-xs font-extrabold text-[#92400e]">
                <Coins className="h-3 w-3" />
                {formatNumber(cost, locale)}
              </span>
            </Button>
            <span className="flex flex-col gap-0.5 text-[11.5px]">
              <span
                className="inline-flex items-center gap-1"
                style={
                  { '--c': statColorVar(item.mainStat) } as React.CSSProperties
                }
              >
                <i className="h-1.5 w-1.5 rounded-full bg-[var(--c)]" />
                <span className="font-semibold text-text-light">
                  {STAT_LABEL[k]}
                </span>
                <b className="inline-flex items-center gap-1 font-display font-extrabold">
                  {bonusValue(item.mainStat, mainValue)}
                  <ArrowRight className="h-3 w-3" />
                  {bonusValue(item.mainStat, nextMain)}
                </b>
              </span>
              {next % milestone === 0 ? (
                <span className="inline-flex items-center gap-1 font-bold text-[#b45309]">
                  <Zap className="h-3 w-3" />
                  {t('collection:workshop.milestoneNow', { what })}
                </span>
              ) : (
                <span className="text-text-light">
                  {t('collection:workshop.milestoneNext', {
                    level: nextMilestone,
                    what,
                  })}
                </span>
              )}
            </span>
          </>
        )}
        <span className="inline-flex gap-[3px]">
          {milestones.map((m) => (
            <i
              key={m}
              title={t('collection:workshop.milestoneAt', { level: m })}
              className={cn(
                'grid h-5 w-5 place-items-center rounded-md bg-[#f1eee8] font-display text-[9.5px] font-extrabold not-italic text-[rgba(27,23,38,0.4)]',
                item.level >= m && 'bg-text text-white',
                cost !== null &&
                  m === nextMilestone &&
                  'bg-[#fffbeb] text-[#b45309] shadow-[inset_0_0_0_1.5px_var(--primary)]',
              )}
            >
              {m}
            </i>
          ))}
        </span>
      </div>
      <span className="hidden flex-1 sm:block" />
      {!isCur && (
        <EquipButton
          takenFrom={takenFrom}
          slotTaken={slotTaken}
          busy={busy}
          onClick={onEquip}
        />
      )}
      <Button
        variant="outline"
        disabled={busy || worn}
        title={worn ? t('collection:workshop.unequipToSell') : undefined}
        onClick={onSell}
        className="h-9 flex-1 whitespace-nowrap rounded-[10px] border-[#fecdd3] bg-[#fff1f2] text-[13px] font-bold text-[#be123c] sm:flex-none hover:border-[#be123c] hover:bg-[#ffe4e6] hover:text-[#be123c]"
      >
        <Coins className="h-4 w-4" />
        {confirmSell
          ? t('collection:workshop.sellConfirm', {
              amount: formatNumber(sellGold, locale),
            })
          : t('collection:workshop.sell', {
              amount: formatNumber(sellGold, locale),
            })}
      </Button>
    </div>
  )
}
