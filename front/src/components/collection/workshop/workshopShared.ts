import type {
  EquipmentInstance,
  EquipmentSetDefinition,
  SubstatKey,
} from '../../../api/equipment.api.ts'
import i18n, { currentLocale } from '../../../i18n/index.ts'
import { formatNumber } from '../../../libs/utils.ts'
import { activeSetsForCard } from '../../../utils/cardStats.ts'
import {
  type BuildId,
  type LabStat,
  PCT_STATS,
} from '../../../utils/equipWorkshop.ts'

export const STAT_LABEL: Record<LabStat, string> = {
  hp: i18n.t('common:stats.hp'),
  atk: i18n.t('common:stats.atk'),
  def: i18n.t('common:stats.def'),
  spd: i18n.t('common:stats.spd'),
  critRate: i18n.t('common:stats.critRate'),
  critDmg: i18n.t('common:stats.critDmgShort'),
  armorPen: i18n.t('common:stats.armorPenShort'),
  lifesteal: i18n.t('common:stats.lifesteal'),
}

/** Sous-stats possibles, dans l'ordre d'affichage des filtres. */
export const SUBSTAT_ORDER: SubstatKey[] = [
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

/** Combien des sous-stats cherchées cette pièce porte-t-elle ? */
export const substatMatches = (it: EquipmentInstance, keys: string[]) =>
  it.substats.filter((s) => keys.includes(s.key)).length

// Même gabarit que `ArcadeCard` (rayon, bordure, ombre) : les panneaux de
// l'atelier ont le rythme des autres pages.
export const PANEL =
  'rounded-[22px] border-[rgba(27,23,38,0.06)] shadow-[0_2px_0_rgba(27,23,38,0.03),0_16px_36px_-20px_rgba(27,23,38,0.12)]'
export const KICKER =
  'font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[rgba(27,23,38,0.45)]'

/** Nom du score affiché : la puissance pour « Conseillé », sinon celui du build. */
export function scoreLabel(build: BuildId): string {
  return build === 'advised'
    ? i18n.t('collection:workshop.power')
    : i18n.t('collection:workshop.buildScore', {
        build: i18n.t(`collection:workshop.build.name.${build}`),
      })
}

export function fmt(k: LabStat, v: number): string {
  const n = formatNumber(Math.round(v), currentLocale())
  return PCT_STATS.has(k) ? `${n} %` : n
}

/** `hpFlat` → `hp`, `critRatePct` → `critRate`. */
export function bonusStat(key: string): LabStat {
  return key.replace(/Flat$|Pct$/, '') as LabStat
}

/** Valeur d'un bonus : `+12`, `+5 %`. */
export function bonusValue(key: string, value: number): string {
  const n = formatNumber(Math.round(value), currentLocale())
  return `+${n}${key.endsWith('Pct') ? ' %' : ''}`
}

/** Nom de la stat d'une clé de bonus, à côté d'une valeur déjà suffixée : `ATQ`. */
export function bonusName(key: string): string {
  return STAT_LABEL[bonusStat(key)] ?? key
}

/** Libellé d'une clé de bonus seule (filtres) : `ATQ`, `ATQ %`. */
export function bonusLabel(key: string): string {
  const base = STAT_LABEL[bonusStat(key)] ?? key
  // Les stats de stuff sont toujours en points de % : pas de « % » en double.
  return key.endsWith('Pct') && !PCT_STATS.has(bonusStat(key))
    ? `${base} %`
    : base
}

/** Libellé d'une ligne de bonus : `ATQ +12`, `ATQ +5 %`. */
export function bonusText(key: string, value: number): string {
  return `${STAT_LABEL[bonusStat(key)] ?? key} ${bonusValue(key, value)}`
}

export function activeSetKeys(
  items: EquipmentInstance[],
  userCardId: string,
  defs: EquipmentSetDefinition[],
): string[] {
  const keys = items
    .filter((i) => i.equippedOnId === userCardId)
    .map((i) => i.setKey)
  return activeSetsForCard(keys, defs)
    .filter((s) => s.active)
    .map((s) => s.key)
}

export type SetEffect = { up: boolean; def: EquipmentSetDefinition }

/** Effet de set d'un changement, seulement s'il y en a un : activé, sinon cassé. */
export function setEffect(
  curActive: string[],
  nextActive: string[],
  setDef: Map<string, EquipmentSetDefinition>,
): SetEffect | null {
  const gained = nextActive.find((k) => !curActive.includes(k))
  const lost = curActive.find((k) => !nextActive.includes(k))
  const def = setDef.get(gained ?? lost ?? '')
  return def ? { up: gained !== undefined, def } : null
}

/** Sous-stat touchée par le dernier palier, mise en avant sur sa pièce. */
export type SubstatHighlight = {
  itemId: string
  key: string
  type: 'added' | 'improved'
  rolledValue: number
}
