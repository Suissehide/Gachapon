// Emplacements et grille de cartes des fenêtres de composition d'équipe.
import { useVirtualizer } from '@tanstack/react-virtual'
import { Check, Sparkles, Swords, X } from 'lucide-react'
import { memo, useRef, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  CardArchetype,
  CardElement,
} from '../../constants/card.constant.ts'
import { currentLocale } from '../../i18n/index.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import { TcgCardFace } from '../shared/tcg-card/TcgCardFace.tsx'
import { Button, buttonVariants } from '../ui/button.tsx'

/** Ce que la fenêtre a besoin de savoir d'une carte pour la montrer. */
export type PickerCard = {
  id: string
  name: string
  rarity: string
  setName: string
  imageUrl: string | null
  variant?: string | null
  level?: number | null
  element?: CardElement | null
  archetype?: CardArchetype | null
}

function fmt(n: number): string {
  return formatNumber(n, currentLocale())
}

// Renders a compact TcgCardFace + level badge overlay in an aspect-2/3 tile.
// `size` controls the tile width; TcgCardFace stretches to fill.
function MiniCardFace({
  card,
  power,
  extra,
}: {
  card: PickerCard
  power?: number
  extra?: React.ReactNode
}) {
  return (
    <div className="relative aspect-[2/3] w-full">
      {/* Niveau ET élément confiés à la carte, qui les empile en colonne — le
          niveau puis l'élément dessous. Le badge de niveau était dessiné ici,
          au même endroit que la colonne de la carte. */}
      <TcgCardFace
        rarity={card.rarity}
        name={card.name}
        setName={card.setName}
        imageUrl={card.imageUrl}
        variant={card.variant}
        isOwned
        compact
        level={card.level}
        element={card.element}
        archetype={card.archetype}
      />
      {power !== undefined && (
        <span className="pointer-events-none absolute left-1/2 top-1.5 z-20 inline-flex -translate-x-1/2 items-center gap-1 rounded-sm border-[0.5px] border-white bg-[#1b1726]/92 px-1.5 py-[3px] font-display text-[10px] font-extrabold leading-none tabular-nums text-white shadow-[0_2px_6px_rgba(27,23,38,0.45)]">
          <Swords className="h-2.5 w-2.5 text-primary" />
          {fmt(power)}
        </span>
      )}
      {extra}
    </div>
  )
}

export function Slot({
  index,
  card,
  power,
  onRemove,
  selected = false,
  onSelect,
}: {
  index: number
  card: PickerCard | null
  power?: number
  onRemove: () => void
  /** La carte est choisie pour être déplacée sur le plateau. */
  selected?: boolean
  onSelect?: () => void
}) {
  const { t } = useTranslation('team')
  if (!card) {
    return (
      <div className="flex aspect-[2/3] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[rgba(27,23,38,0.18)] bg-white text-text-light/40">
        <Sparkles className="h-4 w-4" />
        <span className="font-mono text-[9px] font-bold uppercase tracking-[0.14em]">
          {t('combatTeamPopup.slotLabel', { n: index + 1 })}
        </span>
      </div>
    )
  }

  return (
    <div
      className={cn(
        'rounded-xl transition-transform',
        selected && '-translate-y-1 ring-2 ring-primary ring-offset-2',
      )}
    >
      <MiniCardFace
        card={card}
        power={power}
        extra={
          <>
            {onSelect && (
              <Button
                type="button"
                variant="ghost"
                onClick={onSelect}
                aria-pressed={selected}
                aria-label={t('combatTeamPopup.moveCardAriaLabel', {
                  name: card.name,
                })}
                className="absolute inset-0 z-10 h-full w-full rounded-xl p-0 hover:bg-transparent"
              />
            )}
            <Button
              type="button"
              variant="destructive"
              size="icon-sm"
              onClick={onRemove}
              aria-label={t('combatTeamPopup.removeCardAriaLabel')}
              className="absolute right-1.5 top-1.5 z-30 rounded-full shadow-md hover:scale-105"
            >
              <X className="h-3 w-3" />
            </Button>
          </>
        }
      />
    </div>
  )
}

const RosterTile = memo(function RosterTile({
  card,
  power,
  active,
  disabled,
  onToggle,
}: {
  card: PickerCard
  power?: number
  active: boolean
  disabled: boolean
  onToggle: (userCardId: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onToggle(card.id)}
      disabled={disabled}
      aria-pressed={active}
      // rounded-[8px] matches TcgCardFace compact's outer radius so the amber
      // ring wraps the card cleanly; ring-offset gives the "extend out" look.
      className={cn(
        'group relative rounded-[8px] transition-transform focus:outline-none',
        disabled
          ? 'cursor-not-allowed opacity-40'
          : 'cursor-pointer hover:-translate-y-0.5',
        active && 'ring-[3px] ring-primary ring-offset-2 ring-offset-[#fbf8f3]',
      )}
    >
      <MiniCardFace
        card={card}
        power={power}
        extra={
          active ? (
            <span
              aria-hidden
              className={cn(
                buttonVariants({ variant: 'default', size: 'icon-sm' }),
                'pointer-events-none absolute right-1.5 top-1.5 z-30 rounded-full shadow-md',
              )}
            >
              <Check className="h-3 w-3" />
            </span>
          ) : undefined
        }
      />
    </button>
  )
})

// Colonnes de la grille : 4, 5 dès `sm`, 6 dès `md` (points de rupture Tailwind).
const COLUMN_QUERIES = [
  ['(min-width: 48rem)', 6],
  ['(min-width: 40rem)', 5],
  ['(min-width: 25rem)', 4],
] as const

function subscribeColumns(onChange: () => void) {
  const lists = COLUMN_QUERIES.map(([q]) => window.matchMedia(q))
  for (const l of lists) {
    l.addEventListener('change', onChange)
  }
  return () => {
    for (const l of lists) {
      l.removeEventListener('change', onChange)
    }
  }
}

function readColumns(): number {
  return COLUMN_QUERIES.find(([q]) => window.matchMedia(q).matches)?.[1] ?? 3
}

/**
 * Grille virtualisée : une collection compte des centaines de cartes, chacune
 * lourde (holo, auras) ; seules les rangées visibles sont montées.
 */
export function RosterGrid({
  roster,
  powerById,
  selectedIds,
  maxSize,
  onToggle,
}: {
  roster: PickerCard[]
  powerById?: Map<string, number>
  selectedIds: string[]
  /** Taille de l'équipe : au-delà, les cartes non choisies se grisent. */
  maxSize: number
  onToggle: (userCardId: string) => void
}) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const columns = useSyncExternalStore(subscribeColumns, readColumns)
  const rowCount = Math.ceil(roster.length / columns)
  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 180,
    overscan: 2,
  })
  const full = selectedIds.length >= maxSize

  return (
    // p-2 gives room for the active tile's ring-offset (3px ring +
    // 2px offset) so it isn't clipped by the overflow-hidden that
    // overflow-y-auto implicitly forces on the horizontal axis.
    <div ref={scrollRef} className="max-h-[40vh] overflow-y-auto p-2">
      <div className="relative" style={{ height: virtualizer.getTotalSize() }}>
        {virtualizer.getVirtualItems().map((row) => (
          <div
            key={row.key}
            ref={virtualizer.measureElement}
            data-index={row.index}
            className="absolute inset-x-0 top-0 grid gap-4 pb-4"
            style={{
              gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
              transform: `translateY(${row.start}px)`,
            }}
          >
            {roster
              .slice(row.index * columns, (row.index + 1) * columns)
              .map((uc) => {
                const active = selectedIds.includes(uc.id)
                return (
                  <RosterTile
                    key={uc.id}
                    card={uc}
                    power={powerById?.get(uc.id)}
                    active={active}
                    disabled={!active && full}
                    onToggle={onToggle}
                  />
                )
              })}
          </div>
        ))}
      </div>
    </div>
  )
}
