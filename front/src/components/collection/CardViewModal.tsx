import { Link } from '@tanstack/react-router'
import { Recycle, Sparkles, Star, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import {
  ARCHETYPE_ICONS,
  archetypeName,
} from '../../constants/archetypes.constant.ts'
import type { CardVariant } from '../../constants/card.constant'
import type { UserCard } from '../../constants/card.constant.ts'
import {
  type CardArchetype,
  type CardElement,
  ELEMENT_COLOR,
  ELEMENT_ICON,
  ELEMENT_LABELS,
  isAstralElement,
} from '../../constants/card.constant.ts'
import { cn } from '../../libs/utils.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import { useCardEquipmentBonuses } from '../../queries/useEquipment.ts'
import type { WishlistResponse } from '../../queries/useWishlist.ts'
import { useToggleWishlist, useWishlist } from '../../queries/useWishlist.ts'
import type { StatBonuses, StatCurve } from '../../utils/cardStats.ts'
import { displayStats } from '../../utils/cardStats.ts'
import { ReserveToggle } from '../alchemy/ReserveToggle.tsx'
import { CardDisplay } from '../shared/tcg-card/CardDisplay.tsx'
import type { CardStats } from '../shared/tcg-card/TcgCardFace.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import { RARITY_LABELS } from './CollectionCard.tsx'
import { CombatPanel } from './CombatPanel.tsx'
import { type DisplayEntry, hasFinishes } from './collectionEntries.ts'
import { EquipmentSlotsPanel } from './EquipmentSlotsPanel.tsx'
import { FinishRow } from './FinishRow.tsx'

type Props = {
  entry: DisplayEntry | null
  onClose: () => void
  onRecycle: () => void
  onPickFinish: (userCard: UserCard, finish: CardVariant) => void
}

const RARITY_HEX: Record<string, string> = {
  COMMON: '#6b7280',
  UNCOMMON: '#22c55e',
  RARE: '#3b82f6',
  EPIC: '#8b5cf6',
  LEGENDARY: '#f59e0b',
}

/**
 * Bouton bascule : c'est la SEULE façon de retirer un vœu dans toute l'app.
 * Le désactiver quand la carte est souhaitée rendrait les emplacements
 * définitifs — plus aucun moyen de changer de carte une fois pleins.
 *
 * LIGHT/DARK (possédée ou non) n'est jamais vouable — le backend refuse
 * (`wishlist.astralCardNotWishable`). La condition vit ici, pas dans
 * `CardViewModal`, qui frôle le seuil de complexité cognitive.
 */
function WishlistButton({
  element,
  isWishlisted,
  loading,
  onToggle,
}: {
  element: CardElement | null
  isWishlisted: boolean
  loading: boolean
  onToggle: () => void
}) {
  const { t } = useTranslation('collection')
  if (isAstralElement(element)) {
    return null
  }
  const label = isWishlisted
    ? t('collection:detail.removeWish')
    : t('collection:detail.setWish')
  // Icône à côté de la croix plutôt qu'un bouton sur sa propre ligne : le vœu
  // est une bascule secondaire, l'infobulle en donne le libellé.
  return (
    <Tooltip content={label}>
      <Button
        variant="ghost"
        size="icon"
        disabled={loading}
        onClick={onToggle}
        aria-label={label}
        aria-pressed={isWishlisted}
        className={cn(
          'shrink-0 rounded-[10px] bg-[rgba(27,23,38,0.06)] text-[rgba(27,23,38,0.55)] hover:bg-[rgba(27,23,38,0.12)] hover:text-text',
          isWishlisted &&
            'bg-primary/12 text-primary-dark shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_45%,transparent)] hover:bg-primary/18 hover:text-primary-dark',
        )}
      >
        <Star
          className="h-4 w-4"
          fill={isWishlisted ? 'currentColor' : 'none'}
        />
      </Button>
    </Tooltip>
  )
}

/**
 * Bandeau sous l'en-tête : vernis à gauche, exemplaires possédés et recyclage
 * à droite. Hors composant : `CardViewModal` frôle le seuil de complexité.
 */
function OwnedStrip({
  entry,
  onPickFinish,
  onRecycle,
}: {
  entry: DisplayEntry
  onPickFinish: (userCard: UserCard, finish: CardVariant) => void
  onRecycle: () => void
}) {
  const { t } = useTranslation('collection')
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { card, quantity, userCard } = entry
  if (!userCard) {
    return null
  }
  return (
    <div className="mt-3.5 flex items-center justify-between gap-3 rounded-[14px] border border-[rgba(27,23,38,0.06)] bg-surface-2 px-3 py-2.5">
      {hasFinishes(card.rarity) ? (
        <FinishRow
          className="mt-0 justify-start px-0"
          finishes={userCard.finishes}
          shown={userCard.displayedFinish}
          onPick={(finish) => onPickFinish(userCard, finish)}
        />
      ) : (
        <span />
      )}
      <div className="flex items-center gap-2.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-text-light/70">
          {t('collection:detail.ownedLabel')}
        </span>
        <b className="font-display text-lg font-extrabold tabular-nums text-text">
          ×{quantity}
        </b>
        <ReserveToggle
          userCardId={userCard.id}
          reserved={userCard.alchemyReserve}
          reserve={Math.max(0, economy.card.maxPalier - userCard.palier)}
          className="h-8 w-8 rounded-[9px]"
        />
        {quantity > 1 && (
          <Tooltip content={t('collection:detail.recycle')}>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={onRecycle}
              aria-label={t('collection:detail.recycle')}
              className="rounded-[9px] bg-[rgba(27,23,38,0.06)] text-[rgba(27,23,38,0.55)] hover:bg-[rgba(27,23,38,0.12)] hover:text-text"
            >
              <Recycle className="h-[15px] w-[15px]" />
            </Button>
          </Tooltip>
        )}
      </div>
    </div>
  )
}

/**
 * LIGHT/DARK non possédée : seule source, la capsule astrale. La condition
 * vit ici (pas dans `CardViewModal`, qui frôle le seuil de complexité
 * cognitive), d'où le `null` interne plutôt qu'un `&&` à l'appel.
 */
function AstralHint({
  isOwned,
  element,
}: {
  isOwned: boolean
  element: CardElement | null
}) {
  const { t } = useTranslation('collection')
  if (isOwned || !isAstralElement(element)) {
    return null
  }
  return (
    <div className="mt-3 flex items-center gap-2 rounded-[11px] border border-[color-mix(in_oklab,var(--astral)_35%,transparent)] bg-[color-mix(in_oklab,var(--astral)_10%,transparent)] px-3 py-2 text-[13px] text-text">
      <Sparkles className="h-4 w-4 shrink-0 text-astral" />
      <span>
        {t('collection:detail.astralHint')}{' '}
        <Link
          to="/shop"
          className="font-semibold text-astral underline-offset-2 hover:underline"
        >
          {t('collection:detail.astralHintLink')}
        </Link>
      </span>
    </div>
  )
}

/** Hors composant : `CardViewModal` frôle le seuil de complexité cognitive. */
function isWished(
  wishlist: WishlistResponse | undefined,
  cardId: string,
): boolean {
  return wishlist?.cards.some((c) => c.id === cardId) ?? false
}

/**
 * Stats de la face de carte, équipement compris. Hors composant comme
 * `isWished` : `CardViewModal` frôle le seuil de complexité cognitive.
 */
function faceStats(
  input: {
    card: DisplayEntry['card']
    level: number
    finishes: CardVariant[]
    palier: number
    bonuses: StatBonuses
    curve: StatCurve
  } | null,
): CardStats | null {
  if (input === null) {
    return null
  }
  const { card, level, finishes, palier, bonuses, curve } = input
  return displayStats(card, level, finishes, palier, bonuses, curve)
}

export function CardViewModal({
  entry,
  onClose,
  onRecycle,
  onPickFinish,
}: Props) {
  // Hooks must be called unconditionally — before any early return.
  const { t } = useTranslation(['collection', 'common'])
  const { data: wishlist } = useWishlist()
  const { mutate: toggleWishlist, isPending: settingWishlist } =
    useToggleWishlist()
  const bonuses = useCardEquipmentBonuses(entry?.userCard?.id ?? '')
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()

  // Échap ferme, où que soit le focus. `defaultPrevented` : une modale Radix
  // ouverte par-dessus (elle écoute en capture et marque l'évènement) ferme
  // seule, sans emporter celle-ci.
  const open = entry !== null
  useEffect(() => {
    if (!open) {
      return
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!entry) {
    return null
  }

  const { card, variant, quantity, isOwned, userCard } = entry
  const isWishlisted = isWished(wishlist, card.id)
  const rarityHex = RARITY_HEX[card.rarity] ?? RARITY_HEX.COMMON

  const panelStyle = { '--rar': rarityHex } as CSSProperties

  const stats = faceStats(
    isOwned && userCard
      ? {
          card,
          level: userCard.level,
          finishes: userCard.finishes,
          palier: userCard.palier,
          bonuses,
          curve: economy.card,
        }
      : null,
  )

  return (
    <div className="fixed inset-x-0 bottom-0 top-[var(--topbar-h)] z-[100] overflow-y-auto bg-black/65">
      <div className="relative flex min-h-full items-center justify-center overflow-clip px-4 py-10">
        {/* Backdrop as a button: clicking beside the card closes. Out of the
         * tab order and hidden from screen readers — Escape and the X button
         * already cover the keyboard. */}
        <Button
          variant="transparent"
          size="bare"
          tabIndex={-1}
          aria-hidden
          onClick={onClose}
          className="absolute inset-0 cursor-default rounded-none"
        />
        {/* Click-through layout: only the card and the panel take the pointer,
         * the gaps between them fall through to the backdrop. */}
        <div className="pointer-events-none relative flex flex-wrap items-center justify-center gap-8 animate-in fade-in-0 zoom-in-95 duration-300 md:gap-10">
          <div className="pointer-events-auto">
            <CardDisplay
              rarity={card.rarity}
              name={card.name}
              setName={card.set.name}
              imageUrl={card.imageUrl}
              variant={variant}
              isOwned={isOwned}
              interactive
              large
              showAura
              level={userCard?.level ?? null}
              stats={stats}
              element={card.element}
              archetype={card.archetype}
            />
          </div>

          <Card
            className="pointer-events-auto relative z-[1] flex max-h-[calc(100dvh-var(--topbar-h)-5rem)] w-full max-w-[400px] flex-col overflow-y-auto overscroll-contain rounded-[22px] border-[rgba(27,23,38,0.06)] p-6 shadow-[0_2px_0_rgba(27,23,38,0.03),0_30px_60px_-28px_rgba(27,23,38,0.4)] md:w-[400px]"
            style={panelStyle}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 flex-col items-start gap-1">
                <h2 className="font-display text-2xl font-extrabold leading-none -tracking-[0.02em] text-text">
                  {card.name}
                </h2>
                <p className="text-[13px] leading-tight text-text-light">
                  {card.set.name}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className="whitespace-nowrap rounded-full border px-2.75 py-1.25 font-mono text-[10px] font-bold uppercase tracking-[0.12em]"
                    style={{
                      color: rarityHex,
                      backgroundColor: `color-mix(in oklab, ${rarityHex} 14%, white)`,
                      borderColor: `color-mix(in oklab, ${rarityHex} 45%, transparent)`,
                    }}
                  >
                    {RARITY_LABELS[card.rarity]}
                  </span>
                  {card.element && <ElementChip element={card.element} />}
                  <ArchetypeChip archetype={card.archetype} />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <WishlistButton
                  element={card.element}
                  isWishlisted={isWishlisted}
                  loading={settingWishlist}
                  onToggle={() =>
                    toggleWishlist({ cardId: card.id, wished: isWishlisted })
                  }
                />
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  aria-label={t('common:a11y.close')}
                  className="shrink-0 rounded-[10px] bg-[rgba(27,23,38,0.06)] text-[rgba(27,23,38,0.55)] hover:bg-[rgba(27,23,38,0.12)] hover:text-text"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <AstralHint isOwned={isOwned} element={card.element} />

            {/* Vernis + exemplaires possédés + recyclage, sur une ligne */}
            {isOwned && (
              <OwnedStrip
                entry={entry}
                onPickFinish={onPickFinish}
                onRecycle={onRecycle}
              />
            )}

            {/* Combat (stats, level/palier, level-up, ascend, spell) */}
            {isOwned && entry.userCard && (
              <CombatPanel
                userCardId={entry.userCard.id}
                card={card}
                finishes={entry.userCard.finishes}
                quantity={quantity}
                level={entry.userCard.level}
                palier={entry.userCard.palier}
              />
            )}

            {/* Equipment slots */}
            {isOwned && entry.userCard && (
              <EquipmentSlotsPanel
                userCardId={entry.userCard.id}
                rarityHex={rarityHex}
              />
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

// Element chip — sits next to the rarity chip in the recap header and borrows
// its shape, so the two read as one row of tags; only the accent colour and the
// leading pictogram change.
function ArchetypeChip({ archetype }: { archetype: CardArchetype }) {
  const Icon = ARCHETYPE_ICONS[archetype]
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-border bg-background px-2.75 py-1.25 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-text">
      <Icon className="h-3 w-3" />
      {archetypeName(archetype)}
    </span>
  )
}

function ElementChip({ element }: { element: CardElement }) {
  const hex = ELEMENT_COLOR[element]
  const Icon = ELEMENT_ICON[element]
  return (
    <span
      className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.75 py-1.25 font-mono text-[10px] font-bold uppercase tracking-[0.12em]"
      style={{
        color: hex,
        backgroundColor: `color-mix(in oklab, ${hex} 14%, white)`,
        borderColor: `color-mix(in oklab, ${hex} 45%, transparent)`,
      }}
    >
      <Icon className="h-3 w-3" />
      {ELEMENT_LABELS[element]}
    </span>
  )
}
