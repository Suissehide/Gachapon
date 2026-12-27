import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { EquipmentInstance } from '../../api/equipment.api.ts'
import { useMediaQuery } from '../../hooks/useMediaQuery.ts'
import { RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { cn } from '../../libs/utils.ts'
import { statColorVar } from '../../utils/cardStats.ts'
import { SLOT_ICONS } from '../collection/EquipmentSlotsPanel.tsx'
import { Checkbox } from '../ui/input.tsx'
import { PopoverContent, PopoverRoot, PopoverTrigger } from '../ui/popover.tsx'
import { Sheet, SheetContent, SheetTitle } from '../ui/sheet.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import {
  formatValue,
  mainStat,
  RARITY_VARS,
  statLabel,
} from './EquipmentDropCard.tsx'

const MAX_SUBSTATS = 4

/** « Niv. 7 », ou « MAX » une fois la pièce au plafond. */
function LevelChip({ item }: { item: EquipmentInstance }) {
  const { t } = useTranslation('equipment')
  const atMax = item.nextUpgradeCost === null
  return (
    <span
      className={cn(
        'rounded-md px-1.5 py-0.5 font-display text-[11px] font-extrabold whitespace-nowrap',
        atMax
          ? 'bg-[linear-gradient(135deg,var(--rarity-legendary-light),var(--rarity-legendary))] text-[var(--rarity-legendary-dark)]'
          : 'bg-surface-2 text-text-light',
      )}
    >
      {atMax ? t('tile.max') : t('tile.level', { level: item.level })}
    </span>
  )
}

function SlotBadge({
  item,
  size,
}: {
  item: EquipmentInstance
  size: 'sm' | 'md'
}) {
  const Icon = SLOT_ICONS[item.slot]
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center bg-[linear-gradient(140deg,var(--rar),var(--rar-dark))] text-white',
        size === 'sm'
          ? 'h-[34px] w-[34px] rounded-[10px]'
          : 'h-10 w-10 rounded-xl',
      )}
    >
      <Icon className={size === 'sm' ? 'h-[18px] w-[18px]' : 'h-5 w-5'} />
    </span>
  )
}

/**
 * Fiche compacte affichée au survol d'une tuile : de quoi juger une pièce sans
 * cliquer. Aucune action ici — survoler ne doit rien pouvoir déclencher.
 */
function MiniSheet({
  item,
  equipLevelScale,
}: {
  item: EquipmentInstance
  equipLevelScale: number
}) {
  const { t } = useTranslation('equipment')
  const main = mainStat(item, equipLevelScale)
  return (
    <div className="w-[216px]" style={RARITY_VARS[item.rarity] as never}>
      <div className="flex items-center gap-1.5">
        <span className="min-w-0 flex-1 font-display text-[13.5px] leading-tight font-extrabold text-text">
          {item.name}
        </span>
        <LevelChip item={item} />
      </div>
      <div className="mt-1 flex items-center gap-1.5">
        <span className="rounded-full bg-[var(--rar)] px-1.5 py-0.5 font-mono text-[8px] font-extrabold tracking-[0.12em] text-white">
          {(RARITY_LABEL_FR[item.rarity] ?? item.rarity).toUpperCase()}
        </span>
        <span className="font-mono text-[8.5px] font-bold tracking-[0.1em] text-[color-mix(in_oklab,var(--rar)_72%,var(--text-light))]">
          {item.setLabel.toUpperCase()}
        </span>
      </div>
      {main && (
        <div
          className="mt-2 flex items-baseline rounded-[9px] px-2.5 py-1.5"
          style={
            {
              '--sc': statColorVar(main.key),
              background: 'color-mix(in oklab, var(--sc) 10%, var(--card))',
            } as React.CSSProperties
          }
        >
          <span className="font-display text-[11.5px] font-bold text-[color-mix(in_oklab,var(--sc)_70%,var(--text))]">
            {statLabel(main.key)}
          </span>
          <span className="ml-auto font-display text-[17px] font-extrabold tabular-nums text-text">
            {formatValue(main.key, main.value)}
          </span>
        </div>
      )}
      {item.substats.length > 0 && (
        <ul className="mt-1 flex flex-col gap-0.5">
          {item.substats.slice(0, MAX_SUBSTATS).map((s) => (
            <li
              key={s.key}
              className="flex items-center gap-1.5 px-1 py-0.5"
              style={{ '--sc': statColorVar(s.key) } as React.CSSProperties}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--sc)]" />
              <span className="text-[11px] font-semibold text-text-light">
                {statLabel(s.key)}
              </span>
              <span className="ml-auto font-display text-[11.5px] font-extrabold tabular-nums text-text">
                {formatValue(s.key, s.value)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-1.5 text-[10.5px] font-semibold text-text-light">
        {item.equippedOnId ? (
          <>
            {t('tile.equippedOnLabel')}{' '}
            <span className="font-extrabold text-text">
              {item.equippedOnCardName ?? '…'}
            </span>
          </>
        ) : (
          t('tile.notEquipped')
        )}
      </p>
    </div>
  )
}

/**
 * Tuile d'inventaire : emplacement, niveau, stat principale et nombre de
 * sous-stats. Survol → fiche compacte ; clic → fiche complète épinglée avec
 * ses actions (`sheet`). La case de vente vit à côté du bouton, jamais
 * dedans : un contrôle interactif ne s'imbrique pas dans un autre.
 */
export function EquipmentTile({
  item,
  equipLevelScale,
  selected,
  selectionActive,
  wantedSubstats,
  onSelectedChange,
  sheet,
}: {
  item: EquipmentInstance
  equipLevelScale: number
  selected: boolean
  /** Une sélection existe : les cases restent visibles sur toutes les tuiles. */
  selectionActive: boolean
  /** Sous-stats cherchées : celles de la pièce s'affichent sur la tuile. */
  wantedSubstats: string[]
  onSelectedChange: (checked: boolean) => void
  /** Fiche complète, avec ses actions, ouverte au clic. */
  sheet: ReactNode
}) {
  const { t } = useTranslation('equipment')
  const [open, setOpen] = useState(false)
  // Une fiche de 310 px ne tient pas à côté d'une tuile de téléphone.
  const onPhone = useMediaQuery('(max-width: 767px)')
  const main = mainStat(item, equipLevelScale)
  const subs = item.substats.length
  const found = item.substats.filter((s) => wantedSubstats.includes(s.key))

  return (
    <div
      className={cn(
        'group relative rounded-[14px] transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
        selected &&
          'shadow-[0_0_0_2px_var(--card),0_0_0_4px_color-mix(in_oklab,var(--destructive)_55%,transparent)]',
      )}
      style={RARITY_VARS[item.rarity] as React.CSSProperties}
    >
      <PopoverRoot open={open} onOpenChange={setOpen}>
        <Tooltip
          side="right"
          delayDuration={120}
          hoverable={false}
          // La bulle est portée dans <body> : sans ces variables, `--rar` y
          // est indéfinie et la bordure retombait sur la couleur du texte.
          style={
            {
              ...RARITY_VARS[item.rarity],
              '--tip-bg': 'var(--card)',
              '--tip-border':
                'color-mix(in oklab, var(--rar) 28%, var(--border))',
            } as React.CSSProperties
          }
          className="pointer-events-none rounded-[13px] px-3 py-2.5 shadow-[0_12px_26px_-14px_rgba(27,23,38,0.3)]"
          content={
            open ? null : (
              <MiniSheet item={item} equipLevelScale={equipLevelScale} />
            )
          }
        >
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={t('tile.openAria', { name: item.name })}
              className={cn(
                'flex w-full flex-col gap-1.5 rounded-[14px] border-[1.5px] p-2.5 text-left transition-[box-shadow,border-color] duration-200',
                'border-[color-mix(in_oklab,var(--rar)_35%,transparent)] bg-[linear-gradient(165deg,color-mix(in_oklab,var(--rar)_9%,var(--card)),var(--card)_60%)]',
                'group-hover:border-[color-mix(in_oklab,var(--rar)_60%,transparent)] group-hover:shadow-[0_10px_22px_-14px_color-mix(in_oklab,var(--rar)_70%,transparent)]',
                open &&
                  'border-[color-mix(in_oklab,var(--rar)_60%,transparent)] shadow-[0_0_0_3px_color-mix(in_oklab,var(--rar)_22%,transparent)]',
              )}
            >
              <span className="flex items-center justify-between">
                <SlotBadge item={item} size="sm" />
                <LevelChip item={item} />
              </span>
              {main && (
                <span
                  style={
                    {
                      '--sc': statColorVar(main.key),
                    } as React.CSSProperties
                  }
                >
                  <span className="block font-display text-[19px] leading-none font-extrabold tabular-nums text-text">
                    {formatValue(main.key, main.value)}
                  </span>
                  <span className="block truncate text-[10.5px] font-bold text-[color-mix(in_oklab,var(--sc)_75%,var(--text))]">
                    {statLabel(main.key)}
                  </span>
                </span>
              )}
              {found.length > 0 && (
                <span className="flex flex-col gap-0.5">
                  {found.map((s) => (
                    <span
                      key={s.key}
                      style={
                        { '--sc': statColorVar(s.key) } as React.CSSProperties
                      }
                      className="flex items-center gap-1 rounded-md bg-[color-mix(in_oklab,var(--sc)_12%,var(--card))] px-1.5 py-0.5 text-[10.5px] font-semibold text-text-light"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        {statLabel(s.key)}
                      </span>
                      <b className="font-display font-extrabold tabular-nums text-text">
                        {formatValue(s.key, s.value)}
                      </b>
                    </span>
                  ))}
                </span>
              )}
              <span
                role="img"
                className={cn(
                  'flex gap-[3px]',
                  // Laisse la case de vente sous les sous-stats affichées.
                  found.length > 0 && 'min-h-5 items-center',
                )}
                aria-label={t('drop.substats', { count: subs })}
              >
                {Array.from({ length: MAX_SUBSTATS }, (_, i) => (
                  <i
                    // biome-ignore lint/suspicious/noArrayIndexKey: jauge fixe de 4 crans
                    key={i}
                    className={cn(
                      'h-1 w-3.5 rounded-sm',
                      i < subs ? 'bg-[var(--rar)]' : 'bg-text/10',
                    )}
                  />
                ))}
              </span>
            </button>
          </PopoverTrigger>
        </Tooltip>
        {!onPhone && (
          <PopoverContent
            side="right"
            align="start"
            className="w-[310px] border-0 bg-transparent p-0 shadow-none"
          >
            {sheet}
          </PopoverContent>
        )}
      </PopoverRoot>

      {onPhone && (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] rounded-t-2xl"
            aria-describedby={undefined}
          >
            <SheetTitle className="sr-only">{item.name}</SheetTitle>
            <div className="px-4 pt-14 pb-6">{sheet}</div>
          </SheetContent>
        </Sheet>
      )}

      {item.equippedOnId && (
        <Tooltip
          content={t('tile.equippedOnTitle', {
            name: item.equippedOnCardName ?? '…',
          })}
        >
          <span className="absolute -top-1.5 left-2 grid h-5 w-5 place-items-center rounded-md bg-[linear-gradient(135deg,var(--primary),var(--secondary))] font-display text-[10px] font-extrabold text-white shadow-[0_0_0_2px_var(--card)]">
            {t('tile.equippedBadge')}
          </span>
        </Tooltip>
      )}
      {!item.equippedOnId && (
        <span
          className={cn(
            'absolute right-2 bottom-2 transition-opacity duration-150',
            selected || selectionActive
              ? 'opacity-100'
              : // Sans survol (tactile), la case reste visible.
                'opacity-0 group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100',
          )}
        >
          <Checkbox
            aria-label={t('card.selectAria', { name: item.name })}
            checked={selected}
            onChange={(e) => onSelectedChange(e.target.checked)}
          />
        </span>
      )}
    </div>
  )
}
