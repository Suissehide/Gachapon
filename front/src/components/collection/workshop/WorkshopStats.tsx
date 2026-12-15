import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentSetDefinition,
} from '../../../api/equipment.api.ts'
import { currentLocale } from '../../../i18n/index.ts'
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
  type AdviceRole,
  LAB_STATS,
  type LabStat,
  type LabTotals,
} from '../../../utils/equipWorkshop.ts'
import { Button } from '../../ui/button.tsx'
import { Card } from '../../ui/card.tsx'
import { Tooltip } from '../../ui/tooltip.tsx'
import { fmt, KICKER, PANEL, STAT_LABEL } from './workshopShared.ts'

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
 * Statistiques de la carte : puissance, base / équipement / total par stat,
 * et les 7 sets. Survoler une pièce affiche l'écart. Un clic sur une stat la
 * vise (3 au plus) : le tri « Meilleur gain » et le conseil s'en servent.
 */
export function WorkshopStats({
  cur,
  prev,
  previewName,
  base,
  prio,
  onTogglePrio,
  adviceRole,
  isDefaultPrio,
  onResetPrio,
  shownItems,
  userCardId,
  setDefs,
  setColor,
}: {
  cur: LabTotals
  prev: LabTotals | null
  previewName: string | null
  base: LabTotals
  prio: LabStat[]
  onTogglePrio: (k: LabStat) => void
  adviceRole: AdviceRole
  isDefaultPrio: boolean
  onResetPrio: () => void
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
  const worn = activeSetsForCard(
    shownItems
      .filter((i) => i.equippedOnId === userCardId)
      .map((i) => i.setKey),
    setDefs,
  )
  const activeCount = worn.filter((s) => s.active).length
  const row =
    'grid grid-cols-[8px_minmax(0,1fr)_38px_46px_54px_38px] items-center gap-1 xl:grid-cols-[8px_minmax(0,1fr)_44px_50px_50px_46px] xl:gap-1.5'
  const head =
    'text-right font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[rgba(27,23,38,0.4)]'

  return (
    <Card
      className={cn(PANEL, 'flex flex-col gap-3 p-4 md:sticky md:top-5 xl:p-5')}
    >
      {/* Hauteur fixe : l'aperçu ne décale pas le panneau. */}
      <div className="flex h-6 min-w-0 items-center justify-between gap-2">
        <span className={KICKER}>{t('collection:workshop.statsTitle')}</span>
        {previewName && (
          <span className="min-w-0 truncate rounded-full border border-[#fde68a] bg-[#fffbeb] px-2.5 py-0.5 text-[11.5px] font-bold text-[#92400e]">
            {t('collection:workshop.previewOf', { name: previewName })}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2.5 rounded-[14px] border border-[#fde4b0] bg-[#fff7e6] px-3.5 py-3">
        <span className={KICKER}>{t('collection:workshop.power')}</span>
        <b className="ml-auto font-display text-[28px] font-extrabold leading-none text-[#d97706]">
          {formatNumber(show.power, locale)}
        </b>
        {prev && <Delta v={prev.power - cur.power} />}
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
          <span className={head}>{t('collection:workshop.colEquip')}</span>
          <span className={head}>{t('collection:workshop.colTotal')}</span>
          <span />
        </li>
        {LAB_STATS.map((k) => {
          const pi = prio.indexOf(k)
          const g = show[k] - base[k]
          const changed = prev && Math.round(prev[k] - cur[k]) !== 0
          return (
            <li key={k}>
              <Button
                variant="transparent"
                size="bare"
                aria-pressed={pi >= 0}
                title={t('collection:workshop.prioRowHint')}
                onClick={() => onTogglePrio(k)}
                style={{ '--c': statColorVar(k) } as React.CSSProperties}
                className={cn(
                  row,
                  'w-full justify-normal rounded-[9px] px-1.5 py-1.5 xl:px-2 text-sm font-normal text-text hover:bg-[rgba(27,23,38,0.04)]',
                  pi >= 0 && 'bg-[color-mix(in_oklab,var(--c)_7%,white)]',
                  changed && 'bg-[#fffbeb]',
                )}
              >
                <i className="h-2 w-2 rounded-full bg-[var(--c)]" />
                <span
                  className={cn(
                    'flex min-w-0 items-center gap-[5px] truncate text-left text-[13px] text-[rgba(27,23,38,0.65)]',
                    pi >= 0 && 'font-semibold text-text',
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
                <span
                  className={cn(
                    'whitespace-nowrap text-right font-mono text-[12.5px] tabular-nums text-[rgba(27,23,38,0.3)]',
                    g > 0 &&
                      'font-bold text-[color-mix(in_oklab,var(--c)_75%,var(--text))]',
                  )}
                >
                  {g > 0 ? `+${fmt(k, g)}` : '—'}
                </span>
                <Tooltip content={k === 'def' ? defHint : undefined}>
                  <b className="whitespace-nowrap text-right font-display text-[14px] font-extrabold tabular-nums xl:text-[15px]">
                    {fmt(k, show[k])}
                  </b>
                </Tooltip>
                <span className="text-right">
                  {prev && <Delta v={prev[k] - cur[k]} k={k} />}
                </span>
              </Button>
            </li>
          )
        })}
      </ul>

      <p className="text-[12px] leading-snug text-[rgba(27,23,38,0.55)]">
        {t(`collection:workshop.advice.${adviceRole}`)}{' '}
        {isDefaultPrio ? (
          <span>{t('collection:workshop.prioRowHint')}</span>
        ) : (
          <Button
            variant="link"
            className="h-auto p-0 text-[12px] font-bold text-[#b45309]"
            onClick={onResetPrio}
          >
            {t('collection:workshop.prioReset')}
          </Button>
        )}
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
          const active = s?.active ?? false
          return (
            <div
              key={def.key}
              style={{ '--s': setColor.get(def.key) } as React.CSSProperties}
              className={cn(
                'grid grid-cols-[minmax(0,1fr)_62px_30px] items-center gap-2 py-[3px] text-[13px]',
                count === 0 && 'opacity-45',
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
                  <i
                    key={key}
                    className={cn(
                      'h-1.5 w-3.5 rounded-[3px]',
                      i < n
                        ? 'bg-[var(--s)]'
                        : 'bg-[color-mix(in_oklab,var(--s)_16%,white)]',
                    )}
                  />
                ))}
              </span>
              <span
                className={cn(
                  'text-right font-mono text-xs',
                  active &&
                    'font-bold text-[color-mix(in_oklab,var(--s)_75%,var(--text))]',
                )}
              >
                {n}/{def.pieces}
              </span>
            </div>
          )
        })}
      </div>
    </Card>
  )
}
