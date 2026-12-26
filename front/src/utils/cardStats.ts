import type { EconomyConfig } from '../api/economy.api'
import type {
  EquipmentSetDefinition,
  EquipmentSetKey,
} from '../api/equipment.api'
import type { CardRarity, CardVariant } from '../constants/card.constant'
import i18n, { type Locale } from '../i18n/index.ts'
import { formatNumber } from '../libs/utils.ts'

// Constantes de la puissance, les mêmes que côté serveur (`grid-power.ts`) : la
// fixture `card-power.json` échoue si l'un des deux change seul.
const SPD_REF = 100
const DEFENSE_K = 1000
const TARGET_DEF = 1500
const POWER_SCALE = 2.1

/**
 * Croissance des stats par niveau et par palier. Vient de `economy.card`
 * (`GET /economy/config`) : le serveur en est la seule source, une copie
 * codée ici dériverait au prochain rééquilibrage.
 */
export type StatCurve = Pick<
  EconomyConfig['card'],
  'statGrowthPerLevel' | 'ascensionStatBonus' | 'finishMult'
>

/** Bonus cumulé des vernis débloqués (le NORMAL est neutre). */
export function finishMultiplier(
  finishes: readonly CardVariant[],
  curve: Pick<StatCurve, 'finishMult'>,
): number {
  return [...new Set(finishes)].reduce(
    (m, f) => (f === 'NORMAL' ? m : m * curve.finishMult[f]),
    1,
  )
}

export function statAtLevel(
  baseStat: number,
  level: number,
  curve: StatCurve,
): number {
  return baseStat * (1 + curve.statGrowthPerLevel * (level - 1))
}

export function palierMultiplier(palier: number, curve: StatCurve): number {
  return (1 + curve.ascensionStatBonus) ** (palier - 1)
}

export function finalStat(
  baseStat: number,
  level: number,
  finishes: readonly CardVariant[],
  palier: number,
  curve: StatCurve,
): number {
  return (
    statAtLevel(baseStat, level, curve) *
    finishMultiplier(finishes, curve) *
    palierMultiplier(palier, curve)
  )
}

/**
 * Vitesse finale — miroir de `computeFinalStats` côté serveur.
 *
 * La vitesse ne suit NI le niveau, NI le palier, NI la variante : elle reste
 * la valeur de base de la carte, que seul l'équipement fait bouger. Sous ATB
 * seul le RAPPORT de vitesse entre les deux camps compte, jamais la valeur
 * absolue : la faire croître des deux côtés ne changeait rien au combat mais
 * rendait l'équilibrage mouvant. Elle devient donc une décision de build.
 */
export function finalSpeed(baseSpd: number, bonus: StatBonus): number {
  return (baseSpd + bonus.flat) * (1 + bonus.pct / 100)
}

/** Stats dont dépend la puissance : les huit que le combat lit. */
export type PowerStats = Record<StatKey, number> & StuffStatBonuses

/** Dégâts par seconde contre une cible type : critique, pénétration, vol de vie. */
export function statDps(stats: Omit<PowerStats, 'hp' | 'def'>): number {
  const crit =
    1 + (Math.min(100, stats.critRate) / 100) * (stats.critDmg / 100 - 1)
  const pierce =
    (DEFENSE_K + TARGET_DEF) /
    (DEFENSE_K + TARGET_DEF * (1 - stats.armorPen / 100))
  // Le vol de vie prolonge la carte d'une part des dégâts qu'elle inflige.
  return (
    stats.atk *
    (stats.spd / SPD_REF) *
    crit *
    pierce *
    (1 + stats.lifesteal / 300)
  )
}

/** PV effectifs : ce qu'il faut infliger, avant réduction, pour la mettre K.O. */
export function statBulk(stats: Pick<PowerStats, 'hp' | 'def'>): number {
  return stats.hp * (1 + stats.def / DEFENSE_K)
}

/**
 * Puissance d'une carte à partir de ses stats finales : dégâts et PV effectifs,
 * à parts égales. Miroir de `gridUnitPower` côté serveur, et formule de tout le
 * site (collection, atelier, équipes, combats conseillés, classement).
 */
export function computePower(stats: PowerStats): number {
  return Math.round(rawPower(stats))
}

/** La même, avant arrondi : pour les calculs qui la prolongent. */
export function rawPower(stats: PowerStats): number {
  return POWER_SCALE * Math.sqrt(statDps(stats) * statBulk(stats))
}

export type StatKey = 'hp' | 'atk' | 'def' | 'spd'
export type StatBonus = { flat: number; pct: number }
export type StatBonuses = Record<StatKey, StatBonus>

const STAT_KEYS: StatKey[] = ['hp', 'atk', 'def', 'spd']

export function emptyStatBonuses(): StatBonuses {
  return {
    hp: { flat: 0, pct: 0 },
    atk: { flat: 0, pct: 0 },
    def: { flat: 0, pct: 0 },
    spd: { flat: 0, pct: 0 },
  }
}

// Parse a backend bonus key (`hpFlat`, `atkPct`, …) into its stat + kind, or
// null if it isn't a recognized stat bonus.
function parseBonusKey(
  key: string,
): { stat: StatKey; kind: 'flat' | 'pct' } | null {
  const kind = key.endsWith('Pct')
    ? 'pct'
    : key.endsWith('Flat')
      ? 'flat'
      : null
  if (!kind) {
    return null
  }
  const stat = key.slice(0, kind === 'pct' ? -3 : -4) as StatKey
  return STAT_KEYS.includes(stat) ? { stat, kind } : null
}

/**
 * Bonus de base d'une pièce à son niveau — miroir exact de `scaleBaseBonuses`
 * puis du `baseBoost` côté serveur (domain/equipment/equipment-progression.ts).
 *
 * L'API renvoie le bonus catalogue brut et le niveau, jamais leur produit : la
 * formule doit donc vivre des deux côtés. Elle est centralisée ici pour n'avoir
 * qu'un seul exemplaire côté front — elle était recopiée dans quatre fichiers,
 * et un arrondi oublié dans l'un d'eux afficherait autre chose que ce que le
 * combat calcule.
 *
 * Le résultat est entier : toute valeur de stat l'est depuis l'arrondi à la
 * source, sous-stats comprises.
 */
export function scaledBaseBonus(
  base: number,
  level: number,
  equipLevelScale: number,
  baseBoost = 0,
): number {
  // Une pièce sort au niveau 0 : bonus du catalogue tel quel, puis +scale/niveau.
  const scaled = Math.round(base * (1 + equipLevelScale * level))
  return baseBoost === 0 ? scaled : Math.round(scaled + baseBoost)
}

// Accumulate equipment item bonuses into the aggregated stats.
function accumulateItemBonuses(
  acc: StatBonuses,
  item: {
    bonuses: Record<string, number>
    level: number
    substats: { key: string; value: number }[]
    baseBoost: number
  },
  equipLevelScale: number,
): void {
  const baseKey = Object.keys(item.bonuses)[0]
  for (const [key, value] of Object.entries(item.bonuses)) {
    const parsed = parseBonusKey(key)
    if (parsed) {
      acc[parsed.stat][parsed.kind] += scaledBaseBonus(
        value,
        item.level,
        equipLevelScale,
        key === baseKey ? item.baseBoost : 0,
      )
    }
  }
  for (const s of item.substats) {
    const parsed = parseBonusKey(s.key)
    if (parsed) {
      acc[parsed.stat][parsed.kind] += s.value
    }
  }
}

/**
 * Bonus PV/ATQ/DEF/VIT d'une carte : catalogue mis à l'échelle du niveau de
 * la pièce (baseBoost sur la première clé), sous-stats, puis bonus de set.
 * Miroir de `computeEquippedCardStats` côté back. Source unique de tous les
 * écrans (collection, fiche, atelier, éditeur d'équipe) : sans les sets à un
 * seul endroit, la même carte affichait des puissances différentes.
 */
export function aggregateEquipmentBonuses(
  items: {
    equippedOnId: string | null
    setKey: string
    bonuses: Record<string, number>
    level: number
    substats: { key: string; value: number }[]
    baseBoost: number
  }[],
  userCardId: string,
  equipLevelScale: number,
  setDefs: EquipmentSetDefinition[],
): StatBonuses {
  const acc = emptyStatBonuses()
  const equippedHere = items.filter((i) => i.equippedOnId === userCardId)
  for (const item of equippedHere) {
    accumulateItemBonuses(acc, item, equipLevelScale)
  }
  return withCardSetBonuses(
    acc,
    computeCardSetBonuses(
      equippedHere.map((i) => i.setKey),
      setDefs,
    ),
  )
}

// --- Stats de stuff : critRate, critDmg, armorPen, lifesteal ---
// Contrairement à PV/ATQ/DEF/VIT, elles ne sont jamais mises à l'échelle par
// le niveau/palier de la carte : une baseline commune (config, jamais
// recopiée en dur) + des points de pourcentage additifs venant de
// l'équipement et des sets. Miroir de `computeFinalStats` côté back.

export type StuffStatKey = 'critRate' | 'critDmg' | 'armorPen' | 'lifesteal'
export type StuffStatBonuses = Record<StuffStatKey, number>

const STUFF_STAT_KEYS: StuffStatKey[] = [
  'critRate',
  'critDmg',
  'armorPen',
  'lifesteal',
]

export function emptyStuffStatBonuses(): StuffStatBonuses {
  return { critRate: 0, critDmg: 0, armorPen: 0, lifesteal: 0 }
}

function parseStuffBonusKey(key: string): StuffStatKey | null {
  return STUFF_STAT_KEYS.find((stat) => key === `${stat}Pct`) ?? null
}

function accumulateItemStuffBonuses(
  acc: StuffStatBonuses,
  item: {
    bonuses: Record<string, number>
    level: number
    substats: { key: string; value: number }[]
    baseBoost: number
  },
  equipLevelScale: number,
): void {
  const baseKey = Object.keys(item.bonuses)[0]
  for (const [key, value] of Object.entries(item.bonuses)) {
    const stat = parseStuffBonusKey(key)
    if (stat) {
      acc[stat] += scaledBaseBonus(
        value,
        item.level,
        equipLevelScale,
        key === baseKey ? item.baseBoost : 0,
      )
    }
  }
  for (const s of item.substats) {
    const stat = parseStuffBonusKey(s.key)
    if (stat) {
      acc[stat] += s.value
    }
  }
}

function addBonusRecord(
  total: Record<string, number>,
  bonuses: Record<string, number>,
): void {
  for (const [k, v] of Object.entries(bonuses)) {
    total[k] = (total[k] ?? 0) + v
  }
}

/**
 * Bonus de set agrégés pour une carte, à partir des clés de set des pièces
 * qu'elle porte. Miroir de `computeSetBonuses` (backend) : comptage PAR
 * CARTE, palier 2 puis palier 4 — deux cartes qui portent chacune 2 pièces
 * d'un même set ont chacune leur palier 2, elles ne cumulent pas à 4.
 * `setDefs` vient de `useEquipmentSets()` : jamais de valeur recopiée ici.
 */
export function computeCardSetBonuses(
  setKeys: readonly string[],
  setDefs: EquipmentSetDefinition[],
): Record<string, number> {
  const counts = new Map<string, number>()
  for (const key of setKeys) {
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const byKey = new Map(setDefs.map((d) => [d.key, d]))
  const total: Record<string, number> = {}
  for (const [key, n] of counts) {
    const def = byKey.get(key as EquipmentSetKey)
    // Un seul seuil par set, et rien au-delà : porter 4 pièces d'un set de 2
    // ne donne pas plus que 2.
    if (def && n >= def.pieces) {
      addBonusRecord(total, def.bonus.bonuses)
    }
  }
  return total
}

/**
 * Stats de stuff finales d'une carte : baseline (issue de `/economy/config`)
 * + bonus d'équipement (catalogue + substats) + bonus de set. `critRate` est
 * capé à 100, comme côté back.
 */
/** Miroir de `stackArmorPen` côté back : 1 − Π(1 − pᵢ). */
function stackArmorPen(sources: number[]): number {
  return (
    100 *
    (1 -
      sources.reduce(
        (reste, p) => reste * (1 - Math.max(0, Math.min(100, p)) / 100),
        1,
      ))
  )
}

export function cardStuffStats(
  items: {
    equippedOnId: string | null
    setKey: string
    bonuses: Record<string, number>
    level: number
    substats: { key: string; value: number }[]
    baseBoost: number
  }[],
  userCardId: string,
  equipLevelScale: number,
  setDefs: EquipmentSetDefinition[],
  baseline: StuffStatBonuses,
): StuffStatBonuses {
  const equippedHere = items.filter((i) => i.equippedOnId === userCardId)
  const acc = emptyStuffStatBonuses()
  // La péné se cumule par source (voir stackArmorPen) : on garde chaque apport.
  const penSources = [baseline.armorPen]
  for (const item of equippedHere) {
    const avant = acc.armorPen
    accumulateItemStuffBonuses(acc, item, equipLevelScale)
    penSources.push(acc.armorPen - avant)
  }
  const setBonuses = computeCardSetBonuses(
    equippedHere.map((i) => i.setKey),
    setDefs,
  )
  for (const [key, value] of Object.entries(setBonuses)) {
    const stat = parseStuffBonusKey(key)
    if (stat === 'armorPen') {
      penSources.push(value)
    } else if (stat) {
      acc[stat] += value
    }
  }
  return {
    critRate: Math.min(100, baseline.critRate + acc.critRate),
    critDmg: baseline.critDmg + acc.critDmg,
    armorPen: stackArmorPen(penSources),
    lifesteal: baseline.lifesteal + acc.lifesteal,
  }
}

/**
 * Sets actifs portés par une carte : pour chaque set représenté, le compte
 * de pièces et le palier atteint (0, 2 ou 4). Consommée par la fiche de
 * carte pour l'arbitrage — voir `EquipmentSlotsPanel`.
 */
export type ActiveSetSummary = {
  key: string
  label: string
  count: number
  /** Pièces exigées par le set (2, 3 ou 4). */
  pieces: number
  active: boolean
}

export function activeSetsForCard(
  setKeys: readonly string[],
  setDefs: EquipmentSetDefinition[],
): ActiveSetSummary[] {
  const counts = new Map<string, number>()
  for (const key of setKeys) {
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const byKey = new Map(setDefs.map((d) => [d.key, d]))
  return [...counts.entries()]
    .map(([key, count]) => {
      const def = byKey.get(key as EquipmentSetKey)
      // Sans définition (set inconnu du front), on affiche le compte sans
      // prétendre savoir s'il est actif.
      const pieces = def?.pieces ?? 0
      return {
        key,
        label: def?.label ?? key,
        count,
        pieces,
        active: pieces > 0 && count >= pieces,
      }
    })
    .sort((a, b) => b.count - a.count)
}

// Replie les bonus de set dans des bonus PV/ATQ/DEF/VIT déjà agrégés.
function withCardSetBonuses(
  bonuses: StatBonuses,
  setBonuses: Record<string, number>,
): StatBonuses {
  return {
    hp: {
      flat: bonuses.hp.flat,
      pct: bonuses.hp.pct + (setBonuses.hpPct ?? 0),
    },
    atk: {
      flat: bonuses.atk.flat,
      pct: bonuses.atk.pct + (setBonuses.atkPct ?? 0),
    },
    def: {
      flat: bonuses.def.flat,
      pct: bonuses.def.pct + (setBonuses.defPct ?? 0),
    },
    spd: {
      flat: bonuses.spd.flat,
      pct: bonuses.spd.pct + (setBonuses.spdPct ?? 0),
    },
  }
}

/**
 * Stats FINALES d'une carte, aux clés d'AFFICHAGE (pv/atq/def/vit),
 * équipement compris. Pendant de `displayStatBases`, qui donne la part hors
 * équipement : leur écart est l'apport du stuff.
 *
 * La source des bonus reste au choix de l'appelant — la tuile de collection
 * passe ceux des pièces seules, la fiche y ajoute les bonus de set.
 */
export function displayStats(
  card: {
    baseHp: number
    baseAtk: number
    baseDef: number
    baseSpd: number
  },
  level: number,
  finishes: readonly CardVariant[],
  palier: number,
  bonuses: StatBonuses,
  curve: StatCurve,
): { pv: number; atq: number; def: number; vit: number } {
  return {
    pv: Math.round(
      finalStatWithBonuses(
        card.baseHp,
        level,
        finishes,
        palier,
        bonuses.hp,
        curve,
      ),
    ),
    atq: Math.round(
      finalStatWithBonuses(
        card.baseAtk,
        level,
        finishes,
        palier,
        bonuses.atk,
        curve,
      ),
    ),
    def: Math.round(
      finalStatWithBonuses(
        card.baseDef,
        level,
        finishes,
        palier,
        bonuses.def,
        curve,
      ),
    ),
    vit: Math.round(finalSpeed(card.baseSpd, bonuses.spd)),
  }
}

/**
 * Stats d'une carte SANS son équipement, aux clés d'AFFICHAGE (pv/atq/def/vit).
 *
 * La grille de la fiche de combat scinde chaque tuile en « socle + apport » au
 * survol ; il lui faut donc les deux.
 *
 * La vitesse n'a ni niveau, ni vernis, ni palier (cf. `finalSpeed`) : sa base
 * est celle du catalogue.
 */
export function displayStatBases(
  card: {
    baseHp: number
    baseAtk: number
    baseDef: number
    baseSpd: number
  },
  level: number,
  finishes: readonly CardVariant[],
  palier: number,
  curve: StatCurve,
): { pv: number; atq: number; def: number; vit: number } {
  return {
    pv: Math.round(finalStat(card.baseHp, level, finishes, palier, curve)),
    atq: Math.round(finalStat(card.baseAtk, level, finishes, palier, curve)),
    def: Math.round(finalStat(card.baseDef, level, finishes, palier, curve)),
    vit: Math.round(card.baseSpd),
  }
}

/**
 * Same as `finalStat` but folds in equipment flat + percent bonuses, matching
 * the backend's `(raw + flat) * (1 + pct/100)` order.
 */
export function finalStatWithBonuses(
  baseStat: number,
  level: number,
  finishes: readonly CardVariant[],
  palier: number,
  bonus: StatBonus,
  curve: StatCurve,
): number {
  const raw = finalStat(baseStat, level, finishes, palier, curve)
  return (raw + bonus.flat) * (1 + bonus.pct / 100)
}

/** Tout ce que son équipement, sets compris, apporte à une carte. */
export type CardGear = { bonuses: StatBonuses; stuff: StuffStatBonuses }

/** Critique, pénétration et vol de vie d'une carte sans équipement. */
export function stuffBaseline(
  combat: Pick<
    EconomyConfig['combat'],
    'baseCritRate' | 'baseCritDmg' | 'baseArmorPen' | 'baseLifesteal'
  >,
): StuffStatBonuses {
  return {
    critRate: combat.baseCritRate,
    critDmg: combat.baseCritDmg,
    armorPen: combat.baseArmorPen,
    lifesteal: combat.baseLifesteal,
  }
}

/** Équipement vide : carte nue, ou collection d'un autre joueur. */
export function bareGear(baseline: StuffStatBonuses): CardGear {
  return { bonuses: emptyStatBonuses(), stuff: baseline }
}

export function cardGear(
  items: Parameters<typeof cardStuffStats>[0],
  userCardId: string,
  equipLevelScale: number,
  setDefs: EquipmentSetDefinition[],
  baseline: StuffStatBonuses,
): CardGear {
  return {
    bonuses: aggregateEquipmentBonuses(
      items,
      userCardId,
      equipLevelScale,
      setDefs,
    ),
    stuff: cardStuffStats(
      items,
      userCardId,
      equipLevelScale,
      setDefs,
      baseline,
    ),
  }
}

/**
 * Puissance d'une carte possédée, équipement inclus. Source unique partagée par
 * la grille de collection, le tri, le popup de détail et l'éditeur d'équipe pour
 * que la même carte affiche toujours la même valeur. PV, ATQ, DEF et VIT sont
 * arrondis avant l'agrégation, comme dans le panneau de détail.
 */
export function cardPower(
  card: { baseHp: number; baseAtk: number; baseDef: number; baseSpd: number },
  level: number,
  finishes: readonly CardVariant[],
  palier: number,
  gear: CardGear,
  curve: StatCurve,
): number {
  const s = displayStats(card, level, finishes, palier, gear.bonuses, curve)
  return computePower({
    hp: s.pv,
    atk: s.atq,
    def: s.def,
    spd: s.vit,
    ...gear.stuff,
  })
}

export function goldCostNextLevel(
  currentLevel: number,
  rarity: CardRarity,
  card: EconomyConfig['card'],
): number {
  return Math.round(
    card.goldCostBase *
      currentLevel ** card.goldCostExp *
      card.rarityMult[rarity],
  )
}

export function dustCostNextLevel(
  currentLevel: number,
  rarity: CardRarity,
  card: EconomyConfig['card'],
): number {
  return Math.round(
    card.dustCostBase *
      currentLevel ** card.dustCostExp *
      card.rarityMult[rarity],
  )
}

/**
 * Coûts cumulés de `from` à `to` (de `from` → `from + 1` jusqu'à `to - 1` →
 * `to`) — miroir de `totalGoldCost` / `totalDustCost` du back, qui facture la
 * montée multi-niveaux en une fois, remise appliquée au total.
 */
export function totalLevelCosts(
  from: number,
  to: number,
  rarity: CardRarity,
  card: EconomyConfig['card'],
): { gold: number; dust: number } {
  let gold = 0
  let dust = 0
  for (let n = from; n < to; n++) {
    gold += goldCostNextLevel(n, rarity, card)
    dust += dustCostNextLevel(n, rarity, card)
  }
  return { gold, dust }
}

export function maxLevelInPalier(palier: number): number {
  return 10 * palier
}

// Code de stat → libellé affiché. Deux raisons de ne pas se contenter des
// majuscules de la clé : les stats de stuff ne se lisent pas ainsi
// (`CRITRATE`), et les stats de base doivent porter le MÊME mot que les
// tuiles du `CombatPanel` — une pièce annonçait « ATK »/« SPD » là où la
// carte affiche « ATQ »/« VIT » pour la stat qu'elle fait bouger.
const STAT_LABELS: Record<string, string> = {
  HP: i18n.t('common:stats.hp'),
  ATK: i18n.t('common:stats.atk'),
  SPD: i18n.t('common:stats.spd'),
  CRITRATE: i18n.t('common:stats.critRate'),
  CRITDMG: i18n.t('common:stats.critDmg'),
  ARMORPEN: i18n.t('common:stats.armorPen'),
  LIFESTEAL: i18n.t('common:stats.lifesteal'),
}

// Clé de bonus → couleur de stat. Les clés portent leur stat en préfixe
// (`hpFlat`, `atkPct`, `critRatePct`…), donc on teste le préfixe plutôt que
// d'énumérer les 12 clés — une 13e stat n'aurait rien à changer ici.
// Partagé par la fiche de pièce et le guide des sets : une seule table de
// correspondance, sinon les deux écrans finissent par diverger.
const STAT_COLOR_BY_PREFIX: [string, string][] = [
  ['hp', 'var(--stat-hp)'],
  ['atk', 'var(--stat-atk)'],
  ['def', 'var(--stat-def)'],
  ['spd', 'var(--stat-spd)'],
  // Avant 'crit' : 'critDmgPct' commence par 'crit', l'ordre décide.
  ['critDmg', 'var(--stat-critdmg)'],
  ['crit', 'var(--stat-crit)'],
  ['armorPen', 'var(--stat-armorpen)'],
  ['lifesteal', 'var(--stat-lifesteal)'],
]

/** Variable CSS de couleur associée à une clé de bonus/sous-stat. */
export function statColorVar(key: string): string {
  const hit = STAT_COLOR_BY_PREFIX.find(([prefix]) => key.startsWith(prefix))
  return hit ? hit[1] : 'var(--stat-def)'
}

/**
 * Formate une clé de bonus d'équipement (`hpFlat`, `atkPct`, …) en libellé
 * lisible : `hpFlat` → `PV`, `atkPct` → `% ATQ`, etc.
 */
export function formatBonusKey(key: string): string {
  const pct = key.endsWith('Pct')
  if (!pct && !key.endsWith('Flat')) {
    return key
  }
  const base = key.replace(/Flat$|Pct$/, '').toUpperCase()
  const label = STAT_LABELS[base] ?? base
  return pct ? `% ${label}` : label
}

export function isAtTopOfPalier(level: number, palier: number): boolean {
  return level === maxLevelInPalier(palier)
}

/**
 * « −X % de dégâts subis » : part des dégâts absorbée par la DEF,
 * `DEF / (K + DEF)`. Une décimale sous 10 %, sinon une carte de bas niveau
 * afficherait « −0 % » ; rien sans DEF, ni sans seuil K valide (une config
 * en cache d'avant l'apparition du champ donnerait « −NaN % »).
 */
export function defReductionHint(
  def: number,
  k: number,
  locale: Locale,
): string | undefined {
  if (def <= 0 || !Number.isFinite(k) || k <= 0) {
    return undefined
  }
  const pct = (def / (k + def)) * 100
  return i18n.t('common:stats.defReduction', {
    pct: formatNumber(pct, locale, { maximumFractionDigits: pct < 10 ? 1 : 0 }),
  })
}
