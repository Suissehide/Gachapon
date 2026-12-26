/**
 * Un joueur simulé : son compte, ses gestes, et les vraies règles du jeu pour
 * tout ce qui se calcule (tirages, butin, coûts, combats, XP, arbre, quêtes).
 */

import { BASE_STATS } from '../../prisma/seed/balance-calibration'
import type { SkillEffectType } from '../../src/generated/client'
import {
  ALCHEMY_COST_KEYS,
  ALCHEMY_FROM_RARITIES,
  nextRarity,
} from '../../src/main/domain/alchemy/alchemy-rules'
import { extractRewardPreview } from '../../src/main/domain/campaign/campaign.domain'
import {
  computeLoot,
  nextWandererAppearsAt,
  pickLootKind,
  pickSpawnDelayMinutes,
} from '../../src/main/domain/campaign/wandering-monster-rules'
import {
  applyWeeklyModifiers,
  isFlawless,
  weeklyModifiers,
  weeklyRules,
} from '../../src/main/domain/campaign/weekly-challenge-rules'
import {
  goldCostNextLevel,
  MAX_PALIER,
  maxLevelInPalier,
  totalDustCost,
  totalGoldCost,
} from '../../src/main/domain/card-leveling/card-leveling.domain'
import { finishMultiplier } from '../../src/main/domain/collection/finishes'
import {
  boostRarityWeights,
  type FarmLoot,
  type FirstClearLoot,
  rollFarmCardDrop,
  rollFarmEquipmentDrop,
  rollFirstClearCardRarity,
  rollFirstClearEquipmentRarity,
  rollVictoryDrop,
} from '../../src/main/domain/combat/equipment-drop.domain'
import {
  battleRefund,
  freeRuns,
  withPct,
} from '../../src/main/domain/combat/free-battle'
import { BOARDS } from '../../src/main/domain/combat/grid/board'
import {
  defaultFormation,
  seatUnits,
} from '../../src/main/domain/combat/grid/formation'
import { GRID_RARITY_MULT } from '../../src/main/domain/combat/grid/grid-card-stats'
import { DEFAULT_GRID_RULES } from '../../src/main/domain/combat/grid/grid-rules'
import {
  type GridUnit,
  simulateGridBattle,
} from '../../src/main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../src/main/domain/combat/grid/grid-unit-builder'
import { calculateCombatPoints } from '../../src/main/domain/combat-points/combat-points.domain'
import {
  effectiveCombatConfig,
  effectiveSweepCost,
} from '../../src/main/domain/combat-points/combat-points.tx'
import { ACHIEVEMENT_DEFINITIONS } from '../../src/main/domain/content/achievements.definitions'
import {
  bossLoot,
  CHAPTER_COUNT,
  lootTableNormal,
  STAGES_PER_CHAPTER,
} from '../../src/main/domain/content/campaign.definitions'
import { STREAK_MILESTONES } from '../../src/main/domain/content/milestones.definitions'
import {
  campaignBoard,
  towerBoard,
  WANDERER_BOARD_ID,
} from '../../src/main/domain/content/monsters/encounter-boards'
import { CAMPAIGN_SCALES } from '../../src/main/domain/content/monsters/encounter-scales'
import {
  campaignEncounter,
  towerEncounter,
  wandererEncounter,
} from '../../src/main/domain/content/monsters/encounters'
import { RAID_TIERS } from '../../src/main/domain/content/raid.definitions'
import { cardSpell } from '../../src/main/domain/content/spells/catalog'
import { towerFloorLoot } from '../../src/main/domain/content/tower.definitions'
import {
  calculateTokens,
  effectiveRegenInterval,
} from '../../src/main/domain/economy/economy.domain'
import {
  discountedUpgradeGoldCost,
  EQUIP_START_LEVEL,
  isSubstatMilestone,
  rollMilestone,
  substatRangesFromConfig,
} from '../../src/main/domain/equipment/equipment-progression'
import {
  SET_KEYS,
  setBonusesFromConfig,
} from '../../src/main/domain/equipment/set-bonuses'
import { cometCapsuleCards } from '../../src/main/domain/gacha/card-pools'
import {
  effectivePityThreshold,
  pickVariant,
  weightFor,
} from '../../src/main/domain/gacha/gacha.domain'
import { generateOrderLines } from '../../src/main/domain/orders/order-generation'
import { suggestPicks } from '../../src/main/domain/orders/order-matching'
import {
  computeOrderReward,
  rewardConfigFrom,
} from '../../src/main/domain/orders/order-rewards'
import { QUEST_DEFINITIONS } from '../../src/main/domain/quests/quest-definitions'
import {
  isQuestEligible,
  weeklyQuestsForUser,
} from '../../src/main/domain/quests/quest-eligibility'
import {
  boostQuestReward,
  mondayOfUtcWeek,
  questIncrement,
  WEEKLY_BONUS_REWARD,
} from '../../src/main/domain/quests/quest-matching'
import { raidTierRewardAtLevel } from '../../src/main/domain/raid/raid-rules'
import { computeReturnChest } from '../../src/main/domain/return-bonus/return-bonus-rules'
import {
  applyPercentDiscount,
  applyShopDiscount,
} from '../../src/main/domain/shared/discount'
import {
  milestonesCrossed,
  skillPointsGained,
} from '../../src/main/domain/shared/level-rewards'
import { levelAfterXpGain } from '../../src/main/domain/shared/xp'
import {
  type Feature,
  isFeatureUnlocked,
} from '../../src/main/domain/skills/feature-unlocks'
import { getSkillEffects } from '../../src/main/domain/skills/skill-effects.domain'
import {
  calculateStreakUpdate,
  utcDayGap,
} from '../../src/main/domain/streak/streak.domain'
import {
  rollTowerDrop,
  rollTowerFirstClearDrop,
} from '../../src/main/domain/tower/tower-drop'
import {
  CAMPAIGN_EQUIPMENT_SLOTS,
  TOWER_ELEMENTS,
  TOWER_FLOOR_COUNT,
} from '../../src/main/domain/tower/tower-slots'
import type { collectSkillTree } from '../../src/test/helpers/skill-tree-seed'
import {
  ASTRAL_POOL,
  type ByRarity,
  byRarity,
  CARD_BY_ID,
  CARDS,
  type CatalogCard,
  ELEMENT_POOLS,
  FAMILIES,
  NORMAL_POOL,
  type Pool,
  pick,
  pieceFor,
  poolFrom,
  RARITIES,
  type Rarity,
} from './catalog'
import { DAY, MINUTE, START, setNow } from './clock'
import {
  dress,
  equipped,
  gearLevelGoal,
  newPiece,
  type Owned,
  type Piece,
  pieceScore,
} from './gear'
import type { Profile } from './profiles'
import { configOf, shopCost, type Tuning } from './scenario'

export type SkillTree = Awaited<ReturnType<typeof collectSkillTree>>
export type Currency = 'gold' | 'dust' | 'tokens'
type Capsule = keyof typeof ELEMENT_POOLS | 'ASTRAL' | 'COMET'

export type DayRow = {
  stage: number
  towers: number
  level: number
  gold: number
  dust: number
  pulls: number
  unique: number
  /** Cartes différentes du bassin normal, de commune à légendaire. */
  owned: number[]
  astral: number
  teamLevel: number
}

const TEAM_SIZE = 5
const LAST_STAGE = CHAPTER_COUNT * STAGES_PER_CHAPTER
/** Cartes que le joueur garde en réserve pour les faire monter. */
const BENCH = 12
const SWEEP_BATCH = 10

const chapterOf = (stage: number) => Math.ceil(stage / STAGES_PER_CHAPTER)
const indexOf = (stage: number) => ((stage - 1) % STAGES_PER_CHAPTER) + 1
const stageLoot = (stage: number) =>
  (indexOf(stage) === STAGES_PER_CHAPTER
    ? bossLoot(chapterOf(stage))
    : lootTableNormal(chapterOf(stage), indexOf(stage))) as unknown as {
    firstClear: FirstClearLoot
    farm: FarmLoot
  }
const STAGE_LOOT = Array.from({ length: LAST_STAGE }, (_, i) =>
  stageLoot(i + 1),
)
const TOWER_LOOT = Array.from(
  { length: TOWER_FLOOR_COUNT },
  (_, i) =>
    towerFloorLoot(i + 1) as unknown as {
      firstClear: FirstClearLoot
      farm: FarmLoot
    },
)
const WEEKLY_QUESTS = QUEST_DEFINITIONS.filter((q) => q.period === 'WEEKLY')
const ONESHOT_QUESTS = QUEST_DEFINITIONS.filter((q) => q.period === 'ONESHOT')

export class Player {
  readonly profile: Profile
  readonly tuning: Tuning
  readonly tree: SkillTree
  readonly #cfg
  readonly #setDefs
  readonly #ranges
  readonly #rarityMult
  /** Or pour passer du niveau n au suivant, calculé une fois. */
  readonly #levelGold: ByRarity<number[]>
  readonly #dustOf: ByRarity<number>
  readonly #priceOf: ByRarity<number>
  readonly #weightOf: ByRarity<number>

  now = START
  tokens
  #lastTokenAt: Date | null = null
  energy
  #lastEnergyAt: Date | null = null
  gold = 0
  dust = 0
  xp = 0
  level = 1
  #points = 0
  readonly skills = new Map<string, number>()
  effects = getSkillEffects([])
  readonly cards = new Map<string, Owned>()
  bag: Piece[] = []
  team: Owned[] = []
  #units: GridUnit[] | null = null
  stage = 0
  readonly towers = TOWER_ELEMENTS.map(() => 0)
  #pity = 0
  readonly #capsulePity = new Map<string, number>()

  pulls = 0
  readonly #counters = {
    recycled: 0,
    dustSpent: 0,
    wins: 0,
    bossWins: 0,
    flawless: 0,
  }
  readonly #done = new Set<string>()
  readonly #questProgress = new Map<string, number>()
  #weekKey = ''
  #weekQuests: typeof WEEKLY_QUESTS = []
  #streak = { last: null as Date | null, days: 0, best: 0 }
  #weeklyChallengeDone = ''
  #starterBought = { day: -1, count: 0 }
  #orders: { lines: ReturnType<typeof generateOrderLines>; dueAt: number }[] =
    []
  #delivered = { day: -1, count: 0 }
  #dismissed = -1
  #wanderer: { at: number; until: number } | null = null
  #shopHour = -1
  #raidWeek = ''
  /** Carte hors plafond que le joueur est en train de monter. */
  #project: Owned | null = null
  /** Poussière mise de côté pour le prochain palier. */
  #dustReserve = 0
  /** Défaites du jour : campagne, puis une par tour. */
  #lossesToday = { day: -1, campaign: 0, towers: new Set<string>() }

  /** Gains (+) et dépenses (−) cumulés par poste. */
  readonly ledger: Record<Currency, Record<string, number>> = {
    gold: {},
    dust: {},
    tokens: {},
  }
  /** Copie du journal tous les 30 jours. */
  readonly months: string[] = []
  readonly days: DayRow[] = []
  /** Par étage : instant de la première tentative, de la victoire, essais. */
  readonly attempts = new Map<
    number,
    { first: number; won: number | null; tries: number }
  >()
  sweeps = 0
  battles = 0

  constructor(profile: Profile, tuning: Tuning, tree: SkillTree) {
    this.profile = profile
    this.tuning = tuning
    this.tree = tree
    const cfg = configOf(tuning)
    this.#cfg = cfg
    this.tokens = cfg.tokenMaxStock
    this.energy = cfg['combat.pointsMax']
    this.#setDefs = setBonusesFromConfig(cfg)
    this.#ranges = substatRangesFromConfig(cfg)
    const named = (prefix: string) =>
      byRarity(
        (r) =>
          cfg[
            `${prefix}${r[0]}${r.slice(1).toLowerCase()}` as keyof typeof cfg
          ],
      )
    this.#rarityMult = named('card.rarityMult')
    this.#levelGold = byRarity((r) =>
      Array.from({ length: maxLevelInPalier(MAX_PALIER) }, (_, level) =>
        goldCostNextLevel(
          Math.max(1, level),
          r,
          cfg['card.goldCostBase'],
          cfg['card.goldCostExp'],
          this.#rarityMult,
        ),
      ),
    )
    this.#dustOf = named('dust')
    this.#priceOf = named('dailyShopPrice')
    this.#weightOf = byRarity((r) => tuning.dropWeight?.[r] ?? 1)
  }

  // --- Monnaies ------------------------------------------------------------

  #move(currency: Currency, post: string, amount: number): void {
    if (amount === 0) {
      return
    }
    this[currency] += amount
    const book = this.ledger[currency]
    book[post] = (book[post] ?? 0) + amount
    if (amount < 0 && currency === 'gold') {
      this.#track({ kind: 'GOLD_SPENT', amount: -amount })
    }
    if (amount < 0 && currency === 'dust') {
      this.#counters.dustSpent -= amount
    }
  }

  #gainXp(amount: number): void {
    this.xp += amount
    const c = this.#cfg
    const next = levelAfterXpGain(
      this.level,
      this.xp,
      c['xp.base'],
      c['xp.slope'],
      c['xp.levelCap'],
    )
    if (next <= this.level) {
      return
    }
    const before = this.level
    this.level = next
    this.#points += skillPointsGained(before, next)
    for (const pack of milestonesCrossed(
      before,
      next,
      this.effects.milestoneBonus,
    )) {
      this.#move('tokens', 'paliers de niveau', pack.tokens)
      this.#move('dust', 'paliers de niveau', pack.dust)
    }
    if (c['levelup.refillEnergy'] === 1) {
      this.energy = Math.max(this.energy, this.#combat().maxStock)
    }
    this.#investPoints()
  }

  #combat() {
    const c = this.#cfg
    return effectiveCombatConfig(
      {
        maxStock: c['combat.pointsMax'],
        regenSeconds: c['combat.regenSeconds'],
        battleCost: c['combat.battleCost'],
        sweepCost: c['combat.sweepCost'],
      },
      this.effects,
    )
  }

  #settle(): void {
    const c = this.#cfg
    const t = calculateTokens(
      this.#lastTokenAt,
      this.tokens,
      effectiveRegenInterval({
        intervalMinutes: c.tokenRegenIntervalMinutes,
        reductionMinutes: this.effects.regenReductionMinutes,
        lootBonusPct: 0,
      }),
      c.tokenMaxStock + this.effects.tokenVaultBonus,
      this.effects.multiTokenChance,
    )
    this.#move('tokens', 'régénération', t.tokens - this.tokens)
    this.ledger.tokens['(perdus, stock plein)'] =
      (this.ledger.tokens['(perdus, stock plein)'] ?? 0) + t.overflow
    this.#lastTokenAt = t.newLastTokenAt
    const combat = this.#combat()
    const e = calculateCombatPoints(
      this.#lastEnergyAt,
      this.energy,
      combat.regenSeconds,
      combat.maxStock,
    )
    this.energy = e.combatPoints
    this.#lastEnergyAt = e.newLastCombatPointAt
  }

  // --- Arbre ---------------------------------------------------------------

  #investPoints(): void {
    let changed = false
    for (;;) {
      const node = this.#nextNode()
      if (!node) {
        break
      }
      const rank = (this.skills.get(node.effectType) ?? 0) + 1
      const cost = node.levels.find((l) => l.level === rank)?.cost ?? 1
      if (cost > this.#points) {
        break
      }
      this.#points -= cost
      this.skills.set(node.effectType, rank)
      changed = true
      this.#track({ kind: 'SKILL_INVESTED', amount: 1 })
      if (node.effectType.startsWith('UNLOCK_')) {
        this.#track({ kind: 'FEATURE_UNLOCKED' })
      }
    }
    if (changed) {
      this.effects = getSkillEffects(
        this.tree.nodes.flatMap((n) => {
          const rank = this.skills.get(n.effectType) ?? 0
          const row = n.levels.find((l) => l.level === rank)
          return row
            ? [
                {
                  effectType: n.effectType as SkillEffectType,
                  effect:
                    this.tuning.skills?.[n.effectType as SkillEffectType]?.[
                      rank - 1
                    ] ?? row.effect,
                  malus: row.malus ?? null,
                },
              ]
            : []
        }),
      )
    }
  }

  /** Le nœud visé : celui du plan, sinon n'importe lequel d'ouvert. */
  #nextNode() {
    const open = this.tree.nodes.filter(
      (n) =>
        (this.skills.get(n.effectType) ?? 0) < n.maxLevel &&
        this.tree.edges
          .filter((e) => e.toNodeId === n.id)
          .every((e) => {
            const parent = this.tree.nodes.find((p) => p.id === e.fromNodeId)
            return (
              (this.skills.get(parent?.effectType ?? '') ?? 0) >= e.minLevel
            )
          }),
    )
    for (const [effect, rank] of this.profile.build) {
      if ((this.skills.get(effect) ?? 0) < rank) {
        const node = open.find((n) => n.effectType === effect)
        if (node) {
          return node
        }
      }
    }
    // Les nœuds à compromis se choisissent en connaissance de cause.
    const free = open.filter((n) => !n.effectType.startsWith('TRADE_'))
    return free.length > 0 ? pick(free) : undefined
  }

  // --- Quêtes et succès ----------------------------------------------------

  #track(event: {
    kind: string
    amount?: number
    rarity?: string
    wasDuplicate?: boolean
  }): void {
    for (const quest of [...ONESHOT_QUESTS, ...this.#weekQuests]) {
      if (this.#done.has(quest.key) || quest.criterion.event !== event.kind) {
        continue
      }
      const progress =
        (this.#questProgress.get(quest.key) ?? 0) +
        questIncrement(
          quest.criterion,
          event as Parameters<typeof questIncrement>[1],
        )
      this.#questProgress.set(quest.key, progress)
      if (progress >= quest.criterion.target) {
        this.#done.add(quest.key)
        const reward = boostQuestReward(
          {
            tokens: quest.rewardTokens,
            dust: quest.rewardDust,
            xp: quest.rewardXp ?? 0,
          },
          this.effects.questRewardPct,
        )
        this.#move('tokens', 'quêtes', reward.tokens)
        this.#move('dust', 'quêtes', reward.dust)
        this.#gainXp(reward.xp)
        if (
          quest.period === 'WEEKLY' &&
          this.#weekQuests.every((q) => this.#done.has(q.key))
        ) {
          const bonus = boostQuestReward(
            WEEKLY_BONUS_REWARD,
            this.effects.questRewardPct,
          )
          this.#move('gold', 'quêtes', bonus.gold)
          this.#gainXp(bonus.xp)
        }
      }
    }
  }

  #unlocked = (feature: Feature): boolean =>
    this.profile.usesFeatures && isFeatureUnlocked(this.effects, feature)

  #claimAchievements(): void {
    const owned = [...this.cards.values()]
    const rarityOf = (o: Owned) => CARD_BY_ID.get(o.id)?.rarity
    const count = (test: (o: Owned) => boolean) => owned.filter(test).length
    const value = (criterion: Record<string, unknown>): number => {
      switch (criterion.type) {
        case 'PULL_COUNT':
          return this.pulls
        case 'DUST_SPENT':
          return this.#counters.dustSpent
        case 'CARDS_RECYCLED':
          return this.#counters.recycled
        case 'OWN_RARITY_COUNT':
          return count(
            (o) =>
              (!criterion.rarity || rarityOf(o) === criterion.rarity) &&
              (!criterion.variant ||
                o.finishes.includes(criterion.variant as never)),
          )
        case 'COLLECTION_COMPLETE':
          return CARDS.every(
            (c) => c.rarity !== 'COMMON' || this.cards.has(c.id),
          )
            ? 1
            : 0
        case 'SETS_COMPLETED':
          return FAMILIES.filter((f) =>
            CARDS.every((c) => c.setId !== f || this.cards.has(c.id)),
          ).length
        case 'STREAK_REACHED':
          return this.#streak.best
        case 'LEVEL_REACHED':
          return this.level
        case 'STAGES_CLEARED_COUNT':
          return this.#counters.wins
        case 'BOSS_DEFEATS_COUNT':
          return this.#counters.bossWins
        case 'FLAWLESS_CLEARS_COUNT':
          return this.#counters.flawless
        case 'CAMPAIGN_CHAPTER_REACHED':
          return chapterOf(Math.max(1, this.stage))
        case 'CARDS_AT_MAX_LEVEL':
          return count((o) => o.level >= maxLevelInPalier(MAX_PALIER))
        case 'CUSTOM_EVENT':
          return criterion.handlerKey === 'dust_balance_10k'
            ? Number(this.dust >= 10_000)
            : criterion.handlerKey === 'same_card_two_variants'
              ? count((o) => o.finishes.length > 0)
              : Number(this.pulls > 0)
        default:
          return 0
      }
    }
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      if (this.#done.has(`succes:${def.key}`)) {
        continue
      }
      const criterion = def.criterion as Record<string, unknown>
      if (value(criterion) >= Number(criterion.threshold ?? 1)) {
        this.#done.add(`succes:${def.key}`)
        this.#move('tokens', 'succès', def.reward.tokens)
        this.#move('dust', 'succès', def.reward.dust)
        this.#gainXp(def.reward.xp)
        if (def.reward.cardRarity) {
          this.#grant(pick(NORMAL_POOL.of[def.reward.cardRarity as Rarity]))
        }
      }
    }
  }

  // --- Cartes --------------------------------------------------------------

  #grant(card: CatalogCard, variant = 'NORMAL'): boolean {
    const held = this.cards.get(card.id)
    if (!held) {
      this.cards.set(card.id, {
        id: card.id,
        quantity: 1,
        level: 1,
        palier: 1,
        finishes: variant === 'NORMAL' ? [] : [variant as never],
        gear: [],
      })
      return false
    }
    held.quantity += 1
    if (variant !== 'NORMAL' && !held.finishes.includes(variant as never)) {
      held.finishes.push(variant as never)
    }
    return true
  }

  /**
   * Rareté puis carte uniforme dans la rareté : même loi que le tirage pondéré
   * du jeu, où toutes les cartes d'une rareté ont le même poids.
   */
  #draw(pool: Pool, forceLegendary: boolean): CatalogCard {
    const golden =
      !forceLegendary && Math.random() * 100 < this.effects.goldenBallChance
    const allowed = forceLegendary
      ? (['LEGENDARY'] as const)
      : golden
        ? RARITIES.slice(2)
        : RARITIES
    const weights = allowed.map(
      (r) =>
        NORMAL_POOL.of[r].length *
        this.#weightOf[r] *
        weightFor(NORMAL_POOL.of[r][0] as never, this.effects.luckMultiplier),
    )
    let roll = Math.random() * weights.reduce((a, b) => a + b, 0)
    let rarity: Rarity = allowed[allowed.length - 1] as Rarity
    for (const [i, w] of weights.entries()) {
      roll -= w
      if (roll <= 0) {
        rarity = allowed[i] as Rarity
        break
      }
    }
    return pick(pool.of[rarity])
  }

  #recordPull(card: CatalogCard): void {
    const variant = pickVariant(
      card.rarity,
      this.#cfg,
      this.effects.variantLuckMultiplier,
    )
    const wasDuplicate = this.#grant(card, variant)
    if (
      wasDuplicate &&
      Math.random() * 100 < this.effects.duplicateEchoChance
    ) {
      this.#grant(card)
    }
    this.pulls += 1
    this.#track({ kind: 'PULL_COMPLETED', rarity: card.rarity, wasDuplicate })
    this.#gainXp(
      Math.round(
        this.#cfg.xpPerPull *
          this.#cfg['xp.gainMult'] *
          (1 + this.effects.pullXpBonus / 100),
      ),
    )
  }

  #spendTokens(): void {
    while (this.tokens >= this.#cfg['gacha.pullTokenCost']) {
      if (Math.random() * 100 >= this.effects.freePullChance) {
        this.#move('tokens', 'tirages', -this.#cfg['gacha.pullTokenCost'])
      }
      const threshold = effectivePityThreshold(
        this.#cfg.pityThreshold,
        this.effects.pityReduction,
      )
      const card = this.#draw(NORMAL_POOL, this.#pity >= threshold)
      this.#pity = card.rarity === 'LEGENDARY' ? 0 : this.#pity + 1
      this.#recordPull(card)
    }
  }

  #openCapsules(type: Capsule, pool: Pool, count: number): void {
    const key =
      type === 'ASTRAL'
        ? 'astral.pityThreshold'
        : type === 'COMET'
          ? 'comet.pityThreshold'
          : 'pityThreshold'
    const threshold = effectivePityThreshold(
      this.#cfg[key],
      this.effects.pityReduction,
    )
    for (let i = 0; i < count; i++) {
      const pity = this.#capsulePity.get(type) ?? 0
      const card = this.#draw(pool, pity >= threshold)
      this.#capsulePity.set(type, card.rarity === 'LEGENDARY' ? 0 : pity + 1)
      this.#recordPull(card)
    }
  }

  /** Niveau que la carte peut atteindre avec ses exemplaires. */
  #reach = (o: Owned): number =>
    maxLevelInPalier(Math.min(MAX_PALIER, o.palier + o.quantity - 1))

  /** Prix d'une carte choisie par la liste de vœux, possédée ou non. */
  #wishPrice = (r: Rarity): number =>
    this.#priceOf[r] *
    this.#cfg[
      `wishlist.priceMultiplier${r[0]}${r.slice(1).toLowerCase()}` as 'wishlist.priceMultiplierCommon'
    ]

  /**
   * Ce que coûte un exemplaire de plus d'une carte précise. Les cartes astrales
   * ne se vendent pas ; un scénario peut proposer un autre prix.
   */
  #copyPrice(o: Owned): number | undefined {
    const rarity = this.#rarity(o)
    const special = this.tuning.copyPrice?.[rarity]
    if (special !== undefined) {
      return special
    }
    const sold = NORMAL_POOL.cards.some((c) => c.id === o.id)
    return this.tuning.buysCopies && sold ? this.#wishPrice(rarity) : undefined
  }

  #rarity = (o: Owned): Rarity => CARD_BY_ID.get(o.id)?.rarity ?? 'COMMON'

  /** Force d'une carte une fois montée avec l'or et les exemplaires du moment. */
  #promise(o: Owned): number {
    const rarity = this.#rarity(o)
    const reach = this.#reach(o)
    let budget = this.gold / 3
    let level = o.level
    while (level < reach) {
      budget -= this.#levelGold[rarity][level] ?? 0
      if (budget < 0) {
        break
      }
      level += 1
    }
    return this.#strengthAt(o, level)
  }

  #strengthAt = (o: Owned, level: number): number =>
    GRID_RARITY_MULT[this.#rarity(o)] *
    (1 + 0.09 * (level - 1)) *
    1.15 ** (Math.ceil(level / 10) - 1) *
    finishMultiplier(o.finishes)

  /** Niveau visé si le joueur achète les exemplaires qui lui manquent. */
  #goal = (o: Owned): number =>
    this.#copyPrice(o) === undefined
      ? this.#reach(o)
      : maxLevelInPalier(MAX_PALIER)

  /**
   * L'équipe est montée au maximum : le joueur investit dans la carte qui la
   * renforce le plus pour la poussière qu'elle demande.
   */
  #raiseSuccessor(): void {
    this.#dustReserve = 0
    if (this.team.some((o) => o.level < this.#reach(o))) {
      return
    }
    const done =
      !this.#project || this.#project.level >= this.#goal(this.#project)
    if (done) {
      this.#project = this.#nextProject()
    }
    const project = this.#project
    if (!project) {
      return
    }
    this.#levelCards([project], this.gold, true)
    if (
      project.level < this.#goal(project) &&
      this.#reach(project) === project.level
    ) {
      this.#dustReserve = this.#copyPrice(project) ?? 0
    }
  }

  #nextProject(): Owned | null {
    const role = (o: Owned) => CARD_BY_ID.get(o.id)?.archetype
    const now = (o: Owned) => this.#strengthAt(o, this.#reach(o))
    const weakest = [...this.team].sort((a, b) => now(a) - now(b))[0]
    if (!weakest) {
      return null
    }
    const others = this.team.filter((o) => o !== weakest)
    let best: Owned | null = null
    let bestValue = 0
    for (const o of this.cards.values()) {
      const inTeam = this.team.includes(o)
      const crowded =
        !inTeam && others.filter((t) => role(t) === role(o)).length >= 2
      const gain =
        this.#strengthAt(o, this.#goal(o)) / now(inTeam ? o : weakest) - 1
      if (crowded || gain < 0.03) {
        continue
      }
      const copies = Math.max(0, MAX_PALIER - o.palier - o.quantity + 1)
      // 5 000 : l'ordre de grandeur de la poussière des niveaux eux-mêmes.
      const value = gain / (5000 + copies * (this.#copyPrice(o) ?? 0))
      if (value > bestValue) {
        best = o
        bestValue = value
      }
    }
    return best
  }

  #bench(): Owned[] {
    return [...this.cards.values()]
      .map((o) => ({ o, score: this.#promise(o) }))
      .sort((a, b) => b.score - a.score)
      .map((x) => x.o)
  }

  #chooseTeam(bench: Owned[]): void {
    const roleOf = (o: Owned) => CARD_BY_ID.get(o.id)?.archetype
    const team: Owned[] = []
    const take = (o: Owned | undefined) => {
      if (o && !team.includes(o) && team.length < TEAM_SIZE) {
        team.push(o)
      }
    }
    const near = bench.slice(0, BENCH)
    take(near.find((o) => roleOf(o) === 'TANK' || roleOf(o) === 'FIGHTER'))
    take(near.find((o) => roleOf(o) === 'SUPPORT'))
    for (const o of bench) {
      if (team.filter((t) => roleOf(t) === roleOf(o)).length < 2) {
        take(o)
      }
    }
    for (const o of bench) {
      take(o)
    }
    this.team = team
    this.#units = null
  }

  /** Un doublon par palier, acheté s'il manque et si `buy` l'autorise. */
  #ascend(o: Owned, buy: boolean): boolean {
    if (o.quantity > 1) {
      o.quantity -= 1
    } else {
      const price = this.#copyPrice(o)
      if (!buy || price === undefined || price > this.dust) {
        return false
      }
      this.#move('dust', 'doublons achetés', -price)
    }
    o.palier += 1
    return true
  }

  #levelCards(cards: readonly Owned[], budget: number, buy = false): void {
    const limit = buy ? this.#goal : this.#reach
    const c = this.#cfg
    let left = Math.min(budget, this.gold)
    for (;;) {
      const next = cards
        .filter((o) => o.level < limit(o))
        .sort((a, b) => a.level - b.level)[0]
      if (!next) {
        return
      }
      if (
        next.level === maxLevelInPalier(next.palier) &&
        !this.#ascend(next, buy)
      ) {
        return
      }
      const rarity = this.#rarity(next)
      const gold = applyPercentDiscount(
        totalGoldCost(
          next.level,
          next.level + 1,
          rarity,
          c['card.goldCostBase'],
          c['card.goldCostExp'],
          this.#rarityMult,
        ),
        this.effects.cardLevelGoldDiscount,
      )
      const dust = applyPercentDiscount(
        totalDustCost(
          next.level,
          next.level + 1,
          rarity,
          c['card.dustCostBase'],
          c['card.dustCostExp'],
          this.#rarityMult,
        ),
        this.effects.upgradeDustDiscount,
      )
      if (gold > left || dust > this.dust) {
        return
      }
      left -= gold
      this.#move('gold', 'niveaux de cartes', -gold)
      this.#move('dust', 'niveaux de cartes', -dust)
      next.level += 1
      this.#track({ kind: 'CARD_LEVELED', amount: 1 })
    }
  }

  #dressTeam(): void {
    this.bag.push(...[...this.cards.values()].flatMap((o) => o.gear.splice(0)))
    let free = this.bag
    for (const o of this.team) {
      o.gear = dress(o, free, this.#setDefs, this.profile.optimizesGear)
      const worn = new Set(o.gear)
      free = free.filter((p) => !worn.has(p))
    }
    this.bag = free
    const pieces = this.team.flatMap((o) => o.gear)
    const salvage = byRarity(
      (r) =>
        this.#cfg[
          `equip.salvageGold${r[0]}${r.slice(1).toLowerCase()}` as 'equip.salvageGoldCommon'
        ],
    )
    // Le joueur garde trois pièces de rechange par emplacement et par set.
    const kept = new Map<string, number>()
    this.bag = this.bag
      .sort((a, b) => pieceScore(b) - pieceScore(a))
      .filter((p) => {
        const key = this.profile.optimizesGear
          ? `${p.row.slot}/${p.row.setKey}`
          : p.row.slot
        const n = kept.get(key) ?? 0
        kept.set(key, n + 1)
        if (n < (this.profile.optimizesGear ? 2 : 5)) {
          return true
        }
        this.#move(
          'gold',
          'équipement recyclé',
          withPct(salvage[p.row.rarity as Rarity], this.effects.salvageBonus),
        )
        this.#track({ kind: 'EQUIPMENT_SALVAGED', amount: 1 })
        return false
      })
    for (const p of pieces.sort((a, b) => pieceScore(b) - pieceScore(a))) {
      while (p.level < gearLevelGoal(p)) {
        const c = this.#cfg
        const cost = discountedUpgradeGoldCost(
          p.level,
          c['equip.goldCostBase'],
          c['equip.goldCostExp'],
          c[
            `equip.rarityMult${p.row.rarity[0]}${p.row.rarity.slice(1).toLowerCase()}` as 'equip.rarityMultCommon'
          ],
          this.effects.equipUpgradeDiscount,
        )
        if (cost > this.gold * 0.5) {
          break
        }
        this.#move('gold', "niveaux d'équipement", -cost)
        p.level += 1
        if (p.level > EQUIP_START_LEVEL && isSubstatMilestone(p.level)) {
          p.substats = rollMilestone(
            p.substats,
            this.#ranges,
            Math.random,
          ).substats
        }
        this.#track({ kind: 'EQUIPMENT_UPGRADED', amount: 1 })
      }
    }
    this.#units = null
  }

  #strengthen(): void {
    const bench = this.#bench()
    this.#chooseTeam(bench)
    this.#levelCards(this.team, this.gold * 0.7)
    this.#dressTeam()
  }

  // --- Doublons ------------------------------------------------------------

  #spare(bench: ReadonlySet<Owned>, o: Owned): number {
    const rarity = this.#rarity(o)
    const climbs =
      bench.has(o) || (rarity !== 'COMMON' && rarity !== 'UNCOMMON')
    const keep = 1 + (climbs ? MAX_PALIER - o.palier : 0)
    return Math.max(0, o.quantity - keep)
  }

  #useDuplicates(): void {
    const bench = new Set(this.#bench().slice(0, BENCH))
    if (this.#unlocked('orders')) {
      this.#deliverOrders(bench)
    }
    if (this.#unlocked('alchemy')) {
      this.#transmute(bench)
    }
    for (const o of this.cards.values()) {
      const spare = this.#spare(bench, o)
      if (spare > 0) {
        o.quantity -= spare
        this.#counters.recycled += spare
        this.#move(
          'dust',
          'doublons recyclés',
          Math.round(
            this.#dustOf[this.#rarity(o)] *
              spare *
              this.effects.dustHarvestMultiplier,
          ),
        )
        this.#track({ kind: 'CARD_RECYCLED', amount: spare })
      }
    }
  }

  #missing = (pool: Pool, rarity: Rarity): number =>
    pool.of[rarity].filter((c) => !this.cards.has(c.id)).length /
    Math.max(1, pool.of[rarity].length)

  #transmute(bench: ReadonlySet<Owned>): void {
    for (const from of ALCHEMY_FROM_RARITIES as Rarity[]) {
      const to = nextRarity(from) as Rarity
      const cost = this.#cfg[ALCHEMY_COST_KEYS[from as 'COMMON']]
      for (;;) {
        const stacks = [...this.cards.values()].filter(
          (o) => this.#rarity(o) === from && this.#spare(bench, o) > 0,
        )
        const total = stacks.reduce((s, o) => s + this.#spare(bench, o), 0)
        const recycled =
          cost * this.#dustOf[from] * this.effects.dustHarvestMultiplier
        const worth =
          this.#dustOf[to] + this.#missing(NORMAL_POOL, to) * this.#priceOf[to]
        if (total < cost || worth <= recycled) {
          break
        }
        let need = cost
        for (const o of stacks) {
          const taken = Math.min(need, this.#spare(bench, o))
          o.quantity -= taken
          need -= taken
        }
        this.#grant(pick(NORMAL_POOL.of[to]), pickVariant(to, this.#cfg))
        this.#track({ kind: 'ALCHEMY_TRANSMUTED' })
      }
    }
  }

  #deliverOrders(bench: ReadonlySet<Owned>): void {
    const c = this.#cfg
    const day = Math.floor(this.now / DAY)
    if (this.#delivered.day !== day) {
      this.#delivered = { day, count: 0 }
    }
    const slots = c['orders.slots'] + this.effects.orderSlots
    const cooldown =
      (c['orders.cooldownMinutes'] - this.effects.orderCooldownReduction) *
      MINUTE
    const stacks = () =>
      [...this.cards.values()].flatMap((o) => {
        const card = CARD_BY_ID.get(o.id) as CatalogCard
        const available = this.#spare(bench, o)
        return available > 0
          ? [{ ...card, userCardId: o.id, cardId: o.id, available }]
          : []
      })
    const rarest = [...this.cards.values()].reduce<Rarity>(
      (max, o) =>
        RARITIES.indexOf(this.#rarity(o)) > RARITIES.indexOf(max)
          ? this.#rarity(o)
          : max,
      'COMMON',
    )
    for (let slot = 0; slot < slots; slot++) {
      const posted = this.#orders[slot]
      const empty = !posted || posted.lines.length === 0
      if (posted && empty && posted.dueAt > this.now) {
        continue
      }
      const lines = empty
        ? generateOrderLines({
            duplicates: stacks() as never,
            pool: NORMAL_POOL.cards as never,
            maxOwnedRarity: rarest,
            feasible: slot < c['orders.feasibleSlots'],
            rng: Math.random,
          })
        : posted.lines
      this.#orders[slot] = { lines, dueAt: this.now }
      const picks = suggestPicks(lines, stacks() as never)
      if (picks && this.#delivered.count < c['orders.dailyCap']) {
        this.#payOrder(lines, picks)
        this.#orders[slot] = { lines: [], dueAt: this.now + cooldown }
      } else if (!picks && this.#dismissed !== day) {
        this.#dismissed = day
        this.#orders[slot] = { lines: [], dueAt: this.now }
      }
    }
  }

  #payOrder(
    lines: ReturnType<typeof generateOrderLines>,
    picks: NonNullable<ReturnType<typeof suggestPicks>>,
  ): void {
    for (const p of picks) {
      const o = this.cards.get(p.userCardId)
      if (o) {
        o.quantity -= p.amount
      }
    }
    const reward = computeOrderReward(lines, rewardConfigFrom(this.#cfg))
    const gold = withPct(reward.gold, this.effects.orderGoldPct)
    this.#move('gold', 'commandes', gold)
    this.#move('dust', 'commandes', reward.dust)
    this.#move('tokens', 'commandes', reward.tokens)
    this.#delivered.count += 1
    this.#track({ kind: 'ORDER_DELIVERED' })
  }

  // --- Achats --------------------------------------------------------------

  #buyTokens(): void {
    const day = Math.floor(this.now / DAY)
    if (this.#starterBought.day !== day) {
      this.#starterBought = { day, count: 0 }
    }
    const priceOf = (name: string) =>
      applyShopDiscount(
        shopCost(this.tuning, name),
        this.effects.goldShopDiscount,
      )
    const buy = (name: string, tokens: number) => {
      this.#move('gold', 'packs de jetons', -priceOf(name))
      this.#move('tokens', "achetés avec l'or", tokens)
    }
    while (
      this.#starterBought.count < 2 &&
      this.gold >= priceOf('Pack Starter')
    ) {
      buy('Pack Starter', 10)
      this.#starterBought.count += 1
    }
    // Le gros pack est le moins cher au jeton : l'acharné épargne pour lui.
    const large = this.profile.buysDuplicates
      ? { name: 'Pack Légende', tokens: 150 }
      : { name: 'Pack Aventurier', tokens: 50 }
    while (this.gold >= priceOf(large.name)) {
      buy(large.name, large.tokens)
    }
  }

  /** Ce que rapporte une capsule en cartes manquantes, au prix du Marché. */
  #capsuleWorth(pool: Pool): number {
    const weights = byRarity(
      (r) =>
        NORMAL_POOL.of[r].length *
        this.#weightOf[r] *
        (NORMAL_POOL.of[r][0]?.dropWeight ?? 0),
    )
    const total = RARITIES.reduce((s, r) => s + weights[r], 0)
    return RARITIES.reduce(
      (s, r) =>
        s +
        (weights[r] / total) *
          (this.#missing(pool, r) * this.#priceOf[r] + this.#dustOf[r] / 2),
      0,
    )
  }

  #marketStall(): CatalogCard[] {
    const luck =
      this.#cfg['dailyShop.rareLuck'] * this.effects.dailyShopLuckMultiplier
    const weights = RARITIES.map(
      (r) =>
        NORMAL_POOL.of[r].length *
        weightFor(NORMAL_POOL.of[r][0] as never, luck),
    )
    const total = weights.reduce((a, b) => a + b, 0)
    return Array.from({ length: 4 + this.effects.dailyShopSlots }, () => {
      let roll = Math.random() * total
      const i = weights.findIndex((w) => {
        roll -= w
        return roll <= 0
      })
      return pick(NORMAL_POOL.of[RARITIES[Math.max(0, i)] as Rarity])
    })
  }

  /** L'étal change toutes les heures : on ne le voit qu'une fois. */
  #visitMarket(): void {
    const hour = Math.floor(this.now / (60 * MINUTE))
    if (hour === this.#shopHour) {
      return
    }
    this.#shopHour = hour
    for (const card of this.#marketStall()) {
      const held = this.cards.get(card.id)
      const climbs =
        held !== undefined &&
        (held === this.#project ||
          (this.profile.buysDuplicates && this.team.includes(held))) &&
        this.#reach(held) < maxLevelInPalier(MAX_PALIER)
      const price = applyPercentDiscount(
        this.#priceOf[card.rarity],
        this.effects.shopDiscount,
      )
      const spendable =
        this.dust - (held === this.#project ? 0 : this.#dustReserve)
      if ((!held || climbs) && spendable >= price) {
        this.#move('dust', 'Marché', -price)
        this.#grant(card)
      }
    }
  }

  /** La carte manquante la moins surpayée par la liste de vœux. */
  #bestWish() {
    return RARITIES.flatMap((r) => {
      const target = NORMAL_POOL.of[r].find((c) => !this.cards.has(c.id))
      return target
        ? [
            {
              target,
              price: this.#wishPrice(r),
              ratio: this.#priceOf[r] / this.#wishPrice(r),
            },
          ]
        : []
    }).sort((x, y) => y.ratio - x.ratio)[0]
  }

  #spendDust(): void {
    this.#visitMarket()
    const comet = poolFrom(
      cometCapsuleCards([...NORMAL_POOL.cards], mondayOfUtcWeek(new Date())),
    )
    const offers: [Capsule, Pool, string][] = [
      ['FIRE', ELEMENT_POOLS.FIRE as Pool, '10 jetons Feu'],
      ['WATER', ELEMENT_POOLS.WATER as Pool, '10 jetons Eau'],
      ['NATURE', ELEMENT_POOLS.NATURE as Pool, '10 jetons Nature'],
      ['EARTH', ELEMENT_POOLS.EARTH as Pool, '10 jetons Terre'],
      ['ASTRAL', ASTRAL_POOL, '10 jetons astraux'],
      ['COMET', comet, '10 jetons Constellation'],
    ]
    for (let guard = 0; guard < 100; guard++) {
      // Un bassin complet ne donnerait plus que des doublons.
      const capsules = offers
        .filter(([, pool]) => RARITIES.some((r) => this.#missing(pool, r) > 0))
        .map(([type, pool, name]) => {
          const price = applyShopDiscount(
            shopCost(this.tuning, name),
            this.effects.shopDiscount,
          )
          return {
            type,
            pool,
            price,
            ratio: (10 * this.#capsuleWorth(pool)) / price,
          }
        })
        .sort((a, b) => b.ratio - a.ratio)
      const capsule = capsules[0]
      const wish = this.#bestWish()
      if (wish && wish.ratio > (capsule?.ratio ?? 0)) {
        if (this.dust - this.#dustReserve < wish.price) {
          return
        }
        this.#move('dust', 'vœux', -wish.price)
        this.#grant(wish.target)
        continue
      }
      if (!capsule || this.dust - this.#dustReserve < capsule.price) {
        return
      }
      this.#move('dust', 'capsules', -capsule.price)
      this.#openCapsules(capsule.type, capsule.pool, 10)
    }
  }

  // --- Combats -------------------------------------------------------------

  #teamUnits(): GridUnit[] {
    if (!this.#units) {
      const roles = this.team.map(
        (o) => CARD_BY_ID.get(o.id)?.archetype ?? 'BALANCED',
      )
      const cells = defaultFormation(roles)
      this.#units = this.team.map((o, i) =>
        toGridUnit(
          {
            id: `A${i}`,
            cell: cells[i] as GridUnit['cell'],
            code: o.id,
            level: o.level,
            palier: o.palier,
            finishes: o.finishes,
            pieces: equipped(o.gear),
            setDefs: this.#setDefs,
            baseStats: BASE_STATS,
            spell: cardSpell(o.id).spell,
          },
          DEFAULT_GRID_RULES,
        ),
      )
    }
    return this.#units
  }

  #fight(
    enemies: GridUnit[],
    board: (typeof BOARDS)[keyof typeof BOARDS],
    rules?: ReturnType<typeof weeklyRules>,
  ): { won: boolean; flawless: boolean } {
    const teamA = seatUnits(this.#teamUnits(), board.deployA)
    const sim = simulateGridBattle({
      board,
      teamA,
      teamB: seatUnits(enemies, board.deployB),
      seed: String(Math.random()),
      ...(rules && { rules }),
    })
    this.battles += 1
    const won = sim.won === 'A'
    return { won, flawless: won && isFlawless(teamA, sim.log) }
  }

  #campaignEnemies(stage: number): GridUnit[] {
    const [c, i] = [chapterOf(stage), indexOf(stage)]
    const mult = this.tuning.enemyScale?.(c, i) ?? 1
    const scale = CAMPAIGN_SCALES[c - 1]?.[i - 1] ?? 1
    return campaignEncounter(c, i, scale * mult)
  }

  #dropPiece(slot: string, setKey: string, rarity: string): void {
    this.bag.push(newPiece(pieceFor(slot, setKey, rarity), this.#ranges))
    this.#track({ kind: 'EQUIPMENT_OBTAINED', rarity })
  }

  #winStage(): void {
    this.stage += 1
    const loot = STAGE_LOOT[this.stage - 1] as (typeof STAGE_LOOT)[number]
    const gains = this.#preview(loot).firstClear
    this.#move('gold', 'premiers passages', gains.gold)
    this.#move('dust', 'premiers passages', gains.dust)
    this.#gainXp(gains.xp)
    const gear = rollFirstClearEquipmentRarity(loot.firstClear, Math.random)
    if (gear) {
      this.#dropPiece(pick(CAMPAIGN_EQUIPMENT_SLOTS), pick(SET_KEYS), gear)
    }
    const card = rollFirstClearCardRarity(loot.firstClear, Math.random)
    if (card) {
      this.#grant(pick(NORMAL_POOL.of[card]))
    }
  }

  #preview(loot: (typeof STAGE_LOOT)[number]) {
    return extractRewardPreview(
      loot,
      { ...this.effects, combatXpMult: this.#cfg['xp.gainMult'] },
      0,
    )
  }

  #countWin(boss: boolean, flawless: boolean, campaign: boolean): void {
    if (campaign) {
      this.#counters.wins += 1
      this.#counters.bossWins += Number(boss)
      this.#counters.flawless += Number(flawless)
    }
    this.#track({ kind: 'STAGE_CLEARED' })
  }

  #todayLosses() {
    const day = Math.floor(this.now / DAY)
    if (this.#lossesToday.day !== day) {
      this.#lossesToday = { day, campaign: 0, towers: new Set() }
    }
    return this.#lossesToday
  }

  #pushCampaign(): void {
    const cost = this.#cfg['combat.battleCost']
    const today = this.#todayLosses()
    let fought = 0
    while (
      this.stage < LAST_STAGE &&
      today.campaign < this.profile.maxLosses &&
      fought < this.profile.maxBattles &&
      this.energy >= cost
    ) {
      const target = this.stage + 1
      const row = this.attempts.get(target) ?? {
        first: this.now,
        won: null,
        tries: 0,
      }
      this.attempts.set(target, row)
      row.tries += 1
      fought += 1
      this.energy -= cost
      const [c, i] = [chapterOf(target), indexOf(target)]
      const { won, flawless } = this.#fight(
        this.#campaignEnemies(target),
        campaignBoard(c, i),
      )
      if (won) {
        row.won = this.now
        this.#winStage()
        this.#countWin(i === STAGES_PER_CHAPTER, flawless, true)
        if (fought % 5 === 0) {
          this.#strengthen()
        }
      } else {
        this.energy += battleRefund(
          cost,
          false,
          false,
          this.effects.retreatEnergyPct,
        )
        today.campaign += 1
        this.#strengthen()
      }
    }
  }

  #pushTowers(): void {
    const cost = this.#cfg['combat.battleCost']
    const { towers: lost } = this.#todayLosses()
    for (const [t, element] of TOWER_ELEMENTS.entries()) {
      if (lost.has(element)) {
        continue
      }
      for (let n = 0; n < this.profile.maxBattles / 4; n++) {
        const floor = (this.towers[t] ?? 0) + 1
        if (floor > TOWER_FLOOR_COUNT || this.energy < cost) {
          break
        }
        this.energy -= cost
        const { won, flawless } = this.#fight(
          towerEncounter(element, floor),
          towerBoard(element, floor),
        )
        if (!won) {
          lost.add(element)
          break
        }
        this.towers[t] = floor
        const loot = TOWER_LOOT[floor - 1] as (typeof TOWER_LOOT)[number]
        const gains = this.#preview(loot).firstClear
        this.#move('gold', 'premiers passages', gains.gold)
        this.#move('dust', 'premiers passages', gains.dust)
        this.#gainXp(gains.xp)
        const drop = rollTowerFirstClearDrop({
          element,
          firstClear: loot.firstClear,
          prng: Math.random,
        })
        this.#dropPiece(drop.slot, drop.setKey, drop.rarity)
        this.#countWin(false, flawless, false)
      }
    }
  }

  #sweep(): void {
    for (;;) {
      const cost = effectiveSweepCost(
        this.#cfg['combat.sweepCost'],
        this.effects.sweepCostReduction,
      )
      const runs = Math.min(SWEEP_BATCH, Math.floor(this.energy / cost))
      if (runs < 1 || this.stage < 1) {
        return
      }
      this.energy -= runs * cost
      this.sweeps += runs
      const open = TOWER_ELEMENTS.map((element, t) => ({
        element,
        floor: this.towers[t] ?? 0,
      })).filter((t) => t.floor > 0)
      if (open.length > 0 && Math.random() < this.profile.towerShare) {
        const { element, floor } = pick(open)
        this.#sweepRuns(
          TOWER_LOOT[floor - 1] as (typeof TOWER_LOOT)[number],
          runs,
          element,
          false,
        )
      } else {
        this.#sweepRuns(
          STAGE_LOOT[this.stage - 1] as (typeof STAGE_LOOT)[number],
          runs,
          null,
          indexOf(this.stage) === STAGES_PER_CHAPTER,
        )
      }
      this.energy +=
        cost * freeRuns(runs, this.effects.freeBattleChance, Math.random)
    }
  }

  #sweepRuns(
    loot: (typeof STAGE_LOOT)[number],
    runs: number,
    element: string | null,
    boss: boolean,
  ): void {
    const gains = this.#preview(loot).farm
    const xp = Math.round(gains.xp * this.#cfg['xp.sweepMult'])
    const weights = boostRarityWeights(
      loot.farm.equipmentWeights,
      this.effects.dropBonus,
    )
    for (let i = 0; i < runs; i++) {
      const drop = rollVictoryDrop(
        loot.farm.dust,
        this.#cfg,
        Math.random,
        this.effects.farmDustPct,
      )
      this.#move('gold', 'balayages', gains.gold)
      this.#move('dust', 'balayages', drop.dust)
      if (drop.equipment && element) {
        const d = rollTowerDrop({
          element,
          weights: weights as Record<string, number>,
          prng: Math.random,
        })
        this.#dropPiece(d.slot, d.setKey, d.rarity)
      } else if (drop.equipment) {
        const rarity = rollFarmEquipmentDrop(
          { ...loot.farm, equipmentDropChance: 1, equipmentWeights: weights },
          Math.random,
        )
        this.#dropPiece(
          pick(CAMPAIGN_EQUIPMENT_SLOTS),
          pick(SET_KEYS),
          rarity ?? 'COMMON',
        )
      }
      if (rollFarmCardDrop(loot.farm, Math.random)) {
        this.#grant(this.#draw(NORMAL_POOL, false))
      }
      this.#countWin(boss, false, element === null)
      this.#gainXp(xp)
      this.energy += drop.energy
    }
  }

  #huntWanderer(): void {
    if (!this.#unlocked('wanderer') || this.stage < 1) {
      return
    }
    const c = this.#cfg
    const duration =
      c['wanderer.durationMinutes'] + this.effects.wandererDurationBonus
    const spawn = (previousEnd: Date | null) => {
      const at = nextWandererAppearsAt(
        previousEnd,
        new Date(),
        pickSpawnDelayMinutes(
          c['wanderer.minDelayMinutes'],
          c['wanderer.maxDelayMinutes'],
          Math.random,
        ),
        duration,
      ).getTime()
      return { at, until: at + duration * MINUTE }
    }
    this.#wanderer ??= spawn(null)
    if (this.#wanderer.until <= this.now) {
      this.#wanderer = spawn(new Date(this.#wanderer.until))
    }
    if (this.#wanderer.at > this.now) {
      return
    }
    const chapter = chapterOf(this.stage)
    const index = 1 + Math.floor(Math.random() * indexOf(this.stage))
    const loot = STAGE_LOOT[
      (chapter - 1) * STAGES_PER_CHAPTER + index - 1
    ] as (typeof STAGE_LOOT)[number]
    if (
      !this.#fight(wandererEncounter(chapter, index), BOARDS[WANDERER_BOARD_ID])
        .won
    ) {
      return
    }
    this.#track({ kind: 'WANDERER_DEFEATED' })
    const drawn = computeLoot(pickLootKind(Math.random), loot.farm, {
      lootMult: c['wanderer.lootMult'],
      tokens: c['wanderer.tokens'],
    })
    const amount = withPct(drawn.amount, this.effects.wandererLootPct)
    if (drawn.kind === 'CARD') {
      this.#grant(this.#draw(NORMAL_POOL, false))
    } else {
      this.#move(
        drawn.kind.toLowerCase() as Currency,
        'monstre errant',
        drawn.kind === 'GOLD'
          ? Math.round(amount * (1 + this.effects.goldBonus / 100))
          : amount,
      )
    }
    this.#wanderer = spawn(new Date())
  }

  #weeklyChallenge(week: string): void {
    if (this.stage < 1 || this.#weeklyChallengeDone === week) {
      return
    }
    const chapter = chapterOf(this.stage)
    const index = Math.min(indexOf(this.stage), STAGES_PER_CHAPTER - 1)
    const modifiers = weeklyModifiers(week)
    const { won, flawless } = this.#fight(
      applyWeeklyModifiers(
        this.#campaignEnemies((chapter - 1) * STAGES_PER_CHAPTER + index),
        modifiers,
      ),
      campaignBoard(chapter, index),
      weeklyRules(modifiers),
    )
    if (won) {
      this.#weeklyChallengeDone = week
      this.#openCapsules(
        'ASTRAL',
        ASTRAL_POOL,
        this.#cfg['weeklyChallenge.astralCapsules'] +
          (flawless ? this.#cfg['weeklyChallenge.flawlessBonus'] : 0),
      )
    }
  }

  // --- Déroulé -------------------------------------------------------------

  #login(): void {
    const update = calculateStreakUpdate({
      lastLoginAt: this.#streak.last,
      streakDays: this.#streak.days,
      bestStreak: this.#streak.best,
    })
    if (update.shouldSkip) {
      return
    }
    if (this.#streak.last && this.profile.usesFeatures) {
      const chest = computeReturnChest(
        utcDayGap(this.#streak.last, new Date()),
        {
          minDays: this.#cfg['returnBonus.minDays'],
          maxDays: this.#cfg['returnBonus.maxDays'],
          tokensPerDay: this.#cfg['returnBonus.tokensPerDay'],
          energyPerDay: this.#cfg['returnBonus.energyPerDay'],
        },
      )
      this.#move('tokens', 'bon retour', chest?.tokens ?? 0)
      this.energy += chest?.energy ?? 0
    }
    this.#streak = {
      last: new Date(),
      days: update.newStreakDays,
      best: update.newBestStreak,
    }
    this.#move('tokens', 'série de connexion', this.effects.wakeTokens)
    const milestone = STREAK_MILESTONES.find(
      (m) => m.isMilestone && m.day === update.newStreakDays,
    )
    // Un palier de série ne se touche qu'une fois ; les jours ordinaires, si.
    const reward = milestone ?? STREAK_MILESTONES[0]
    const key = `serie:${milestone?.day}`
    if (!reward || (milestone && this.#done.has(key))) {
      return
    }
    this.#done.add(key)
    this.#move('tokens', 'série de connexion', reward.tokens)
    this.#move('dust', 'série de connexion', reward.dust)
    this.#gainXp(reward.xp)
  }

  #startWeek(week: string): void {
    this.#weekKey = week
    this.#weekQuests = weeklyQuestsForUser(WEEKLY_QUESTS, week, (feature) =>
      this.#unlocked(feature),
    ).filter((q) =>
      isQuestEligible(q.criterion.event, (f) => this.#unlocked(f)),
    )
    for (const quest of WEEKLY_QUESTS) {
      this.#done.delete(quest.key)
      this.#questProgress.delete(quest.key)
    }
    const { raid } = this.profile
    if (raid && this.#raidWeek !== '') {
      for (const tier of RAID_TIERS.filter((t) => t.pct <= raid.pct)) {
        const reward = raidTierRewardAtLevel(
          tier,
          raid.level,
          this.#cfg['raid.levelRewardPct'],
        )
        for (const currency of ['tokens', 'gold', 'dust'] as const) {
          this.#move(currency, 'raid', reward[currency])
        }
      }
    }
    this.#raidWeek = week
  }

  #raidAttacks(): void {
    if (this.profile.raid) {
      const n = this.#cfg['raid.attacksPerDay']
      this.#move('gold', 'raid', n * this.#cfg['raid.attackGold'])
      this.#move('dust', 'raid', n * this.#cfg['raid.attackDust'])
    }
  }

  #session(): void {
    this.#settle()
    const week = mondayOfUtcWeek(new Date())
    if (week !== this.#weekKey) {
      this.#startWeek(week)
    }
    this.#login()
    this.#spendTokens()
    this.#strengthen()
    this.#weeklyChallenge(week)
    this.#huntWanderer()
    this.#pushCampaign()
    this.#pushTowers()
    this.#sweep()
    this.#useDuplicates()
    this.#strengthen()
    this.#raiseSuccessor()
    this.#buyTokens()
    this.#spendDust()
    this.#claimAchievements()
    this.#spendTokens()
    this.#useDuplicates()
    this.#settle()
  }

  #playDay(day: number): void {
    for (const hour of this.profile.sessions) {
      this.now = START + day * DAY + (hour * 60 + Math.random() * 60) * MINUTE
      setNow(this.now)
      this.#session()
    }
    this.#raidAttacks()
    if (this.profile.raid && !this.#done.has('equipe')) {
      this.#done.add('equipe')
      this.#track({ kind: 'TEAM_JOINED' })
    }
  }

  play(days: number): this {
    for (let day = 0; day < days; day++) {
      const plays = day === 0 || Math.random() < this.profile.playChance
      if (plays) {
        this.#playDay(day)
      }
      this.#snapshot()
      if ((day + 1) % 30 === 0) {
        this.months.push(JSON.stringify(this.ledger))
      }
    }
    return this
  }

  #snapshot(): void {
    const ownedIn = (cards: readonly CatalogCard[]) =>
      cards.filter((c) => this.cards.has(c.id)).length
    this.days.push({
      stage: this.stage,
      towers: this.towers.reduce((a, b) => a + b, 0),
      level: this.level,
      gold: this.gold,
      dust: this.dust,
      pulls: this.pulls,
      unique: this.cards.size,
      owned: RARITIES.map((r) => ownedIn(NORMAL_POOL.of[r])),
      astral: ownedIn(ASTRAL_POOL.cards),
      teamLevel:
        this.team.reduce((s, o) => s + o.level, 0) /
        Math.max(1, this.team.length),
    })
  }
}
