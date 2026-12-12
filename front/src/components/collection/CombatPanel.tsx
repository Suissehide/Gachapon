import {
  ChevronsUp,
  Coins,
  Crosshair,
  Droplets,
  Flame,
  Heart,
  Loader2,
  Lock,
  Play,
  Shield,
  Sparkles,
  Star,
  Sword,
  Swords,
  Target,
  TrendingUp,
  Wand2,
  Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { EconomyConfig } from '../../api/economy.api'
import type { Card, CardVariant } from '../../constants/card.constant'
import i18n, { currentLocale } from '../../i18n/index.ts'
import { formatNumber } from '../../libs/utils.ts'
import { useAscendCard } from '../../queries/useAscendCard'
import { useCardSpell, useSpellDemo } from '../../queries/useCardSpell.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig'
import {
  useCardEquipmentBonuses,
  useCardStuffStats,
} from '../../queries/useEquipment'
import { useLevelUpCard } from '../../queries/useLevelUpCard'
import { useSkillTree } from '../../queries/useSkills.ts'
import { useAuthStore } from '../../stores/auth.store'
import {
  computePower,
  defReductionHint,
  displayStatBases,
  dustCostNextLevel,
  finalSpeed,
  finalStatWithBonuses,
  goldCostNextLevel,
  isAtTopOfPalier,
  maxLevelInPalier,
  statColorVar,
  totalLevelCosts,
} from '../../utils/cardStats'
import { SpellDemo } from '../battle/grid/SpellDemo.tsx'
import { SpellLines } from '../battle/grid/SpellLines.tsx'
import { Button } from '../ui/button'
import { Popup, PopupContent, PopupTitle } from '../ui/popup.tsx'
import { Tooltip } from '../ui/tooltip.tsx'

type Props = {
  userCardId: string
  card: Card
  finishes: CardVariant[]
  quantity: number
  level: number
  palier: number
}

// Miroir de `applyPercentDiscount` (back) : remise bornée à 0–100 %.
function discounted(cost: number, discountPct = 0): number {
  const pct = Math.min(100, Math.max(0, discountPct))
  return Math.max(0, Math.round(cost * (1 - pct / 100)))
}

/**
 * Le plus haut niveau du palier que les réserves permettent d'atteindre d'un
 * coup, avec son coût total (remise appliquée au total, comme le serveur).
 * `null` quand cela ne fait pas au moins deux niveaux : le bouton principal
 * suffit alors.
 */
function bulkLevelTarget({
  level,
  palierMax,
  rarity,
  economyCard,
  goldDiscount,
  dustDiscount,
  gold,
  dust,
}: {
  level: number
  palierMax: number
  rarity: Props['card']['rarity']
  economyCard: EconomyConfig['card']
  goldDiscount?: number
  dustDiscount?: number
  gold: number
  dust: number
}): { target: number; gold: number; dust: number } | null {
  let best: { target: number; gold: number; dust: number } | null = null
  for (let to = level + 1; to <= palierMax; to++) {
    const raw = totalLevelCosts(level, to, rarity, economyCard)
    const cost = {
      gold: discounted(raw.gold, goldDiscount),
      dust: discounted(raw.dust, dustDiscount),
    }
    if (cost.gold > gold || cost.dust > dust) {
      break
    }
    best = { target: to, ...cost }
  }
  return best && best.target >= level + 2 ? best : null
}

/** Coût du niveau suivant, ressources suffisantes, et montée groupée possible. */
function levelUpState(a: {
  atTop: boolean
  level: number
  palierMax: number
  rarity: Props['card']['rarity']
  economyCard: EconomyConfig['card']
  goldDiscount?: number
  dustDiscount?: number
  gold: number
  dust: number
}) {
  if (a.atTop) {
    return {
      goldCost: 0,
      dustCost: 0,
      goldOk: true,
      dustOk: true,
      canLevel: false,
      bulk: null,
    }
  }
  const goldCost = discounted(
    goldCostNextLevel(a.level, a.rarity, a.economyCard),
    a.goldDiscount,
  )
  const dustCost = discounted(
    dustCostNextLevel(a.level, a.rarity, a.economyCard),
    a.dustDiscount,
  )
  const goldOk = a.gold >= goldCost
  const dustOk = a.dust >= dustCost
  return {
    goldCost,
    dustCost,
    goldOk,
    dustOk,
    canLevel: goldOk && dustOk,
    bulk: bulkLevelTarget(a),
  }
}

export function CombatPanel({
  userCardId,
  card,
  finishes,
  quantity,
  level,
  palier,
}: Props) {
  const { t } = useTranslation(['collection', 'common', 'combat'])
  const locale = currentLocale()
  const user = useAuthStore((s) => s.user)
  const fetchMe = useAuthStore((s) => s.fetchMe)
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { data: skillState } = useSkillTree()
  const dustDiscount = skillState?.effects?.upgradeDustDiscount
  const goldDiscount = skillState?.effects?.cardLevelGoldDiscount

  const levelUp = useLevelUpCard()
  const ascend = useAscendCard()
  const [working, setWorking] = useState(false)

  const palierMax = maxLevelInPalier(palier)
  const atTop = isAtTopOfPalier(level, palier)
  const atMaxPalier = palier >= economy.card.maxPalier
  const { goldCost, dustCost, goldOk, dustOk, canLevel, bulk } = levelUpState({
    atTop,
    level,
    palierMax,
    rarity: card.rarity,
    economyCard: economy.card,
    goldDiscount,
    dustDiscount,
    gold: user?.gold ?? 0,
    dust: user?.dust ?? 0,
  })
  const canAscend = atTop && !atMaxPalier && quantity > 1

  const { data: spell } = useCardSpell(card.code, palier)
  const [demoOpen, setDemoOpen] = useState(false)
  const demo = useSpellDemo(card.code, palier, level, demoOpen)
  // Le serveur ne connaît que le code de la carte : on l'habille ici.
  const demoBattle = useMemo(
    () =>
      demo.data && {
        ...demo.data,
        teamA: demo.data.teamA.map((u, i) =>
          i === 0
            ? { ...u, name: card.name, imageUrl: card.imageUrl }
            : { ...u, name: t('collection:combatPanel.spellDemoAlly') },
        ),
        teamB: demo.data.teamB.map((u, i) => ({
          ...u,
          name: t('combat:dummy.name', { n: i + 1 }),
        })),
      },
    [demo.data, card.name, card.imageUrl, t],
  )

  // Bonus de set (2/4 pièces) inclus, pas seulement catalogue+substats — la
  // fiche de carte doit afficher les mêmes stats que le combat réel
  // (equipped-card-stats.ts, back).
  const classicBonuses = useCardEquipmentBonuses(userCardId)
  const stuffStats = useCardStuffStats(userCardId)
  const hp = Math.round(
    finalStatWithBonuses(
      card.baseHp,
      level,
      finishes,
      palier,
      classicBonuses.hp,
      economy.card,
    ),
  )
  const atk = Math.round(
    finalStatWithBonuses(
      card.baseAtk,
      level,
      finishes,
      palier,
      classicBonuses.atk,
      economy.card,
    ),
  )
  const def = Math.round(
    finalStatWithBonuses(
      card.baseDef,
      level,
      finishes,
      palier,
      classicBonuses.def,
      economy.card,
    ),
  )
  const spd = Math.round(finalSpeed(card.baseSpd, classicBonuses.spd))
  const power = computePower({ hp, atk, def, spd })

  // Part propre à la CARTE (niveau, vernis, palier), équipement exclu. Au
  // survol de la grille, chaque tuile se scinde en « base + apport » : le
  // joueur voit ce qu'il doit à son stuff et ce qu'il garde en le retirant.
  // La bascule est en CSS (`group-hover`) et non en état React : un `<div>`
  // porteur de onMouseEnter serait un élément statique rendu interactif.
  const bases = displayStatBases(card, level, finishes, palier, economy.card)

  const onLevelUp = async (targetLevel = level + 1) => {
    setWorking(true)
    try {
      await levelUp.mutateAsync({ userCardId, targetLevel })
      await fetchMe()
    } finally {
      setWorking(false)
    }
  }

  const onAscend = async () => {
    setWorking(true)
    try {
      await ascend.mutateAsync({ userCardId })
      await fetchMe()
    } finally {
      setWorking(false)
    }
  }

  return (
    <>
      {/* Bloc Combat : niveau, palier et puissance en tête, jauge du palier,
          stats, puis l'action (monter, ascensionner ou maximum atteint). */}
      <section className="mt-4 rounded-[18px] border border-[#fde4b0] bg-[linear-gradient(180deg,#fffaf2,var(--card)_60%)] p-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]">
              {t('collection:combatPanel.levelPalier', { palier })}
            </span>
            <div className="mt-0.5 font-display text-[32px] font-extrabold leading-none -tracking-[0.01em] text-text">
              <span
                key={level}
                className="inline-block animate-[cardStatPop_0.55s_cubic-bezier(0.25,1.6,0.4,1)]"
              >
                {level}
              </span>
              <span className="text-[18px] text-[rgba(27,23,38,0.35)]">
                {' '}
                / {palierMax}
              </span>
            </div>
          </div>
          <div className="text-right">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]">
              {t('collection:combatPanel.power')}
            </span>
            <div className="mt-1 flex items-center justify-end gap-1.5 font-display text-[22px] font-extrabold tabular-nums text-[#d97706]">
              <Swords className="h-4 w-4" />
              {formatNumber(power, locale)}
            </div>
          </div>
        </div>
        <div
          className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[rgba(245,158,11,0.14)]"
          aria-hidden
        >
          <div
            className="h-full rounded-full bg-linear-to-r from-[#fbbf24] to-[#f59e0b] transition-[width] duration-500"
            style={{ width: `${Math.min(100, (level / palierMax) * 100)}%` }}
          />
        </div>

        {/* Stats — accents pris dans `statColorVar`. Au survol du bloc,
            chaque tuile qui a un apport d'équipement passe au socle et
            affiche l'apport dessous : la ligne s'agrandit le temps du
            survol. La bascule est en CSS (`group-hover`). */}
        <div className="group mt-3.5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <StatTile
              icon={<Heart className="h-3.5 w-3.5" />}
              label={t('common:stats.hp')}
              value={hp}
              base={bases.pv}
              accent={statColorVar('hp')}
            />
            <StatTile
              icon={<Sword className="h-3.5 w-3.5" />}
              label={t('common:stats.atk')}
              value={atk}
              base={bases.atq}
              accent={statColorVar('atk')}
            />
            <StatTile
              icon={<Shield className="h-3.5 w-3.5" />}
              label={t('common:stats.def')}
              value={def}
              base={bases.def}
              accent={statColorVar('def')}
              hint={defReductionHint(def, economy.combat.defenseK, locale)}
            />
            <StatTile
              icon={<Zap className="h-3.5 w-3.5" />}
              label={t('common:stats.spd')}
              value={spd}
              base={bases.vit}
              accent={statColorVar('spd')}
            />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-x-2 gap-y-1.5">
            <StatTile
              compact
              icon={<Target className="h-3.5 w-3.5" />}
              label={t('common:stats.critRate')}
              value={stuffStats.critRate}
              base={economy.combat.baseCritRate}
              suffix="%"
              accent={statColorVar('critRate')}
            />
            <StatTile
              compact
              icon={<Flame className="h-3.5 w-3.5" />}
              label={t('common:stats.critDmg')}
              value={stuffStats.critDmg}
              base={economy.combat.baseCritDmg}
              suffix="%"
              accent={statColorVar('critDmg')}
            />
            <StatTile
              compact
              icon={<Crosshair className="h-3.5 w-3.5" />}
              label={t('common:stats.armorPenShort')}
              value={stuffStats.armorPen}
              base={economy.combat.baseArmorPen}
              suffix="%"
              accent={statColorVar('armorPen')}
            />
            <StatTile
              compact
              icon={<Droplets className="h-3.5 w-3.5" />}
              label={t('common:stats.lifesteal')}
              value={stuffStats.lifesteal}
              base={economy.combat.baseLifesteal}
              suffix="%"
              accent={statColorVar('lifesteal')}
            />
          </div>
        </div>

        {/* Level-up button */}
        {!atTop && (
          <LevelUpAction
            working={working}
            canLevel={canLevel}
            nextLevel={level + 1}
            goldCost={goldCost}
            dustCost={dustCost}
            goldOk={goldOk}
            dustOk={dustOk}
            onLevelUp={() => onLevelUp()}
          />
        )}
        {bulk && (
          <BulkLevelUpAction
            working={working}
            target={bulk.target}
            toPalierMax={bulk.target === palierMax}
            goldCost={bulk.gold}
            dustCost={bulk.dust}
            onLevelUp={() => onLevelUp(bulk.target)}
          />
        )}

        <PalierAction
          atTop={atTop}
          atMaxPalier={atMaxPalier}
          canAscend={canAscend}
          quantity={quantity}
          working={working}
          onAscend={onAscend}
        />
      </section>

      {spell && (
        <div className="mt-3 flex items-start gap-3 rounded-[14px] border border-[rgba(27,23,38,0.06)] bg-surface-2 px-3.5 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-primary/12 text-primary-dark">
            <Wand2 className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]">
              {t('collection:combatPanel.spellLabel')}
            </p>
            <p className="text-sm font-bold text-text">
              {locale === 'fr' ? spell.nameFr : spell.nameEn}
            </p>
            <SpellLines
              className="mt-1"
              lines={locale === 'fr' ? spell.linesFr : spell.linesEn}
              kinds={spell.kinds}
            />
          </div>
          <Tooltip content={t('collection:combatPanel.spellDemo')}>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setDemoOpen(true)}
              aria-label={t('collection:combatPanel.spellDemo')}
              className="shrink-0 rounded-[10px] bg-[rgba(27,23,38,0.06)] text-[rgba(27,23,38,0.6)] hover:bg-[rgba(27,23,38,0.12)] hover:text-text"
            >
              <Play className="h-4 w-4" />
            </Button>
          </Tooltip>
          {/* La démo vit dans un portail : sa place ici ne compte pas. */}
          <Popup open={demoOpen} onOpenChange={setDemoOpen}>
            <PopupContent size="xl" className="p-4 sm:p-6">
              <PopupTitle>
                {locale === 'fr' ? spell.nameFr : spell.nameEn}
              </PopupTitle>
              <div className="mt-3">
                {demoBattle ? (
                  <SpellDemo
                    battle={demoBattle}
                    lines={locale === 'fr' ? spell.linesFr : spell.linesEn}
                    kinds={spell.kinds}
                  />
                ) : (
                  <p className="py-16 text-center text-sm text-text-light">
                    {demo.isError
                      ? t('collection:combatPanel.spellDemoError')
                      : t('collection:combatPanel.spellDemoLoading')}
                  </p>
                )}
              </div>
            </PopupContent>
          </Popup>
        </div>
      )}
    </>
  )
}

/**
 * Fin de palier : ascensionner (un doublon consommé) ou maximum atteint.
 * Hors de `CombatPanel`, qui dépassait le seuil de complexité cognitive.
 */
function PalierAction({
  atTop,
  atMaxPalier,
  canAscend,
  quantity,
  working,
  onAscend,
}: {
  atTop: boolean
  atMaxPalier: boolean
  canAscend: boolean
  quantity: number
  working: boolean
  onAscend: () => void
}) {
  const { t } = useTranslation('collection')
  if (!atTop) {
    return null
  }
  return (
    <>
      {/* Ascend */}
      {atTop && !atMaxPalier && (
        <div className="mt-3.5">
          <Button
            onClick={onAscend}
            disabled={!canAscend || working}
            className="h-auto w-full justify-center rounded-[14px] bg-linear-to-br from-[#8b5cf6] to-[#ec4899] px-[18px] py-[14px] text-[15.5px] font-bold text-white shadow-[0_12px_26px_-10px_rgba(139,92,246,0.6)] hover:-translate-y-[1px] hover:from-[#8b5cf6] hover:to-[#ec4899] disabled:cursor-not-allowed disabled:border disabled:border-[rgba(27,23,38,0.08)] disabled:bg-[#eceae4] disabled:bg-none disabled:text-[rgba(27,23,38,0.45)] disabled:opacity-100 disabled:shadow-none"
          >
            <Star className="h-[17px] w-[17px]" />
            {working
              ? t('collection:combatPanel.ascendPending')
              : t('collection:combatPanel.ascend')}
          </Button>
          {!canAscend && quantity <= 1 && (
            <div className="mt-2.5 flex items-center gap-[7px] px-0.5 text-[13px] font-semibold text-[#dc2626]">
              <Lock className="h-[13px] w-[13px] flex-shrink-0" />
              {t('collection:combatPanel.duplicateRequired')}
            </div>
          )}
        </div>
      )}

      {atMaxPalier && atTop && (
        <div className="mt-3.5 rounded-[14px] border border-[#fcd34d] bg-[#fff7ed] px-4 py-3 text-center text-[13px] font-semibold text-[#d97706]">
          {t('collection:combatPanel.maxReached')}
        </div>
      )}
    </>
  )
}

function StatTile({
  icon,
  label,
  value,
  base,
  accent,
  suffix,
  hint,
  compact = false,
}: {
  icon: ReactNode
  label: string
  value: number
  /** Valeur hors équipement. Sert la lecture « base + apport » au survol. */
  base?: number
  accent: string
  suffix?: string
  /** Infobulle au survol de la tuile (ex. réduction de dégâts de la DEF). */
  hint?: string
  /** Stat secondaire (critique, pénétration, vol de vie) : tuile plus petite. */
  compact?: boolean
}) {
  const locale = currentLocale()
  // Toute valeur de stat est entière depuis l'arrondi à la source.
  const total = Math.round(value)
  const socle = base === undefined ? total : Math.round(base)
  const apport = total - socle
  // On ne scinde que s'il y a un apport : « 250 + 0 » n'apprend rien, et une
  // carte sans équipement garderait une ligne bruyante.
  const scindable = apport !== 0
  const fmt = (n: number) => `${formatNumber(n, locale)}${suffix ?? ''}`

  const valueNode = (
    <>
      <span className={scindable ? 'group-hover:hidden' : undefined}>
        {fmt(total)}
      </span>
      {scindable && (
        // Au survol : le socle, et l'apport de l'équipement dessous.
        <span className="hidden group-hover:block">
          {fmt(socle)}
          <span
            className={`block ${compact ? 'text-[11px]' : 'text-[13px]'}`}
            style={{ color: accent }}
          >
            {apport > 0 ? '+' : '−'}
            {fmt(Math.abs(apport))}
          </span>
        </span>
      )}
    </>
  )

  if (compact) {
    // Stat secondaire : une ligne, libellé à gauche et valeur à droite — en
    // quatre colonnes, les libellés (« Taux crit. ») étaient tronqués.
    return (
      <Tooltip content={hint}>
        <div className="flex min-w-0 items-start justify-between gap-2 rounded-[10px] bg-[rgba(27,23,38,0.035)] px-2.5 py-1.5">
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] leading-5 text-[rgba(27,23,38,0.6)]">
            <span className="flex shrink-0" style={{ color: accent }}>
              {icon}
            </span>
            <span className="truncate">{label}</span>
          </span>
          <span className="shrink-0 text-right font-display text-[14px] font-extrabold leading-5 tabular-nums text-text">
            {valueNode}
          </span>
        </div>
      </Tooltip>
    )
  }

  return (
    <Tooltip content={hint}>
      <div className="flex min-w-0 flex-col gap-1 self-start rounded-[12px] border border-[rgba(27,23,38,0.07)] bg-card px-2.5 py-2.5">
        <span className="flex min-w-0 items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-[rgba(27,23,38,0.5)]">
          {/* Pastille : l'icône dans un carré teinté à la couleur de la stat. */}
          <span
            className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px]"
            style={{
              color: accent,
              backgroundColor: `color-mix(in oklab, ${accent} 15%, var(--card))`,
            }}
          >
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </span>
        <span className="font-display text-[19px] font-extrabold leading-tight tabular-nums text-text">
          {valueNode}
        </span>
      </div>
    </Tooltip>
  )
}

function CostItem({
  icon,
  value,
  ok,
}: {
  icon: ReactNode
  value: number
  ok: boolean
}) {
  return (
    <span
      className={
        ok
          ? 'inline-flex items-center gap-1'
          : 'inline-flex items-center gap-1 font-extrabold text-[#dc2626]'
      }
    >
      {icon} {value}
    </span>
  )
}

/**
 * Trois phrases complètes plutôt qu'une liste assemblée : « Pas assez » +
 * « d'or » / « de poussière » ne se recollait qu'en français — l'ordre des
 * compléments et l'élision ne se traduisent pas mot à mot.
 */
function missingResourcesKey(goldOk: boolean, dustOk: boolean): string | null {
  if (!goldOk && !dustOk) {
    return 'collection:combatPanel.missingBoth'
  }
  if (!goldOk) {
    return 'collection:combatPanel.missingGold'
  }
  if (!dustOk) {
    return 'collection:combatPanel.missingDust'
  }
  return null
}

/**
 * Montée groupée : jusqu'au plus haut niveau abordable du palier, en un clic
 * et une seule transaction, au lieu d'enchaîner les « niveau suivant ».
 */
function BulkLevelUpAction({
  working,
  target,
  toPalierMax,
  goldCost,
  dustCost,
  onLevelUp,
}: {
  working: boolean
  target: number
  toPalierMax: boolean
  goldCost: number
  dustCost: number
  onLevelUp: () => void
}) {
  return (
    <Button
      variant="amberSoft"
      onClick={onLevelUp}
      disabled={working}
      className="mt-2 h-auto w-full justify-between gap-3 rounded-[14px] px-4 py-[11px] text-[14px]"
    >
      <span className="inline-flex min-w-0 items-center gap-2 whitespace-nowrap">
        <ChevronsUp className="h-4 w-4 shrink-0" />
        <span className="truncate">
          {i18n.t('collection:combatPanel.levelUpBulk', { level: target })}
        </span>
        {toPalierMax && (
          <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-px font-mono text-[9.5px] font-extrabold tracking-[0.1em]">
            {i18n.t('collection:combatPanel.levelUpMaxTag')}
          </span>
        )}
      </span>
      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary/10 px-[11px] py-[5px] font-mono text-xs">
        <CostItem icon={<Coins className="h-3 w-3" />} value={goldCost} ok />
        <CostItem icon={<Sparkles className="h-3 w-3" />} value={dustCost} ok />
      </span>
    </Button>
  )
}

function LevelUpAction({
  working,
  canLevel,
  nextLevel,
  goldCost,
  dustCost,
  goldOk,
  dustOk,
  onLevelUp,
}: {
  working: boolean
  canLevel: boolean
  nextLevel: number
  goldCost: number
  dustCost: number
  goldOk: boolean
  dustOk: boolean
  onLevelUp: () => void
}) {
  const missingKey = missingResourcesKey(goldOk, dustOk)
  // Click feedback — replays the press animation on every click (bumping the
  // key remounts the animated node so the keyframe restarts from 0).
  const [pressKey, setPressKey] = useState(0)
  const handleClick = () => {
    setPressKey((k) => k + 1)
    onLevelUp()
  }
  return (
    <div className="mt-3.5">
      <Button
        key={pressKey}
        onClick={handleClick}
        disabled={!canLevel || working}
        className={`h-auto w-full justify-between rounded-[14px] bg-gradient-to-br from-[#f59e0b] to-[#f97316] px-[18px] py-[15px] text-[15.5px] font-bold text-white shadow-[0_12px_26px_-10px_rgba(245,158,11,0.55)] hover:-translate-y-[1px] hover:from-[#f59e0b] hover:to-[#f97316] hover:shadow-[0_12px_26px_-10px_rgba(245,158,11,0.55)] active:scale-[0.98] disabled:cursor-not-allowed disabled:border disabled:border-[rgba(27,23,38,0.08)] disabled:bg-[#eceae4] disabled:bg-none disabled:text-[rgba(27,23,38,0.45)] disabled:opacity-100 disabled:shadow-none ${
          pressKey > 0 ? 'animate-[cardLevelUpPress_0.32s_ease]' : ''
        }`}
      >
        <span className="inline-flex items-center gap-2 whitespace-nowrap">
          {working ? (
            <Loader2 className="h-[17px] w-[17px] animate-spin" />
          ) : (
            <TrendingUp className="h-[17px] w-[17px]" />
          )}
          {working
            ? i18n.t('collection:combatPanel.levelUpPending')
            : i18n.t('collection:combatPanel.levelUpTo', { level: nextLevel })}
        </span>
        <span
          className={
            canLevel
              ? 'inline-flex items-center gap-2 rounded-full bg-white/20 px-[11px] py-[5px] font-mono text-xs'
              : 'inline-flex items-center gap-2 rounded-full bg-[rgba(27,23,38,0.06)] px-[11px] py-[5px] font-mono text-xs'
          }
        >
          <CostItem
            icon={<Coins className="h-3 w-3" />}
            value={goldCost}
            ok={goldOk}
          />
          <CostItem
            icon={<Sparkles className="h-3 w-3" />}
            value={dustCost}
            ok={dustOk}
          />
        </span>
      </Button>
      {!canLevel && missingKey !== null && (
        <div className="mt-2.5 flex items-center gap-[7px] px-0.5 text-[13px] font-semibold text-[#dc2626]">
          <Lock className="h-[13px] w-[13px] flex-shrink-0" />
          {i18n.t(missingKey)}
        </div>
      )}
    </div>
  )
}
