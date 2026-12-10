import { Lock, Sparkles, Star, Swords } from 'lucide-react'
import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import type { Card, CardVariant } from '../../api/collection.api.ts'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { RARITY_COLOR_VAR } from '../../libs/rarity.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import {
  useCardEquipmentBonuses,
  useEquipmentList,
} from '../../queries/useEquipment.ts'
import type { StatBonuses, StatCurve } from '../../utils/cardStats.ts'
import { computePower, displayStats } from '../../utils/cardStats.ts'
import type { CardStats } from '../shared/tcg-card/TcgCardFace.tsx'
import { TcgCardFace } from '../shared/tcg-card/TcgCardFace.tsx'
import { Tooltip } from '../ui/tooltip.tsx'
import { SLOT_ICONS, SLOT_LABELS, SLOT_ORDER } from './EquipmentSlotsPanel.tsx'

export const RARITY_ORDER = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
] as const

export const RARITY_COLORS: Record<string, string> = {
  COMMON: 'border-border text-text-light',
  UNCOMMON: 'border-green-500/40 text-green-400',
  RARE: 'border-blue-500/40 text-blue-400',
  EPIC: 'border-violet-500/40 text-violet-400',
  LEGENDARY: 'border-primary/50 text-primary',
}

// `common:cardRarity.*` : l'accord MASCULIN (« Commun »), celui qui qualifie
// une CARTE. Les listes d'options qui qualifient une « rareté » lisent
// `common:rarity.*` au féminin — deux jeux volontaires, voir le rapport de la
// tâche 6.
export const RARITY_LABELS: Record<string, string> = {
  COMMON: i18n.t('common:cardRarity.common'),
  UNCOMMON: i18n.t('common:cardRarity.uncommon'),
  RARE: i18n.t('common:cardRarity.rare'),
  EPIC: i18n.t('common:cardRarity.epic'),
  LEGENDARY: i18n.t('common:cardRarity.legendary'),
}

export const RARITY_CHIP_ACTIVE: Record<string, string> = {
  COMMON: 'border-border text-text-light bg-border/20',
  UNCOMMON: 'border-green-500 text-green-400 bg-green-500/10',
  RARE: 'border-blue-500 text-blue-400 bg-blue-500/10',
  EPIC: 'border-violet-500 text-violet-400 bg-violet-500/10',
  LEGENDARY: 'border-primary text-primary bg-primary/10',
}

type Props = {
  card: Card
  /** Vernis affiché sur la face. */
  variant: CardVariant
  /** Vernis débloqués : ils font la puissance, pas le vernis affiché. */
  finishes: CardVariant[]
  quantity: number
  isOwned: boolean
  // Identifiant de la carte possédée : sert à récupérer ses bonus d'équipement
  // pour que la puissance affichée corresponde au panneau de détail.
  userCardId?: string | null
  level?: number | null
  palier?: number | null
  isNew?: boolean
  isWishlisted?: boolean
  // Carte verrouillée par un duel en cours : le recyclage, la conversion en
  // poussière et l'ascension la refuseront. Le badge le dit AVANT la
  // tentative plutôt que par un message d'erreur après coup.
  isEngaged?: boolean
  // Réserve d'ascension activée : les doublons sont gardés hors du chaudron
  // et du recyclage. Le cadenas se greffe sur la pastille ×N, au même coin.
  isReserved?: boolean
  // Clé rendue à `onClick` : le parent passe un gestionnaire stable au lieu
  // d'une flèche par tuile, sinon `memo` ne sert à rien.
  entryKey: string
  onClick: (entryKey: string) => void
}

/**
 * Stats de la face de carte : finales, base hors équipement, et puissance.
 *
 * Hors composant à dessein — ces trois calculs conditionnels faisaient franchir
 * à `CollectionCard` le seuil de complexité cognitive.
 */
function cardFaceStats(
  input: {
    card: Props['card']
    level: number
    finishes: CardVariant[]
    palier: number
    bonuses: StatBonuses
    curve: StatCurve
  } | null,
): {
  stats: CardStats | null
  power: number | null
} {
  if (input === null) {
    return { stats: null, power: null }
  }
  const { card, level, finishes, palier, bonuses, curve } = input
  const stats = displayStats(card, level, finishes, palier, bonuses, curve)
  return {
    stats,
    power: computePower({
      hp: stats.pv,
      atk: stats.atq,
      def: stats.def,
      spd: stats.vit,
    }),
  }
}

/**
 * Teinte de l'icône sur fond blanc : la couleur de rareté seule est trop
 * claire à cette taille (le violet épique surtout), on la fonce vers sa
 * déclinaison sombre.
 */
function rarityInk(rarity: string): string {
  const key = rarity.toLowerCase()
  return `color-mix(in oklab, var(--rarity-${key}) 55%, var(--rarity-${key}-dark))`
}

/**
 * Pastilles des pièces portées, une par emplacement occupé, dans l'ordre des
 * emplacements de la fiche : l'icône dit l'emplacement, sa couleur la rareté
 * de la pièce. L'infobulle nomme chaque pièce.
 */
function EquippedBadges({ userCardId }: { userCardId: string }) {
  const { t } = useTranslation('collection')
  const { data } = useEquipmentList()
  const equipped = useMemo(() => {
    const items = (data?.items ?? []).filter(
      (i) => i.equippedOnId === userCardId,
    )
    return items.sort(
      (a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot),
    )
  }, [data, userCardId])

  if (equipped.length === 0) {
    return null
  }

  const label = t('collection:card.equippedTitle', { count: equipped.length })
  return (
    <Tooltip
      side="left"
      content={
        <div className="flex flex-col gap-1">
          <span className="font-semibold">{label}</span>
          {equipped.map((item) => (
            <span key={item.id} className="text-text-light">
              {SLOT_LABELS[item.slot]} ·{' '}
              <span style={{ color: RARITY_COLOR_VAR[item.rarity] }}>
                {item.name}
              </span>
            </span>
          ))}
        </div>
      }
    >
      <span
        role="img"
        aria-label={label}
        className="absolute -right-1.5 top-7 z-[6] flex flex-col gap-1"
      >
        {equipped.map((item) => {
          const Icon = SLOT_ICONS[item.slot]
          return (
            <span
              key={item.id}
              className="inline-flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] bg-card shadow-[0_2px_6px_rgba(27,23,38,0.3)]"
              style={{
                borderColor: RARITY_COLOR_VAR[item.rarity],
                color: rarityInk(item.rarity),
              }}
            >
              <Icon className="h-3 w-3" strokeWidth={2.5} />
            </span>
          )
        })}
      </span>
    </Tooltip>
  )
}

/**
 * Pastille du coin haut droit : le nombre d'exemplaires, et le cadenas de la
 * réserve d'ascension quand elle est active (seul s'il n'y a pas de doublon).
 * Elle s'élargit vers la gauche, loin des pastilles d'équipement en dessous.
 */
function QuantityBadge({
  quantity,
  isReserved,
}: {
  quantity: number
  isReserved: boolean
}) {
  const { t } = useTranslation('collection')
  const badge = (
    <span
      className={cn(
        'absolute -right-1.5 -top-1.5 z-[6] inline-flex h-6 min-w-6 items-center justify-center gap-0.5 rounded-full bg-[#1b1726] font-display text-[10px] font-extrabold leading-none text-white shadow-[0_3px_8px_rgba(27,23,38,0.4),0_0_0_1.5px_#fcfbf9]',
        isReserved && 'px-1.5 ring-[1.5px] ring-primary',
      )}
    >
      {isReserved && (
        <Lock
          role="img"
          aria-label={t('collection:card.reservedTitle')}
          className="h-2.5 w-2.5 text-primary"
          strokeWidth={3}
        />
      )}
      {quantity > 1 && `×${quantity}`}
    </span>
  )
  if (!isReserved) {
    return badge
  }
  return (
    <Tooltip side="top" content={t('collection:card.reservedTitle')}>
      {badge}
    </Tooltip>
  )
}

export const CollectionCard = memo(function CollectionCard({
  card,
  variant,
  finishes,
  quantity,
  isOwned,
  userCardId,
  level,
  palier,
  isNew,
  isWishlisted,
  isEngaged,
  isReserved,
  entryKey,
  onClick,
}: Props) {
  const { t } = useTranslation('collection')
  const locale = currentLocale()
  // Bonus d'équipement de cette carte (vides si non possédée ou si l'équipement
  // n'est pas le nôtre — ex. collection d'un autre joueur).
  const bonuses = useCardEquipmentBonuses(userCardId ?? '')
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { stats, power } = cardFaceStats(
    isOwned && level && palier
      ? { card, level, finishes, palier, bonuses, curve: economy.card }
      : null,
  )

  const shownLevel = isOwned ? (level ?? null) : null

  return (
    <button
      type="button"
      className="group relative block w-full cursor-pointer text-left transition-transform duration-200 hover:-translate-y-1 hover:z-[2]"
      onClick={() => onClick(entryKey)}
    >
      <div className="relative aspect-[2/3]">
        <TcgCardFace
          rarity={card.rarity}
          name={card.name}
          setName={card.set.name}
          imageUrl={card.imageUrl}
          variant={variant}
          isOwned={isOwned}
          compact
          level={shownLevel}
          element={card.element}
          archetype={card.archetype}
          stats={isOwned ? stats : null}
        />

        {isOwned && power !== null && (
          <span className="pointer-events-none absolute top-1.5 left-1/2 z-[6] inline-flex -translate-x-1/2 items-center gap-1 rounded-sm border-[0.5px] border-white bg-[#1b1726]/92 px-2 py-[3px] font-display text-[10px] font-extrabold leading-none tabular-nums text-white shadow-[0_2px_6px_rgba(27,23,38,0.45)]">
            <Swords className="h-2.5 w-2.5 text-primary" />
            {formatNumber(power, locale)}
          </span>
        )}

        {isOwned && userCardId && <EquippedBadges userCardId={userCardId} />}

        {isOwned && isNew && (
          <span className="absolute -left-2 -top-2 z-[6] inline-flex items-center gap-1.5 rounded-full bg-[linear-gradient(135deg,#34d399,#16a34a)] px-[10px] py-[5px] font-mono text-[9.5px] font-extrabold leading-none tracking-[0.1em] text-white shadow-[0_5px_14px_-3px_rgba(22,163,74,0.65),0_0_0_2px_#fcfbf9]">
            <Sparkles className="h-2.5 w-2.5" />
            {t('collection:card.newBadge')}
          </span>
        )}

        {isWishlisted && (
          <span
            title={t('collection:card.wishlistedTitle')}
            className="absolute -left-1.5 -top-1.5 z-[6] inline-flex h-6 w-6 items-center justify-center rounded-full bg-[linear-gradient(135deg,#fbbf24,#d97706)] text-white shadow-[0_3px_8px_rgba(217,119,6,0.5),0_0_0_1.5px_#fcfbf9]"
          >
            <Star className="h-3 w-3" fill="currentColor" />
          </span>
        )}

        {isOwned && (quantity > 1 || isReserved) && (
          <QuantityBadge quantity={quantity} isReserved={!!isReserved} />
        )}

        {isEngaged && (
          <span
            title={t('collection:card.engagedTitle')}
            className="pointer-events-none absolute -bottom-2 left-1/2 z-[6] inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-primary/50 bg-card px-2 py-[4px] font-mono text-[9.5px] font-extrabold leading-none tracking-[0.08em] text-primary shadow-[0_3px_8px_rgba(27,23,38,0.25)]"
          >
            <Swords className="h-2.5 w-2.5" />
            {t('collection:card.engagedBadge')}
          </span>
        )}
      </div>
    </button>
  )
})
