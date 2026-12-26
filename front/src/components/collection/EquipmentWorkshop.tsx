import type { TFunction } from 'i18next'
import { Repeat, ShieldOff, Trash2, Zap } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import type {
  EquipmentInstance,
  EquipmentMilestone,
  EquipmentSetDefinition,
  EquipmentSlot,
  SubstatKey,
} from '../../api/equipment.api.ts'
import type { UserCard } from '../../constants/card.constant.ts'
import { CAMPAIGN_TEAM_KEY } from '../../constants/combatTeam.constant.ts'
import { TOAST_SEVERITY } from '../../constants/ui.constant.ts'
import { useToast } from '../../hooks/useToast.ts'
import { currentLocale } from '../../i18n/index.ts'
import { RARITY_COLOR_VAR, RARITY_LABEL_FR } from '../../libs/rarity.ts'
import { cn, formatNumber } from '../../libs/utils.ts'
import { useCombatTeam } from '../../queries/useCombatTeam.ts'
import {
  DEFAULT_ECONOMY,
  useEconomyConfig,
} from '../../queries/useEconomyConfig.ts'
import {
  useApplyLoadout,
  useEquipItem,
  useEquipmentList,
  useEquipmentSets,
  useSalvageGold,
  useSalvageItems,
  useSetColorByKey,
  useUnequipAll,
  useUnequipItem,
  useUpgradeItem,
} from '../../queries/useEquipment.ts'
import { useAuthStore } from '../../stores/auth.store.ts'
import {
  scaledBaseBonus,
  statColorVar,
  stuffBaseline,
} from '../../utils/cardStats.ts'
import {
  adviseLoadout,
  type BuildId,
  type BuildWeights,
  buildScore,
  buildWeights,
  type LabContext,
  type LabStat,
  type LabTotals,
  labBase,
  labTotals,
  toggleTarget,
  usefulStats,
  withPiece,
} from '../../utils/equipWorkshop.ts'
import { PageHeader } from '../shared/PageHeader.tsx'
import { ActionBar, ActionBarDangerButton } from '../ui/actionBar.tsx'
import { Button } from '../ui/button.tsx'
import { Card } from '../ui/card.tsx'
import { RarityDot } from './CollectionFilters.tsx'
import {
  SLOT_LABELS,
  SLOT_ORDER,
  SwapEquipmentPopup,
} from './EquipmentSlotsPanel.tsx'
import { AdvicePopup, type AdvicePreview } from './workshop/AdvicePopup.tsx'
import { BuildBar } from './workshop/BuildBar.tsx'
import { PieceDetail, PieceRow } from './workshop/PieceRow.tsx'
import { SlotTiles } from './workshop/SlotTiles.tsx'
import {
  ACTIVATES_SET,
  DEFAULT_FILTER,
  type WorkshopFilter,
  WorkshopFilters,
} from './workshop/WorkshopFilters.tsx'
import { WorkshopRail } from './workshop/WorkshopRail.tsx'
import { WorkshopStats } from './workshop/WorkshopStats.tsx'
import {
  activeSetKeys,
  bonusLabel,
  bonusText,
  PANEL,
  type SetEffect,
  type SubstatHighlight,
  setEffect,
} from './workshop/workshopShared.ts'

type Props = {
  userCard: UserCard
  cards: UserCard[]
  slot: EquipmentSlot
  onSlotChange: (slot: EquipmentSlot) => void
  onCardChange: (userCardId: string) => void
}

const RARITY_ORDER = Object.keys(RARITY_LABEL_FR)
const RARITY_RANK = new Map(RARITY_ORDER.map((r, i) => [r, i]))
const rarityRank = (i: EquipmentInstance) => RARITY_RANK.get(i.rarity) ?? -1
const SUBSTAT_ORDER: SubstatKey[] = [
  'hpFlat',
  'hpPct',
  'atkFlat',
  'atkPct',
  'defFlat',
  'defPct',
  'spdFlat',
  'critRatePct',
  'critDmgPct',
  'armorPenPct',
  'lifestealPct',
]

const RECENT_KEY = 'gachapon.workshopRecent'
const RECENT_MAX = 4
/** Sur mobile, pièces montrées avant « Voir les autres » : les stats suivent. */
const MOBILE_ROWS = 8

/** Dernières cartes ouvertes dans l'atelier (préférence locale, sans garantie). */
function useRecentCards(currentId: string): string[] {
  const [ids, setIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(RECENT_KEY)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string')
        : []
    } catch {
      return []
    }
  })
  useEffect(() => {
    setIds((prev) => {
      const next = [currentId, ...prev.filter((x) => x !== currentId)].slice(
        0,
        RECENT_MAX + 1,
      )
      try {
        localStorage.setItem(RECENT_KEY, JSON.stringify(next))
      } catch {
        // Stockage indisponible : la liste reste en mémoire.
      }
      return next
    })
  }, [currentId])
  return ids
}

/**
 * Rejoue `reset` pendant le rendu quand `key` change (motif « ajuster l'état
 * pendant le rendu » de React, sans effet ni rendu intermédiaire faux).
 */
function useResetOnChange(key: string, reset: () => void) {
  const [seen, setSeen] = useState(key)
  if (seen !== key) {
    setSeen(key)
    reset()
  }
}

/**
 * Fige l'ordre des lignes tant que `active` est vrai et que `signature` (tri,
 * filtres) ne change pas : une ligne connue reprend sa place, une ligne
 * nouvelle passe derrière, dans l'ordre du tri courant (tri stable).
 */
function useFrozenOrder<T extends { it: { id: string } }>(
  rows: T[],
  signature: string,
  active: boolean,
): T[] {
  const frozen = useRef<{ signature: string; ids: string[] } | null>(null)
  if (!active) {
    frozen.current = null
    return rows
  }
  if (frozen.current?.signature !== signature) {
    frozen.current = { signature, ids: rows.map((r) => r.it.id) }
    return rows
  }
  const rank = new Map(frozen.current.ids.map((id, index) => [id, index]))
  const last = rank.size
  return [...rows].sort(
    (a, b) => (rank.get(a.it.id) ?? last) - (rank.get(b.it.id) ?? last),
  )
}

type Row = {
  it: EquipmentInstance
  simItems: EquipmentInstance[]
  next: LabTotals
  activates: boolean
  fx: SetEffect | null
  /** Points gagnés pour le build : le tri et le badge lisent ce même chiffre. */
  gain: number
}

type Dim = 'sets' | 'mainStats' | 'rarities' | 'substats'

/** Combien des sous-stats cherchées cette pièce porte-t-elle ? */
const substatMatches = (it: EquipmentInstance, keys: string[]) =>
  it.substats.filter((s) => keys.includes(s.key)).length

/** Une pièce passe-t-elle les filtres (hors dimension `skip`, pour les comptes) ? */
function rowPasses(r: Row, f: WorkshopFilter, skip?: Dim): boolean {
  const realSets = f.sets.filter((s) => s !== ACTIVATES_SET)
  return (
    (skip === 'sets' ||
      ((realSets.length === 0 || realSets.includes(r.it.setKey)) &&
        (!f.sets.includes(ACTIVATES_SET) || r.activates))) &&
    (skip === 'mainStats' ||
      f.mainStats.length === 0 ||
      f.mainStats.includes(r.it.mainStat)) &&
    (skip === 'rarities' ||
      f.rarities.length === 0 ||
      f.rarities.includes(r.it.rarity)) &&
    (skip === 'substats' ||
      f.substats.length === 0 ||
      substatMatches(r.it, f.substats) > 0) &&
    (f.wornElsewhere || r.it.equippedOnId === null)
  )
}

/** Les pièces qui ont le plus de sous-stats cherchées, puis le tri choisi. */
function compareRows(a: Row, b: Row, f: WorkshopFilter): number {
  const matches =
    substatMatches(b.it, f.substats) - substatMatches(a.it, f.substats)
  return matches || compareBySort(a, b, f.sort)
}

function compareBySort(a: Row, b: Row, sort: WorkshopFilter['sort']): number {
  const gain = b.gain - a.gain
  const rarity = rarityRank(b.it) - rarityRank(a.it)
  const level = b.it.level - a.it.level
  if (sort === 'rarity') {
    return rarity || level || gain
  }
  if (sort === 'level') {
    return level || rarity || gain
  }
  return gain
}

/** Cartes du rail : l'équipe de campagne, puis les récentes hors équipe. */
function railCards(
  cardById: Map<string, UserCard>,
  teamIds: string[],
  recentIds: string[],
  currentId: string,
): { team: UserCard[]; recent: UserCard[] } {
  const pick = (ids: string[]) =>
    ids
      .map((id) => cardById.get(id))
      .filter((c): c is UserCard => c !== undefined)
  return {
    team: pick(teamIds),
    recent: pick(recentIds.filter((id) => id !== currentId)).slice(
      0,
      RECENT_MAX,
    ),
  }
}

/** Plan de l'équipement conseillé et son effet sur la carte. */
function advicePlan(
  items: EquipmentInstance[],
  ctx: LabContext,
  weights: BuildWeights,
) {
  return adviseLoadout(items, ctx, weights, SLOT_ORDER).sort(
    (a, b) =>
      SLOT_ORDER.indexOf(a.slot as (typeof SLOT_ORDER)[number]) -
      SLOT_ORDER.indexOf(b.slot as (typeof SLOT_ORDER)[number]),
  )
}

/** Effet d'une sélection de pièces du conseil : stats, score, sets gagnés ou perdus. */
function advicePreviewer(
  items: EquipmentInstance[],
  ctx: LabContext,
  setDefs: EquipmentSetDefinition[],
  curActive: string[],
  scoreOf: (t: LabTotals) => number,
) {
  const defOf = (keys: string[]) =>
    keys
      .map((k) => setDefs.find((d) => d.key === k))
      .filter((d): d is EquipmentSetDefinition => d !== undefined)
  return (pieces: EquipmentInstance[]): AdvicePreview => {
    const sim = pieces.reduce(
      (acc, piece) => withPiece(acc, piece, ctx.userCardId),
      items,
    )
    const totals = labTotals(sim, ctx)
    const active = activeSetKeys(sim, ctx.userCardId, setDefs)
    return {
      totals,
      score: scoreOf(totals),
      gained: defOf(active.filter((k) => !curActive.includes(k))),
      lost: defOf(curActive.filter((k) => !active.includes(k))),
    }
  }
}

const dot = (color: string | undefined) => <RarityDot color={color ?? ''} />

/** Options des quatre listes à cocher, avec le nombre de pièces de chacune. */
function buildFilterOptions({
  t,
  setDefs,
  setColor,
  slotMainStats,
  countFor,
}: {
  t: TFunction
  setDefs: EquipmentSetDefinition[]
  setColor: Map<string, string>
  slotMainStats: SubstatKey[]
  countFor: (dim: Dim, test: (r: Row) => boolean) => number
}) {
  return {
    setOptions: [
      {
        value: ACTIVATES_SET,
        label: t('collection:workshop.filterActivates'),
        icon: <Zap className="h-3.5 w-3.5 text-primary" />,
        separator: true,
        count: countFor('sets', (r) => r.activates),
      },
      ...setDefs.map((def) => ({
        value: def.key,
        label: def.label,
        icon: dot(setColor.get(def.key)),
        count: countFor('sets', (r) => r.it.setKey === def.key),
      })),
    ],
    mainStatOptions: slotMainStats.map((k) => ({
      value: k,
      label: bonusLabel(k),
      icon: dot(statColorVar(k)),
      count: countFor('mainStats', (r) => r.it.mainStat === k),
    })),
    rarityOptions: RARITY_ORDER.map((r) => ({
      value: r,
      label: RARITY_LABEL_FR[r],
      icon: dot(RARITY_COLOR_VAR[r]),
      count: countFor('rarities', (row) => row.it.rarity === r),
    })),
    substatOptions: SUBSTAT_ORDER.map((k) => ({
      value: k,
      label: bonusLabel(k),
      icon: dot(statColorVar(k)),
      count: countFor('substats', (r) =>
        r.it.substats.some((s) => s.key === k),
      ),
    })),
  }
}

function WorkshopActions({
  busy,
  canStrip,
  confirmStrip,
  onSwap,
  onStrip,
  onStripBlur,
}: {
  busy: boolean
  canStrip: boolean
  confirmStrip: boolean
  onSwap: () => void
  onStrip: () => void
  onStripBlur: () => void
}) {
  const { t } = useTranslation('collection')
  return (
    // L'en-tête ne rétrécit pas sa colonne de droite : on borne la largeur
    // pour que les boutons passent à la ligne sur mobile.
    <div className="flex max-w-[calc(100vw-3rem)] flex-wrap gap-2 sm:justify-end">
      <Button variant="outline" size="sm" disabled={busy} onClick={onSwap}>
        <Repeat className="h-4 w-4" />
        {t('collection:workshop.swapAll')}
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={busy || !canStrip}
        onClick={onStrip}
        onBlur={onStripBlur}
        className={cn(
          confirmStrip &&
            'border-[#fecdd3] bg-[#fff1f2] text-[#be123c] hover:bg-[#ffe4e6] hover:text-[#be123c]',
        )}
      >
        <ShieldOff className="h-4 w-4" />
        {confirmStrip
          ? t('collection:workshop.stripAllConfirm')
          : t('collection:workshop.stripAll')}
      </Button>
    </div>
  )
}

/** Barre du mode destruction : décompte + bouton à double clic. */
function DestroyBar({
  count,
  gold,
  confirming,
  busy,
  onClick,
}: {
  count: number
  gold: number
  confirming: boolean
  busy: boolean
  onClick: () => void
}) {
  const { t } = useTranslation('collection')
  const amount = formatNumber(gold, currentLocale())
  return (
    <ActionBar className="mt-1 flex-nowrap justify-between">
      <span>{t('collection:workshop.selected', { count })}</span>
      <ActionBarDangerButton disabled={count === 0 || busy} onClick={onClick}>
        {confirming
          ? t('collection:workshop.destroyConfirm', { count, amount })
          : t('collection:workshop.destroy', { amount })}
      </ActionBarDangerButton>
    </ActionBar>
  )
}

function EmptyList({
  noItems,
  noMatch,
}: {
  noItems: boolean
  noMatch: boolean
}) {
  const { t } = useTranslation('collection')
  if (!noItems && !noMatch) {
    return null
  }
  return (
    <p className="my-2 rounded-[14px] border-[1.5px] border-dashed border-[rgba(27,23,38,0.12)] p-5 text-center text-[13px] text-text-light">
      {noItems
        ? t('collection:workshop.emptySlot')
        : t('collection:workshop.emptyFilter')}
    </p>
  )
}

/**
 * Liste bornée : elle défile dans son cadre pour garder l'en-tête et les
 * filtres en vue. Sur mobile, elle s'arrête aux premières pièces.
 */
function PieceList({
  rows,
  children,
}: {
  rows: Row[]
  children: (row: Row) => ReactNode
}) {
  const { t } = useTranslation('collection')
  const [showAll, setShowAll] = useState(false)
  const hidden = showAll ? 0 : Math.max(0, rows.length - MOBILE_ROWS)
  return (
    <>
      <div className="-mx-1 flex flex-col gap-2 px-1 py-1 md:max-h-[640px] md:overflow-y-auto md:overscroll-contain">
        {rows.map((r, i) => (
          <div
            key={r.it.id}
            className={cn(hidden > 0 && i >= MOBILE_ROWS && 'max-md:hidden')}
          >
            {children(r)}
          </div>
        ))}
      </div>
      {hidden > 0 && (
        <Button
          variant="outline"
          className="md:hidden"
          onClick={() => setShowAll(true)}
        >
          {t('collection:workshop.showMore', { count: hidden })}
        </Button>
      )}
    </>
  )
}

export function EquipmentWorkshop({
  userCard,
  cards,
  slot,
  onSlotChange,
  onCardChange,
}: Props) {
  const { t } = useTranslation(['collection', 'common', 'equipment'])
  const { toast } = useToast()
  const locale = currentLocale()
  const { card } = userCard
  const { data: equip } = useEquipmentList()
  const { data: setsData } = useEquipmentSets()
  const { data: economy = DEFAULT_ECONOMY } = useEconomyConfig()
  const { data: teamData } = useCombatTeam(CAMPAIGN_TEAM_KEY)
  const salvageGold = useSalvageGold()
  const setColor = useSetColorByKey()
  const gold = useAuthStore((s) => s.user?.gold ?? 0)
  const recentIds = useRecentCards(userCard.id)

  const equipItem = useEquipItem()
  const unequipItem = useUnequipItem()
  const unequipAll = useUnequipAll()
  const applyLoadout = useApplyLoadout()
  const upgradeItem = useUpgradeItem()
  const salvage = useSalvageItems()
  const busy = [
    equipItem,
    unequipItem,
    unequipAll,
    applyLoadout,
    upgradeItem,
    salvage,
  ].some((m) => m.isPending)

  const [build, setBuild] = useState<BuildId>('advised')
  const [targets, setTargets] = useState<LabStat[]>([])
  const [filter, setFilter] = useState<WorkshopFilter>(DEFAULT_FILTER)
  // Les stats principales dépendent de l'emplacement : on repart à zéro à
  // chaque changement, quelle qu'en soit l'origine (tuile ou URL).
  useResetOnChange(slot, () => setFilter((f) => ({ ...f, mainStats: [] })))
  // Chaque carte s'ouvre sur le build conseillé.
  useResetOnChange(userCard.id, () => {
    setBuild('advised')
    setTargets([])
  })
  const [selId, setSelId] = useState<string | null>(null)
  const [hovId, setHovId] = useState<string | null>(null)
  const [destroy, setDestroy] = useState(false)
  const [checked, setChecked] = useState<string[]>([])
  const [confirm, setConfirm] = useState<string | null>(null)
  const [highlight, setHighlight] = useState<SubstatHighlight | null>(null)
  const [swapOpen, setSwapOpen] = useState(false)
  const [adviceOpen, setAdviceOpen] = useState(false)

  const items = equip?.items ?? []
  const setDefs = setsData?.sets ?? []
  const setDef = new Map<string, EquipmentSetDefinition>(
    setDefs.map((d) => [d.key, d]),
  )
  const ucId = userCard.id
  const cardById = new Map(cards.map((c) => [c.id, c]))
  const { team, recent } = railCards(
    cardById,
    teamData?.team.map((u) => u.userCardId) ?? [],
    recentIds,
    ucId,
  )

  const ctx: LabContext = {
    card,
    level: userCard.level,
    finishes: userCard.finishes,
    palier: userCard.palier,
    userCardId: ucId,
    levelScale: economy.equip.levelScale,
    curve: economy.card,
    setDefs,
    baseline: stuffBaseline(economy.combat),
  }
  const weights = buildWeights(build, targets)
  const mainValueOf = (it: EquipmentInstance) =>
    scaledBaseBonus(
      it.bonuses[it.mainStat] ?? 0,
      it.level,
      economy.equip.levelScale,
      it.baseBoost,
    )

  const cur = labTotals(items, ctx)
  const base = labBase(ctx)
  const useful = usefulStats(cur, weights)
  // Même nombre partout : le badge d'une pièce est l'écart qu'elle fait à ce score.
  const scoreOf = (totals: LabTotals) => buildScore(totals, base, weights)
  const curScore = scoreOf(cur)
  const curActive = activeSetKeys(items, ucId, setDefs)

  const bySlot = new Map(
    items.filter((i) => i.equippedOnId === ucId).map((i) => [i.slot, i]),
  )
  const wornHere = bySlot.get(slot)
  const slotItems = items.filter((i) => i.slot === slot && i !== wornHere)
  const allRows: Row[] = slotItems.map((it) => {
    const simItems = withPiece(items, it, ucId)
    const next = labTotals(simItems, ctx)
    const fx = setEffect(
      curActive,
      activeSetKeys(simItems, ucId, setDefs),
      setDef,
    )
    return {
      it,
      simItems,
      next,
      activates: fx?.up === true,
      fx,
      gain: scoreOf(next) - curScore,
    }
  })

  // Une option de filtre compte les pièces qui passeraient tous les AUTRES filtres.
  const passes = (r: Row, skip?: Dim) => rowPasses(r, filter, skip)
  const countFor = (dim: Dim, test: (r: Row) => boolean) =>
    allRows.filter((r) => passes(r, dim) && test(r)).length

  const sortedRows = allRows
    .filter((r) => passes(r))
    .sort((a, b) => compareRows(a, b, filter))

  // Tant qu'une pièce est ouverte, l'ordre se fige : « Améliorer » change son
  // gain, et le tri la faisait sauter ailleurs — le bouton fuyait sous le
  // curseur. L'ordre se recalcule à la fermeture, ou si tri ou filtres changent.
  const rows = useFrozenOrder(
    sortedRows,
    JSON.stringify([slot, filter, build, targets, ucId]),
    selId !== null,
  )

  // Aperçu : la pièce survolée, sinon celle ouverte — hors pièce déjà portée ici.
  const previewRow = destroy
    ? undefined
    : allRows.find((r) => r.it.id === (hovId ?? selId))
  const prev = previewRow?.next ?? null
  const shownItems = previewRow?.simItems ?? items

  const plan = adviceOpen ? advicePlan(items, ctx, weights) : []

  const pickBuild = (next: BuildId) => {
    // « Personnalisé » part des stats du build quitté, à ajuster.
    if (next === 'custom' && targets.length === 0) {
      setTargets(useful.slice(0, 2))
    }
    setBuild(next)
  }
  const pickTarget = (k: LabStat) => {
    setTargets((prev) => (build === 'custom' ? toggleTarget(prev, k) : [k]))
    setBuild('custom')
  }

  const changeSlot = (s: EquipmentSlot) => {
    setSelId(null)
    setHovId(null)
    setChecked([])
    setDestroy(false)
    setConfirm(null)
    onSlotChange(s)
  }

  const toggleRow = (id: string) => {
    setConfirm(null)
    if (destroy) {
      setChecked((c) =>
        c.includes(id) ? c.filter((x) => x !== id) : [...c, id],
      )
    } else {
      setSelId((c) => (c === id ? null : id))
    }
  }

  const onUpgradeSuccess =
    (itemId: string) => (res: { milestone: EquipmentMilestone | null }) => {
      if (!res.milestone) {
        return
      }
      setHighlight({
        itemId,
        key: res.milestone.key,
        type: res.milestone.type,
        rolledValue: res.milestone.rolledValue,
      })
      toast({
        title:
          res.milestone.type === 'added'
            ? t('collection:workshop.toastNewSubstat')
            : t('collection:workshop.toastImprovedSubstat'),
        message: bonusText(res.milestone.key, res.milestone.rolledValue),
        severity: TOAST_SEVERITY.SUCCESS,
      })
    }

  const doSalvage = (ids: string[]) => {
    salvage.mutate(ids, {
      onSuccess: (res) => {
        toast({
          title: t('collection:workshop.toastDestroyedTitle'),
          message: t('collection:workshop.toastDestroyedMessage', {
            count: res.destroyedCount,
            amount: formatNumber(res.goldEarned, locale),
          }),
          severity: TOAST_SEVERITY.SUCCESS,
        })
        setChecked([])
        setConfirm(null)
        setDestroy(false)
        if (selId !== null && ids.includes(selId)) {
          setSelId(null)
        }
      },
    })
  }

  const equipPiece = (it: EquipmentInstance) => {
    setHovId(null)
    setSelId(null)
    equipItem.mutate({ userEquipmentId: it.id, targetUserCardId: ucId })
  }

  const renderRow = (r: Row | null, it: EquipmentInstance, isCur: boolean) => {
    const open = !destroy && selId === it.id
    return (
      <PieceRow
        key={it.id}
        item={it}
        isCur={isCur}
        open={open}
        gain={r?.gain ?? null}
        fx={r?.fx ?? null}
        mainValue={mainValueOf(it)}
        setLabel={setDef.get(it.setKey)?.label}
        setColor={setColor.get(it.setKey)}
        wornBy={cardById.get(it.equippedOnId ?? '')}
        highlight={highlight}
        useful={useful}
        wanted={filter.substats}
        maxSubstats={economy.equip.maxSubstats}
        busy={busy}
        slotTaken={wornHere !== undefined}
        destroy={destroy && !isCur}
        checked={checked.includes(it.id)}
        onToggle={() => toggleRow(it.id)}
        onHover={(on) => !destroy && setHovId(on && !isCur ? it.id : null)}
        onAction={() => (isCur ? unequipItem.mutate(it.id) : equipPiece(it))}
        detail={
          <PieceDetail
            item={it}
            isCur={isCur}
            mainValue={mainValueOf(it)}
            levelScale={economy.equip.levelScale}
            milestone={economy.equip.substatMilestone}
            maxLevel={economy.equip.maxLevel}
            maxSubstats={economy.equip.maxSubstats}
            gold={gold}
            busy={busy}
            slotTaken={wornHere !== undefined}
            sellGold={salvageGold([it])}
            confirmSell={confirm === it.id}
            onUpgrade={() => {
              setHighlight(null)
              upgradeItem.mutate(it.id, { onSuccess: onUpgradeSuccess(it.id) })
            }}
            onEquip={() => equipPiece(it)}
            onSell={() =>
              confirm === it.id ? doSalvage([it.id]) : setConfirm(it.id)
            }
          />
        }
      />
    )
  }

  const stripAll = () => {
    if (confirm !== 'strip') {
      setConfirm('strip')
      return
    }
    setConfirm(null)
    unequipAll.mutate(ucId, {
      onSuccess: () =>
        toast({
          title: t('collection:workshop.toastStripped'),
          severity: TOAST_SEVERITY.SUCCESS,
        }),
    })
  }

  const filterOptions = buildFilterOptions({
    t,
    setDefs,
    setColor,
    slotMainStats: [
      ...new Set(items.filter((i) => i.slot === slot).map((i) => i.mainStat)),
    ],
    countFor,
  })
  const checkedGold = salvageGold(items.filter((i) => checked.includes(i.id)))

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[96px_minmax(0,1fr)]">
      <WorkshopRail
        current={userCard}
        team={team}
        recent={recent}
        items={items}
        onPick={(id) => {
          setSelId(null)
          setHovId(null)
          setHighlight(null)
          setConfirm(null)
          onCardChange(id)
        }}
      />

      <div className="flex min-w-0 flex-col gap-5">
        <PageHeader
          breadcrumbs={[
            { label: 'Gachapon', to: '/play' },
            {
              label: t('collection:page.breadcrumbCollection'),
              to: '/collection',
            },
            {
              label: card.name,
              to: '/collection',
              search: { card: card.id },
            },
            { label: t('collection:workshop.breadcrumb') },
          ]}
          title={t('collection:workshop.title', { name: card.name })}
          subtitle={t('collection:workshop.meta', {
            set: card.set.name,
            rarity: RARITY_LABEL_FR[card.rarity],
            level: userCard.level,
            count: bySlot.size,
            total: SLOT_ORDER.length,
          })}
          right={
            <WorkshopActions
              busy={busy}
              canStrip={bySlot.size > 0}
              confirmStrip={confirm === 'strip'}
              onSwap={() => setSwapOpen(true)}
              onStrip={stripAll}
              onStripBlur={() => confirm === 'strip' && setConfirm(null)}
            />
          }
        />

        <BuildBar
          build={build}
          useful={useful}
          targets={targets}
          busy={busy}
          onBuild={pickBuild}
          onToggleTarget={pickTarget}
          onAdvice={() => setAdviceOpen(true)}
        />

        <Card className={cn(PANEL, 'p-3.5')}>
          <SlotTiles
            bySlot={bySlot}
            slot={slot}
            mainValueOf={mainValueOf}
            setColor={setColor}
            onSlot={changeSlot}
          />
        </Card>

        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px] xl:gap-5">
          <Card className={cn(PANEL, 'flex min-w-0 flex-col gap-2 p-5')}>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-display text-xl font-extrabold -tracking-[0.01em]">
                {SLOT_LABELS[slot]}
              </h2>
              <span className="text-[13px] text-text-light">
                {t('collection:workshop.pieceCount', { count: rows.length })}
              </span>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  'ml-auto h-7 gap-1.5 px-1.5 text-[13px] font-bold text-[#be123c] hover:bg-[#fff1f2] hover:text-[#be123c]',
                  destroy && 'text-text-light hover:bg-muted hover:text-text',
                )}
                onClick={() => {
                  setDestroy((d) => !d)
                  setChecked([])
                  setConfirm(null)
                  setSelId(null)
                }}
              >
                {destroy ? (
                  t('collection:workshop.cancel')
                ) : (
                  <>
                    <Trash2 className="h-3.5 w-3.5" />
                    {t('collection:workshop.destroyMode')}
                  </>
                )}
              </Button>
            </div>

            {/* Pièce équipée : épinglée, hors filtres. */}
            {wornHere ? (
              renderRow(null, wornHere, true)
            ) : (
              <p className="rounded-[14px] border-[1.5px] border-dashed border-[rgba(27,23,38,0.15)] bg-[#faf8f4] px-4 py-3 text-[13px] text-text-light">
                <b className="text-text">
                  {t('collection:workshop.slotEmptyTitle', {
                    slot: SLOT_LABELS[slot],
                  })}
                </b>{' '}
                {t('collection:workshop.slotEmptyHint')}
              </p>
            )}

            <div className="my-1.5">
              <WorkshopFilters
                filter={filter}
                onChange={setFilter}
                {...filterOptions}
              />
            </div>

            <EmptyList
              noItems={slotItems.length === 0}
              noMatch={rows.length === 0}
            />

            <PieceList key={slot} rows={rows}>
              {(r) => renderRow(r, r.it, false)}
            </PieceList>

            {destroy && (
              <DestroyBar
                count={checked.length}
                gold={checkedGold}
                confirming={confirm === 'batch'}
                busy={busy}
                onClick={() =>
                  confirm === 'batch' ? doSalvage(checked) : setConfirm('batch')
                }
              />
            )}
          </Card>

          <WorkshopStats
            cur={cur}
            prev={prev}
            build={build}
            scoreOf={scoreOf}
            preview={previewRow?.it ?? null}
            curItems={items}
            base={base}
            useful={useful}
            targets={build === 'custom' ? targets : []}
            onToggleTarget={pickTarget}
            shownItems={shownItems}
            userCardId={ucId}
            setDefs={setDefs}
            setColor={setColor}
          />
        </div>
      </div>

      {swapOpen && (
        <SwapEquipmentPopup
          userCardId={ucId}
          onClose={() => setSwapOpen(false)}
        />
      )}
      {adviceOpen && (
        <AdvicePopup
          userCard={userCard}
          plan={plan}
          worn={bySlot}
          cur={cur}
          build={build}
          curScore={curScore}
          preview={advicePreviewer(items, ctx, setDefs, curActive, scoreOf)}
          pieceGain={(p) =>
            scoreOf(labTotals(withPiece(items, p, ucId), ctx)) - curScore
          }
          mainValueOf={mainValueOf}
          setColor={setColor}
          busy={busy}
          onApply={(ids) =>
            applyLoadout.mutate(
              { userCardId: ucId, userEquipmentIds: ids },
              {
                onSuccess: () => {
                  setAdviceOpen(false)
                  toast({
                    title: t('collection:workshop.toastAdviceApplied'),
                    severity: TOAST_SEVERITY.SUCCESS,
                  })
                },
              },
            )
          }
          onClose={() => setAdviceOpen(false)}
        />
      )}
    </div>
  )
}
