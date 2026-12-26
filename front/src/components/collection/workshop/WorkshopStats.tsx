import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
} from '../../../api/equipment.api.ts'
import { currentLocale } from '../../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../../libs/rarity.ts'
import { cn, formatNumber } from '../../../libs/utils.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../../queries/useEconomyConfig.ts'
import {
  activeSetsForCard,
  defReductionHint,
  statColorVar,
} from '../../../utils/cardStats.ts'
import {
  type BuildId,
  LAB_STATS,
  type LabStat,
  type LabTotals,
} from '../../../utils/equipWorkshop.ts'
import { Button } from '../../ui/button.tsx'
import { Card } from '../../ui/card.tsx'
import { Tooltip } from '../../ui/tooltip.tsx'
import { SLOT_ICONS } from '../EquipmentSlotsPanel.tsx'
import { fmt, KICKER, PANEL, STAT_LABEL, scoreLabel } from './workshopShared.ts'

// Clés stables des segments de jauge (un set demande 2, 3 ou 4 pièces).
const SEGMENT_KEYS = ['pc-1', 'pc-2', 'pc-3', 'pc-4']

function Delta({ v, k }: { v: number; k?: LabStat }) {
  if (Math.round(v) === 0) {
    return null
  }
  const abs = k
    ? fmt(k, Math.abs(v))
    : formatNumber(Math.abs(Math.round(v)), currentLocale())
  return (
    <span
      className={cn(
        'whitespace-nowrap font-mono text-xs font-bold tabular-nums',
        v > 0 ? 'text-[#15803d]' : 'text-[#be123c]',
      )}
    >
      {v > 0 ? '+' : '−'}
      {abs}
    </span>
  )
}

/**
 * Segment de jauge de set : plein s'il est porté avant et après l'aperçu,
 * en pointillés s'il serait gagné (couleur du set) ou perdu (rouge).
 */
function segmentClass(i: number, before: number, after: number): string {
  const base = 'h-1.5 w-3.5 rounded-[3px]'
  if (i < Math.min(before, after)) {
    return cn(base, 'bg-[var(--s)]')
  }
  if (i < after) {
    return cn(
      base,
      'bg-[color-mix(in_oklab,var(--s)_40%,white)] outline-dashed outline-[1.5px] -outline-offset-1 outline-[var(--s)]',
    )
  }
  if (i < before) {
    return cn(
      base,
      'bg-[color-mix(in_oklab,var(--s)_16%,white)] outline-dashed outline-[1.5px] -outline-offset-1 outline-[#be123c]',
    )
  }
  return cn(base, 'bg-[color-mix(in_oklab,var(--s)_16%,white)]')
}

/** Pièce en aperçu : icône de l'emplacement aux couleurs de sa rareté. */
function PreviewPill({ item }: { item: EquipmentInstance }) {
  const { t } = useTranslation('collection')
  const Icon = SLOT_ICONS[item.slot]
  return (
    <span
      style={{ '--r': RARITY_COLOR_VAR[item.rarity] } as React.CSSProperties}
      className="inline-flex h-6 min-w-0 items-center gap-1.5 rounded-full border border-[#fde68a] bg-[#fffbeb] py-0.5 pl-0.5 pr-2.5 text-[11.5px] font-bold text-[#92400e]"
    >
      <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[linear-gradient(140deg,var(--r),color-mix(in_oklab,var(--r)_55%,black))] text-white">
        <Icon className="h-2.5 w-2.5" />
      </span>
      <span className="truncate">
        {t('collection:workshop.previewOf', { name: item.name })}
      </span>
    </span>
  )
}

/**
 * Statistiques de la carte : score du build (la puissance pour « Conseillé »), base / équipement / total par stat,
 * et les 7 sets. Pendant l'aperçu d'une pièce, la colonne « Équip. » laisse
 * place à l'écart. Un clic sur une stat la vise (build personnalisé).
 */
export function WorkshopStats({
  cur,
  prev,
  build,
  scoreOf,
  preview,
  curItems,
  base,
  useful,
  targets,
  onToggleTarget,
  shownItems,
  userCardId,
  setDefs,
  setColor,
}: {
  cur: LabTotals
  prev: LabTotals | null
  build: BuildId
  /** Score du build pour des stats données (`buildScore`). */
  scoreOf: (totals: LabTotals) => number
  preview: EquipmentInstance | null
  curItems: EquipmentInstance[]
  base: LabTotals
  /** Stats qui servent le build, mises en avant. */
  useful: LabStat[]
  /** Stats visées à la main, numérotées (vide hors build personnalisé). */
  targets: LabStat[]
  onToggleTarget: (k: LabStat) => void
  shownItems: EquipmentInstance[]
  userCardId: string
  setDefs: EquipmentSetDefinition[]
  setColor: Map<string, string>
}) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  const show = prev ?? cur
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const defHint = defReductionHint(show.def, economy.combat.defenseK, locale)
  // Tous les sets, toujours dans le même ordre : la hauteur du panneau ne
  // dépend pas du survol (sinon la page saute sous le curseur).
  const wornNow = activeSetsForCard(
    curItems.filter((i) => i.equippedOnId === userCardId).map((i) => i.setKey),
    setDefs,
  )
  const worn = activeSetsForCard(
    shownItems
      .filter((i) => i.equippedOnId === userCardId)
      .map((i) => i.setKey),
    setDefs,
  )
  const activeCount = worn.filter((s) => s.active).length
  const row =
    'grid grid-cols-[8px_minmax(0,1fr)_40px_46px_50px] items-center gap-1 xl:grid-cols-[8px_minmax(0,1fr)_44px_54px_54px] xl:gap-1.5'
  const head =
    'text-right font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[rgba(27,23,38,0.4)]'

  return (
    <Card
      className={cn(PANEL, 'flex flex-col gap-3 p-4 md:sticky md:top-5 xl:p-5')}
    >
      {/* Hauteur fixe : l'aperçu ne décale pas le panneau. */}
      <div className="flex h-6 min-w-0 items-center justify-between gap-2">
        <span className={KICKER}>{t('collection:workshop.statsTitle')}</span>
        {preview && <PreviewPill item={preview} />}
      </div>

      <div className="flex flex-col gap-1.5 rounded-[14px] border border-[#fde4b0] bg-[#fff7e6] px-3.5 py-3">
        <div className="flex items-center gap-2.5">
          <span className={KICKER}>{scoreLabel(build)}</span>
          <b className="ml-auto font-display text-[28px] font-extrabold leading-none text-[#d97706]">
            {formatNumber(scoreOf(show), locale)}
          </b>
          {prev && <Delta v={scoreOf(prev) - scoreOf(cur)} />}
        </div>
        {/* Hors « Conseillé », le score suit le build : la puissance reste lisible. */}
        {build !== 'advised' && (
          <div className="flex items-center gap-2 text-[12px] text-[rgba(27,23,38,0.55)]">
            <span>{t('collection:workshop.power')}</span>
            <b className="ml-auto font-display font-extrabold tabular-nums">
              {formatNumber(show.power, locale)}
            </b>
            {prev && <Delta v={prev.power - cur.power} />}
          </div>
        )}
      </div>

      <ul className="flex flex-col gap-0.5">
        <li
          className={cn(
            row,
            'mb-0.5 border-b border-[rgba(27,23,38,0.07)] px-1.5 pb-1 xl:px-2',
          )}
        >
          <span />
          <span className={cn(head, 'text-left')}>
            {t('collection:workshop.colStat')}
          </span>
          <span className={head}>{t('collection:workshop.colBase')}</span>
          <span className={head}>
            {prev
              ? t('collection:workshop.colDelta')
              : t('collection:workshop.colEquip')}
          </span>
          <span className={head}>{t('collection:workshop.colTotal')}</span>
        </li>
        {LAB_STATS.map((k) => {
          const pi = targets.indexOf(k)
          const helps = pi >= 0 || useful.includes(k)
          const g = show[k] - base[k]
          const changed = prev && Math.round(prev[k] - cur[k]) !== 0
          return (
            <li key={k}>
              <Button
                variant="transparent"
                size="bare"
                aria-pressed={pi >= 0}
                onClick={() => onToggleTarget(k)}
                style={{ '--c': statColorVar(k) } as React.CSSProperties}
                className={cn(
                  row,
                  'w-full justify-normal rounded-[9px] px-1.5 py-1.5 xl:px-2 text-sm font-normal text-text hover:bg-[rgba(27,23,38,0.04)]',
                  helps && 'bg-[color-mix(in_oklab,var(--c)_7%,white)]',
                  changed && 'bg-[#fffbeb]',
                )}
              >
                <i className="h-2 w-2 rounded-full bg-[var(--c)]" />
                <span
                  className={cn(
                    'flex min-w-0 items-center gap-[5px] truncate text-left text-[12px] text-[rgba(27,23,38,0.65)]',
                    helps && 'font-semibold text-text',
                  )}
                >
                  {STAT_LABEL[k]}
                  {pi >= 0 && (
                    <em className="grid h-4 w-4 shrink-0 place-items-center rounded-full bg-[var(--c)] font-mono text-[10px] font-bold not-italic text-white">
                      {pi + 1}
                    </em>
                  )}
                </span>
                <span className="whitespace-nowrap text-right font-mono text-[12.5px] tabular-nums text-[rgba(27,23,38,0.5)]">
                  {fmt(k, base[k])}
                </span>
                {prev ? (
                  <span className="text-right">
                    <Delta v={prev[k] - cur[k]} k={k} />
                  </span>
                ) : (
                  <span
                    className={cn(
                      'whitespace-nowrap text-right font-mono text-[12.5px] tabular-nums text-[rgba(27,23,38,0.3)]',
                      g > 0 &&
                        'font-bold text-[color-mix(in_oklab,var(--c)_75%,var(--text))]',
                    )}
                  >
                    {g > 0 ? `+${fmt(k, g)}` : '—'}
                  </span>
                )}
                <Tooltip content={k === 'def' ? defHint : undefined}>
                  <b className="whitespace-nowrap text-right font-display text-[14px] font-extrabold tabular-nums xl:text-[15px]">
                    {fmt(k, show[k])}
                  </b>
                </Tooltip>
              </Button>
            </li>
          )
        })}
      </ul>

      <p className="text-[12px] leading-snug text-[rgba(27,23,38,0.55)]">
        {t('collection:workshop.targetRowHint')}
      </p>

      <div className="flex flex-col gap-1 border-t border-[rgba(27,23,38,0.07)] pt-3">
        <div className="flex items-center justify-between">
          <span className={KICKER}>{t('collection:workshop.sets')}</span>
          <span className={KICKER}>
            {t('collection:workshop.setsActive', { count: activeCount })}
          </span>
        </div>
        {setDefs.map((def) => {
          const s = worn.find((w) => w.key === def.key)
          const count = s?.count ?? 0
          const n = Math.min(count, def.pieces)
          const before = Math.min(
            wornNow.find((w) => w.key === def.key)?.count ?? 0,
            def.pieces,
          )
          const active = s?.active ?? false
          return (
            <div
              key={def.key}
              style={{ '--s': setColor.get(def.key) } as React.CSSProperties}
              className={cn(
                '-mx-1.5 grid grid-cols-[minmax(0,1fr)_62px_44px] items-center gap-2 rounded-lg px-1.5 py-[3px] text-[13px]',
                count === 0 && before === 0 && 'opacity-45',
                before !== n && 'bg-[#fffbeb]',
              )}
            >
              <span
                className={cn(
                  'flex min-w-0 items-center gap-1 truncate text-[rgba(27,23,38,0.55)]',
                  active &&
                    'font-bold text-[color-mix(in_oklab,var(--s)_75%,var(--text))]',
                )}
              >
                {active && <Check className="h-3 w-3 shrink-0" />}
                <b className="text-text">{def.label}</b>
                <span className="truncate">{def.bonus.label}</span>
              </span>
              <span className="inline-flex justify-end gap-[3px]">
                {SEGMENT_KEYS.slice(0, def.pieces).map((key, i) => (
                  <i key={key} className={segmentClass(i, before, n)} />
                ))}
              </span>
              <span
                className={cn(
                  'text-right font-mono text-xs',
                  active &&
                    'font-bold text-[color-mix(in_oklab,var(--s)_75%,var(--text))]',
                )}
              >
                {before !== n ? `${before}→${n}` : n}/{def.pieces}
              </span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
