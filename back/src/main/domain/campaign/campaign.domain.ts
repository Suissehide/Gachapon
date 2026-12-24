import Boom from '@hapi/boom'

import type { Prisma } from '../../../generated/client'
import type { EquipmentSet, EquipmentSlot } from '../../../generated/enums'
import { errorMessage } from '../../infra/i18n/error-messages'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { IocContainer } from '../../types/application/ioc'
import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'
import type { ITeamProgressionDomain } from '../../types/domain/team-progression/team-progression.domain.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { UserRewardRepositoryInterface } from '../../types/infra/orm/repositories/user-reward.repository.interface'
import type { Logger } from '../../types/utils/logger'
import type { CombatStatsBaseline } from '../combat/combat-stats.domain'
import { CAMPAIGN_TEAM_KEY } from '../combat/combat-team-keys'
import {
  boostRarityWeights,
  pickEquipmentForRarity,
  rollFarmCardDrop,
  rollFarmEquipmentDrop,
  rollFirstClearCardRarity,
  rollFirstClearEquipmentRarity,
  rollVictoryDrop,
  type SweepRunLot,
  VICTORY_DROP_CONFIG_KEYS,
  type VictoryDropPreview,
  victoryDropPreview,
  victoryEquipmentPct,
} from '../combat/equipment-drop.domain'
import { battleRefund, freeRuns, withPct } from '../combat/free-battle'
import { BOARDS, type Board } from '../combat/grid/board'
import { seatUnits } from '../combat/grid/formation'
import { gridClearFlags } from '../combat/grid/grid-clear-flags'
import { gridUnitPower } from '../combat/grid/grid-power'
import {
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from '../combat/grid/grid-simulator'
import { buildPlayerGridUnits } from '../combat/grid/player-units'
import { effectiveSweepCost } from '../combat-points/combat-points.tx'
import {
  type BoardTheme,
  type BoardView,
  boardView,
  campaignBoard,
  campaignBoardId,
  campaignTheme,
  WANDERER_BOARD_ID,
} from '../content/monsters/encounter-boards'
import { nameEncounter } from '../content/monsters/encounter-names'
import {
  campaignEncounter,
  encounterCast,
  encounterPower,
  hasCampaignEncounter,
  wandererEncounter,
} from '../content/monsters/encounters'
import { withSpellLines } from '../content/spells/describe-spell'
import { creditTokensInTx } from '../economy/token-credit'
import {
  INITIAL_SUBSTATS_BY_RARITY,
  rollInitialSubstats,
  SUBSTAT_RANGE_CONFIG_KEYS,
  type SubstatRanges,
  substatRangesFromConfig,
} from '../equipment/equipment-progression'
import {
  SET_BONUS_CONFIG_KEYS,
  type SetDefinition,
  type SetKey,
  setBonusesFromConfig,
} from '../equipment/set-bonuses'
import { DRAWABLE_WHERE, NORMAL_POOL_WHERE } from '../gacha/card-pools'
import { pickVariant, pickWeightedRandom } from '../gacha/gacha.domain'
import { raidWeekEndsAt, raidWeekKey } from '../raid/raid-rules'
import {
  milestoneSourceId,
  milestonesCrossed,
  skillPointsGained,
} from '../shared/level-rewards'
import { retryOnSerialization } from '../shared/retry-serialization'
import { levelAfterXpGain } from '../shared/xp'
import { assertFeatureUnlocked } from '../skills/feature-unlocks'
import { CAMPAIGN_EQUIPMENT_SLOTS } from '../tower/tower-slots'
import { resolveEnemyImageUrl } from './enemy-appearance'
import {
  activeWandererQuery,
  computeLoot,
  pickLootKind,
} from './wandering-monster-rules'
import {
  applyWeeklyModifiers,
  isFlawless,
  type WeeklyChallengeModifier,
  weeklyChallengeStage,
  weeklyModifiers,
  weeklyRules,
} from './weekly-challenge-rules'

type Rarity = 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'

const RARITY_ORDER: Rarity[] = [
  'COMMON',
  'UNCOMMON',
  'RARE',
  'EPIC',
  'LEGENDARY',
]

interface FirstClearLoot {
  gold: number
  dust: number
  xp: number
  guaranteedEquipment?: { minRarity: Rarity } | null
  guaranteedCard?: { minRarity: Rarity } | null
}

interface FarmLoot {
  gold: number
  dust: number
  xp: number
  equipmentDropChance: number
  equipmentWeights: Partial<Record<Rarity, number>>
  cardChance: number
}

interface LootTable {
  firstClear: FirstClearLoot
  farm: FarmLoot
}

/**
 * Pièce obtenue en combat. Le même objet sert au combat unique et au balayage :
 * les deux écrans de résultat rendent la même fiche côté front, donc ils ne
 * peuvent pas se contenter de charges utiles différentes.
 */
export interface EquipmentDropPayload {
  userEquipmentId: string
  equipmentId: string
  name: string
  rarity: Rarity
  slot: EquipmentSlot
  setKey: EquipmentSet
  level: number
  bonuses: Record<string, number>
  substats: { key: string; value: number }[]
  baseBoost: number
}

/** Carte obtenue en combat — même remarque que {@link EquipmentDropPayload}. */
export interface CardDropPayload {
  cardId: string
  name: string
  rarity: Rarity
  wasDuplicate: boolean
  imageUrl: string | null
  element: string | null
  setName: string
}

export interface BattleRewards {
  gold: number
  dust: number
  xp: number
  /** User's total XP right before this battle's rewards were applied. */
  xpBefore: number
  /** User's account level right before this battle's rewards were applied. */
  levelBefore: number
  isFirstClear: boolean
  /** Énergie gagnée quand le lot de la victoire est l'énergie, sinon 0. */
  energy: number
  equipmentDrop: EquipmentDropPayload | null
  cardDrop: CardDropPayload | null
}

export interface RewardPreview {
  firstClear: { gold: number; dust: number; xp: number }
  farm: { gold: number; dust: number; xp: number }
  farmEquipmentChance: number
  farmCardChance: number
  guaranteedEquipment: boolean
  guaranteedCard: boolean
}

/**
 * Extracts a display-friendly reward preview from a raw lootTable JSON value.
 * Pure function. The lootTable is a Prisma JsonValue (non-nullable column,
 * always seeded complete) — a top-level guard turns a malformed row into a
 * debuggable error instead of a cryptic property-read crash across getCampaign.
 *
 * The preview goes through `battleLootWithBonuses`, the same function the
 * battle credits with, so the announced gold / XP / drop chance include the
 * skill-tree and team bonuses. `effects` and `teamXpBonusPct` are resolved
 * ONCE by the caller and passed in — never read from a domain here, that
 * would break purity and turn a per-stage `.map()` into one Postgres query
 * per stage.
 */
export function extractRewardPreview(
  lootTable: unknown,
  effects: CombatBonusEffects,
  teamXpBonusPct: number,
): RewardPreview {
  const lt = lootTable as LootTable
  if (!lt?.firstClear || !lt?.farm) {
    throw new Error(
      `Stage has a malformed lootTable: ${JSON.stringify(lootTable)}`,
    )
  }
  const { firstClear: fc, farm } = battleLootWithBonuses(
    lt,
    effects,
    teamXpBonusPct,
  )
  return {
    firstClear: { gold: fc.gold, dust: fc.dust, xp: fc.xp },
    farm: { gold: farm.gold, dust: farm.dust, xp: farm.xp },
    farmEquipmentChance: farm.equipmentDropChance,
    farmCardChance: farm.cardChance,
    guaranteedEquipment: fc.guaranteedEquipment != null,
    guaranteedCard: fc.guaranteedCard != null,
  }
}

export interface CampaignStageView {
  id: string
  chapter: number
  index: number
  label: string
  isBoss: boolean
  status: 'cleared' | 'current' | 'locked'
  recommendedPower: number
  /** Plateau du combat : voir `encounter-boards.ts`. */
  boardId: string
  /** `farmDrop` : le lot unique d'une victoire de farm sur cet étage. */
  rewardPreview: RewardPreview & { farmDrop: VictoryDropPreview }
  enemies: {
    id: string
    imageUrl: string | null
    power: number
    element: string | null
  }[]
}

export interface CampaignView {
  highestChapter: number
  highestIndex: number
  /** `theme` : le décor du chapitre, voir `encounter-boards.ts`. */
  chapters: {
    chapter: number
    theme: BoardTheme
    stages: CampaignStageView[]
  }[]
}

interface EquipmentCatalogEntry {
  id: string
  name: string
  rarity: Rarity
  dropWeight: number
  // Portés jusqu'à la charge utile du drop : l'écran de victoire affiche
  // l'emplacement, le set et la stat principale de la pièce obtenue.
  slot: EquipmentSlot
  setKey: EquipmentSet
  bonuses: Record<string, number>
}

interface CardCatalogEntry {
  id: string
  name: string
  rarity: Rarity
  dropWeight: number
  // Portés jusqu'à la charge utile : l'écran de victoire dessine la carte
  // obtenue, il lui faut son illustration, son élément et son extension.
  imageUrl: string | null
  element: string | null
  setName: string
}

/**
 * Apply skill-tree combat bonuses to a loot entry.
 * Pure function — no side effects.
 *
 * - gold ×(1 + goldBonus/100), rounded
 * - xp  ×(1 + combatXpBonus/100), rounded
 * - equipmentDropChance and cardChance are NOT bonused : `dropBonus` relève
 *   la rareté des pièces (`boostRarityWeights`, appliqué au butin de farm),
 *   pas leur nombre ; et une carte gagnée en combat concurrence directement
 *   le gacha (0,20 % de légendaire au tirage), un nœud d'arbre ne doit pas en
 *   doubler le débit.
 * - dust is intentionally NOT bonused (economy design)
 */
export function applyCombatBonuses(
  loot: {
    gold: number
    xp: number
    equipmentDropChance: number
    cardChance: number
  },
  effects: {
    goldBonus: number
    combatXpBonus: number
    dropBonus: number
    /** `xp.gainMult` (GlobalConfig) : multiplicateur d'XP des combats. */
    combatXpMult?: number
  },
): {
  gold: number
  xp: number
  equipmentDropChance: number
  cardChance: number
} {
  return {
    gold: Math.round(loot.gold * (1 + effects.goldBonus / 100)),
    xp: Math.round(
      loot.xp * (1 + effects.combatXpBonus / 100) * (effects.combatXpMult ?? 1),
    ),
    equipmentDropChance: loot.equipmentDropChance,
    cardChance: loot.cardChance,
  }
}

/**
 * « Déjà-vu » : le bonus de premier passage s'ajoute aux bonus d'or et d'XP.
 * À n'appliquer qu'au butin de PREMIER passage (campagne et tour).
 */
export function withFirstClearBonus<
  T extends {
    goldBonus: number
    combatXpBonus: number
    firstClearBonus?: number
  },
>(effects: T): T {
  const bonus = effects.firstClearBonus ?? 0
  return {
    ...effects,
    goldBonus: effects.goldBonus + bonus,
    combatXpBonus: effects.combatXpBonus + bonus,
  }
}

type SkillEffects = Awaited<
  ReturnType<ISkillTreeRepository['getEffectsForUser']>
>
type CombatBonusEffects = Parameters<typeof applyCombatBonuses>[1] & {
  firstClearBonus?: number
  /** Malus d'or de farm des nœuds à compromis (≤ 0), jamais au premier passage. */
  farmGoldPct?: number
}

interface StagePosition {
  chapter: number
  index: number
}

interface CampaignProgress {
  highestChapter: number
  highestIndex: number
}

interface StageAccess {
  isAlreadyCleared: boolean
  isCurrent: boolean
  isNewChapterFirst: boolean
}

export function isStageCleared(
  stage: StagePosition,
  progress: CampaignProgress,
): boolean {
  return (
    stage.chapter < progress.highestChapter ||
    (stage.chapter === progress.highestChapter &&
      stage.index <= progress.highestIndex)
  )
}

/**
 * Statut d'un étage pour l'écran de campagne. Doit rester cohérent avec le
 * déverrouillage de attackStage : le premier étage du chapitre suivant ne
 * s'ouvre que si le boss du chapitre courant est tombé.
 */
function stageStatus(
  stage: StagePosition,
  progress: CampaignProgress,
  previousChapterCleared: boolean,
): CampaignStageView['status'] {
  if (stage.chapter < progress.highestChapter) {
    return 'cleared'
  }
  if (stage.chapter === progress.highestChapter + 1) {
    return stage.index === 1 && previousChapterCleared ? 'current' : 'locked'
  }
  if (stage.chapter > progress.highestChapter) {
    return 'locked'
  }
  if (stage.index <= progress.highestIndex) {
    return 'cleared'
  }
  return stage.index === progress.highestIndex + 1 ? 'current' : 'locked'
}

/**
 * Butin de farm après bonus skill-tree puis bonus d'équipe `xp`. La poussière
 * n'est pas touchée ici : son % de farm s'applique au lot tiré
 * (`rollVictoryDrop`).
 */
function farmLootWithBonuses(
  rawFarm: FarmLoot,
  effects: CombatBonusEffects,
  teamXpBonusPct: number,
): FarmLoot {
  const bonusedFarm = applyCombatBonuses(
    {
      gold: rawFarm.gold,
      xp: rawFarm.xp,
      equipmentDropChance: rawFarm.equipmentDropChance,
      cardChance: rawFarm.cardChance,
    },
    effects,
  )
  return {
    ...rawFarm,
    ...bonusedFarm,
    gold: withPct(bonusedFarm.gold, effects.farmGoldPct ?? 0),
    equipmentWeights: boostRarityWeights(
      rawFarm.equipmentWeights,
      effects.dropBonus,
    ),
    xp: Math.round(bonusedFarm.xp * (1 + teamXpBonusPct / 100)),
  }
}

/**
 * Butin d'un combat unique : bonus skill-tree sur premier passage et farm
 * (dust exclu par design). Bonus d'équipe `xp` : multiplicatif, APRÈS le bonus
 * skill-tree, et seulement sur l'XP — « en campagne » n'inclut ni l'or ni les
 * chances de drop, contrairement au skill tree.
 */
function battleLootWithBonuses(
  rawLoot: LootTable,
  effects: CombatBonusEffects,
  teamXpBonusPct: number,
): LootTable {
  const teamXpMult = 1 + teamXpBonusPct / 100
  const fc = withFirstClearBonus(effects)
  return {
    firstClear: {
      ...rawLoot.firstClear,
      gold: Math.round(rawLoot.firstClear.gold * (1 + fc.goldBonus / 100)),
      xp: Math.round(
        rawLoot.firstClear.xp *
          (1 + fc.combatXpBonus / 100) *
          (effects.combatXpMult ?? 1) *
          teamXpMult,
      ),
    },
    farm: farmLootWithBonuses(rawLoot.farm, effects, teamXpBonusPct),
  }
}

function raritiesFrom(minRarity: Rarity): Rarity[] {
  return RARITY_ORDER.slice(RARITY_ORDER.indexOf(minRarity))
}

const EQUIPMENT_CATALOG_SELECT = {
  id: true,
  name: true,
  rarity: true,
  dropWeight: true,
  slot: true,
  setKey: true,
  bonuses: true,
} as const

const CARD_CATALOG_SELECT = {
  id: true,
  name: true,
  rarity: true,
  dropWeight: true,
  imageUrl: true,
  element: true,
  set: { select: { name: true } },
} as const

function toEquipmentCatalogEntry(e: {
  id: string
  name: string
  rarity: string
  dropWeight: number
  slot: EquipmentSlot
  setKey: EquipmentSet
  bonuses: unknown
}): EquipmentCatalogEntry {
  return {
    id: e.id,
    name: e.name,
    rarity: e.rarity as Rarity,
    dropWeight: e.dropWeight,
    slot: e.slot,
    setKey: e.setKey,
    bonuses: (e.bonuses ?? {}) as Record<string, number>,
  }
}

function toCardCatalogEntry(c: {
  id: string
  name: string
  rarity: string
  dropWeight: number
  imageUrl: string | null
  element: string | null
  set: { name: string }
}): CardCatalogEntry {
  return {
    id: c.id,
    name: c.name,
    rarity: c.rarity as Rarity,
    dropWeight: c.dropWeight,
    imageUrl: c.imageUrl,
    element: c.element,
    setName: c.set.name,
  }
}

// Clés de config lues avant la transaction pour simuler un combat d'étage.
const STAGE_SIM_CONFIG_KEYS = [
  'combat.baseCritRate',
  'combat.baseCritDmg',
  'combat.baseArmorPen',
  'combat.baseLifesteal',
] as const

const VARIANT_RATE_KEYS = [
  'brilliantRateRare',
  'brilliantRateEpic',
  'brilliantRateLegendary',
  'holoRateRare',
  'holoRateEpic',
  'holoRateLegendary',
] as const

/** Lot du monstre errant tel que rendu au front ; la carte reprend la fiche du combat. */
export type WandererLootView =
  | { kind: 'GOLD' | 'DUST' | 'TOKENS'; amount: number }
  | { kind: 'CARD'; amount: 1; card: CardDropPayload }

/** Le défi de la semaine tel que le joueur le voit avant de le lancer. */
export type WeeklyChallengeView = {
  weekKey: string
  endsAt: string
  stageId: string
  stageLabel: string
  modifiers: WeeklyChallengeModifier[]
  enemies: {
    id: string
    imageUrl: string | null
    power: number
    element: string | null
  }[]
  recommendedPower: number
  boardId: string
  /** Capsules astrales de la première victoire, et le bonus sans perte. */
  reward: { capsules: number; flawlessBonus: number }
  /** La première victoire de la semaine, si elle a eu lieu. */
  cleared: { flawless: boolean; capsules: number } | null
}

export type WeeklyChallengeBattle = {
  won: boolean
  flawless: boolean
  board: BoardView
  durationMs: number
  log: GridLogEntry[]
  teamA: GridUnit[]
  teamB: GridUnit[]
  /** Capsules versées par ce combat : null hors première victoire. */
  reward: { capsules: number } | null
}

/** Un combat prêt à être lancé : le plateau et les deux équipes posées. */
export type BattlePrep = {
  board: BoardView
  teamA: GridUnit[]
  teamB: GridUnit[]
}

type StageBattle = {
  board: Board
  theme: BoardTheme
  teamA: GridUnit[]
  teamB: GridUnit[]
}

const toPrep = ({ board, theme, teamA, teamB }: StageBattle): BattlePrep => {
  const locale = getCurrentLocale() === 'EN' ? 'en' : 'fr'
  return {
    board: boardView(board, theme),
    teamA: withSpellLines(teamA, locale),
    teamB: withSpellLines(teamB, locale),
  }
}

interface StageSimCtx {
  cfg: Record<(typeof STAGE_SIM_CONFIG_KEYS)[number], number>
  setDefs: Record<SetKey, SetDefinition>
}

/**
 * Lot du monstre errant après les nœuds : « Prime » grossit l'or, la poussière
 * et les jetons, puis GOLD_BONUS porte sur l'or (c'est une victoire, comme en
 * campagne et en tour). Une carte reste une carte.
 */
function boostWandererLoot(
  drawn: ReturnType<typeof computeLoot>,
  upgrades: UserUpgradeEffects,
): ReturnType<typeof computeLoot> {
  if (drawn.kind === 'CARD') {
    return drawn
  }
  const amount = withPct(drawn.amount, upgrades.wandererLootPct)
  return {
    ...drawn,
    amount:
      drawn.kind === 'GOLD'
        ? Math.round(amount * (1 + upgrades.goldBonus / 100))
        : amount,
  }
}

export class CampaignDomain {
  readonly #postgresOrm
  readonly #combatPointsTx
  readonly #combatTeamTx
  readonly #configService
  readonly #config
  readonly #achievementsDomain
  readonly #storageClient
  readonly #userRewardRepository: UserRewardRepositoryInterface
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #teamProgressionDomain: ITeamProgressionDomain
  readonly #cardRepository
  readonly #userCardRepository
  readonly #userCapsuleRepository
  readonly #logger: Logger

  constructor({
    postgresOrm,
    combatPointsTx,
    combatTeamTx,
    configService,
    config,
    achievementsDomain,
    storageClient,
    userRewardRepository,
    skillTreeRepository,
    teamProgressionDomain,
    cardRepository,
    userCardRepository,
    userCapsuleRepository,
    logger,
  }: IocContainer) {
    this.#postgresOrm = postgresOrm
    this.#combatPointsTx = combatPointsTx
    this.#combatTeamTx = combatTeamTx
    this.#configService = configService
    this.#config = config
    this.#achievementsDomain = achievementsDomain
    this.#storageClient = storageClient
    this.#userRewardRepository = userRewardRepository
    this.#skillTreeRepository = skillTreeRepository
    this.#teamProgressionDomain = teamProgressionDomain
    this.#cardRepository = cardRepository
    this.#userCardRepository = userCardRepository
    this.#userCapsuleRepository = userCapsuleRepository
    this.#logger = logger
  }

  // Une pièce tirée sans candidat au catalogue : le joueur ne reçoit rien.
  // Le combat continue, mais le trou doit se voir dans les logs.
  /**
   * Effets de l'arbre, plus `xp.gainMult` (GlobalConfig) sous la clé
   * `combatXpMult` que lit `applyCombatBonuses` : aperçus et gains passent
   * par les mêmes effets, l'XP annoncée reste celle créditée.
   */
  async #combatEffects(userId: string) {
    const [effects, c] = await Promise.all([
      this.#skillTreeRepository.getEffectsForUser(userId),
      this.#configService.getMany('xp.gainMult'),
    ])
    return { ...effects, combatXpMult: c['xp.gainMult'] }
  }

  #logMissingEquipment(rarity: string): null {
    this.#logger.error(
      `Campagne : aucune pièce ${rarity} au catalogue d'équipement — vérifier la migration catalogue_equipement`,
    )
    return null
  }

  /**
   * Returns the full campaign with each stage's status for the user.
   */
  async getCampaign(userId: string): Promise<CampaignView> {
    const orm = this.#postgresOrm
    // Résolu UNE fois pour toute la requête — jamais dans le `.map()` de
    // stages ci-dessous, qui tournerait sinon une requête Postgres par
    // stage sur une route qui rend un chapitre entier.
    const [progress, stages, teamEffects, effects, dropCfg] = await Promise.all(
      [
        this.#getOrCreateProgress(userId),
        orm.prisma.campaignStage.findMany({
          orderBy: [{ chapter: 'asc' }, { index: 'asc' }],
        }),
        this.#teamProgressionDomain.effectsForUser(userId),
        this.#combatEffects(userId),
        this.#configService.getMany(...VICTORY_DROP_CONFIG_KEYS),
      ],
    )
    // La chance de pièce en farm est celle du tirage à lot unique, la même
    // pour tous les étages — pas celle du `lootTable`, qui ne pilote plus rien.
    const farmEquipmentChance = victoryEquipmentPct(dropCfg) / 100

    const byChapter = new Map<number, typeof stages>()
    for (const s of stages) {
      // Un niveau hors du contenu du jeu n'a pas d'ennemis : il n'est pas
      // jouable, donc pas montré.
      if (!hasCampaignEncounter(s.chapter, s.index)) {
        continue
      }
      const arr = byChapter.get(s.chapter) ?? []
      arr.push(s)
      byChapter.set(s.chapter, arr)
    }

    // The previous chapter is fully cleared iff highestIndex reached the last
    // stage of that chapter (which is the boss). Used to unlock stage 1 of
    // chapter N+1 — must stay consistent with attackStage.
    const prevChapterStages = byChapter.get(progress.highestChapter) ?? []
    const prevChapterMaxIndex = prevChapterStages.reduce(
      (max, s) => (s.index > max ? s.index : max),
      0,
    )
    const previousChapterCleared =
      prevChapterMaxIndex > 0 && progress.highestIndex >= prevChapterMaxIndex

    const chapters: CampaignView['chapters'] = []
    for (const [chapter, ss] of byChapter) {
      const stageViews = ss.map((s): CampaignStageView => {
        const enemyTeam = campaignEncounter(s.chapter, s.index)
        const preview = extractRewardPreview(
          s.lootTable,
          effects,
          teamEffects.xp,
        )
        return {
          id: s.id,
          chapter: s.chapter,
          index: s.index,
          label: s.label,
          isBoss: s.isBoss,
          status: stageStatus(s, progress, previousChapterCleared),
          recommendedPower: encounterPower(enemyTeam),
          boardId: campaignBoardId(s.chapter, s.index),
          rewardPreview: {
            ...preview,
            farmEquipmentChance,
            farmDrop: victoryDropPreview(
              preview.farm.dust,
              dropCfg,
              effects.farmDustPct,
            ),
          },
          enemies: encounterCast(enemyTeam).map((e) => ({
            id: e.id,
            imageUrl: this.#resolveEnemyImage(e.imageUrl),
            power: gridUnitPower(e),
            element: e.element ?? null,
          })),
        }
      })
      chapters.push({
        chapter,
        theme: campaignTheme(chapter),
        stages: stageViews,
      })
    }
    chapters.sort((a, b) => a.chapter - b.chapter)

    return {
      highestChapter: progress.highestChapter,
      highestIndex: progress.highestIndex,
      chapters,
    }
  }

  /**
   * Attack a stage: validates unlock, runs the simulator, credits gains atomically.
   */
  attackStage(
    userId: string,
    stageId: string,
  ): Promise<{
    won: boolean
    board: BoardView
    durationMs: number
    log: GridLogEntry[]
    rewards: BattleRewards | null
    teamA: GridUnit[]
    teamB: GridUnit[]
  }> {
    return retryOnSerialization(async () => {
      // Lire la config ET les effets AVANT la transaction (évite les I/O async dans un tx Serializable)
      const [battleCfg, effects, substatRanges, teamEffects] =
        await Promise.all([
          this.#configService.getMany(
            'combat.battleCost',
            ...STAGE_SIM_CONFIG_KEYS,
            'xp.base',
            'xp.slope',
            'xp.levelCap',
            'levelup.refillEnergy',
            ...VICTORY_DROP_CONFIG_KEYS,
            ...SET_BONUS_CONFIG_KEYS,
          ),
          this.#combatEffects(userId),
          this.#getSubstatRanges(),
          this.#teamProgressionDomain.effectsForUser(userId),
        ])
      // Bonus de set : une seule reconstruction par combat, jamais par carte.
      const setDefs = setBonusesFromConfig(battleCfg)
      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const stage = await tx.campaignStage.findUnique({
            where: { id: stageId },
          })
          if (!stage) {
            throw Boom.notFound(errorMessage('campaign.stageNotFound'))
          }

          // Debit PC (cost from GlobalConfig, default 5). Vérifie déjà
          // l'existence de l'utilisateur (Boom.notFound sinon) — inutile de
          // le relire ici pour la même garde.
          const battleCost = battleCfg['combat.battleCost']
          await this.#combatPointsTx.debitInTx(tx, userId, battleCost, effects)

          // Ensure progress row exists (avoid race with the read-side check)
          const progress = await tx.userCampaignProgress.upsert({
            where: { userId },
            create: { userId },
            update: {},
          })

          const access = await this.#resolveStageAccess(tx, stage, progress)

          const sim = await this.#simulateStageInTx(tx, userId, stage, {
            cfg: battleCfg,
            setDefs,
          })
          const { won, seed, teamA: teamUnits, teamB: enemyUnits } = sim
          let rewards: BattleRewards | null = null

          if (won) {
            const isFirstClear = !access.isAlreadyCleared
            rewards = await this.#applyRewards(
              tx,
              userId,
              battleLootWithBonuses(
                stage.lootTable as unknown as LootTable,
                effects,
                teamEffects.xp,
              ),
              isFirstClear,
              battleCfg['xp.base'],
              battleCfg['xp.slope'],
              battleCfg['xp.levelCap'],
              substatRanges,
              battleCfg['levelup.refillEnergy'],
              effects,
              battleCfg,
            )

            if (isFirstClear) {
              await this.#advanceProgress(tx, userId, stage, access)
            }

            const { flawless, understaffed } = gridClearFlags(
              sim.log,
              teamUnits.map((u) => u.id),
              stage,
            )
            await this.#achievementsDomain.track(tx, userId, {
              kind: 'STAGE_CLEARED',
              source: 'CAMPAIGN',
              isBoss: stage.isBoss,
              viaSweep: false,
              flawless,
              understaffed,
            })
          }

          // Endurant : un combat de farm (étage déjà franchi) peut être
          // remboursé, quelle que soit l'issue. Sinon Retraite rend une part
          // de l'énergie d'une défaite.
          const refund = battleRefund(
            battleCost,
            won,
            access.isAlreadyCleared &&
              freeRuns(1, effects.freeBattleChance, Math.random) === 1,
            effects.retreatEnergyPct,
          )
          await this.#combatPointsTx.creditInTx(tx, userId, refund, effects)

          await tx.battleResult.create({
            data: {
              userId,
              stageId,
              seed,
              won,
              log: sim.log as unknown as object,
            },
          })

          return {
            won,
            board: sim.board,
            durationMs: sim.durationMs,
            log: sim.log,
            rewards,
            teamA: teamUnits,
            teamB: enemyUnits,
          }
        },
        { isolationLevel: 'Serializable' },
      )
    })
  }

  /**
   * Combat contre le monstre errant actif : gratuit, sans progression ni
   * butin de farm, ni XP, ni événement de succès (seule la victoire alimente les quêtes). Une victoire
   * marque le monstre vaincu et crédite un seul lot tiré au hasard.
   */
  fightWanderer(userId: string): Promise<{
    won: boolean
    board: BoardView
    durationMs: number
    log: GridLogEntry[]
    teamA: GridUnit[]
    teamB: GridUnit[]
    loot: WandererLootView | null
  }> {
    return retryOnSerialization(async () => {
      // Config et effets lus AVANT la transaction, comme attackStage.
      const [c, upgrades, teamEffects] = await Promise.all([
        this.#configService.getMany(
          ...STAGE_SIM_CONFIG_KEYS,
          ...SET_BONUS_CONFIG_KEYS,
          ...VARIANT_RATE_KEYS,
          'wanderer.lootMult',
          'wanderer.tokens',
          'tokenRegenIntervalMinutes',
          'tokenMaxStock',
        ),
        this.#combatEffects(userId),
        this.#teamProgressionDomain.effectsForUser(userId),
      ])
      assertFeatureUnlocked(upgrades, 'wanderer')
      const setDefs = setBonusesFromConfig(c)
      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const now = new Date()
          const monster = await tx.wanderingMonster.findFirst({
            ...activeWandererQuery(userId, now),
            include: { stage: true },
          })
          if (!monster) {
            throw Boom.notFound(errorMessage('campaign.wandererNotFound'))
          }

          // Le monstre combat seul : un monstre offensif de l'étage, en boss.
          const sim = await this.#simulateStageInTx(
            tx,
            userId,
            monster.stage,
            { cfg: c, setDefs },
            () => wandererEncounter(monster.stage.chapter, monster.stage.index),
          )
          const battle = {
            won: sim.won,
            board: sim.board,
            durationMs: sim.durationMs,
            log: sim.log,
            teamA: sim.teamA,
            teamB: sim.teamB,
          }
          if (!sim.won) {
            return { ...battle, loot: null }
          }

          const { count } = await tx.wanderingMonster.updateMany({
            where: { id: monster.id, defeatedAt: null },
            data: { defeatedAt: now },
          })
          if (count === 0) {
            throw Boom.notFound(errorMessage('campaign.wandererNotFound'))
          }

          await this.#achievementsDomain.track(tx, userId, {
            kind: 'WANDERER_DEFEATED',
          })

          const loot = boostWandererLoot(
            computeLoot(
              pickLootKind(Math.random),
              (monster.stage.lootTable as unknown as LootTable).farm,
              {
                lootMult: c['wanderer.lootMult'],
                tokens: c['wanderer.tokens'],
              },
            ),
            upgrades,
          )
          switch (loot.kind) {
            case 'GOLD':
              await tx.user.update({
                where: { id: userId },
                data: { gold: { increment: loot.amount } },
              })
              return { ...battle, loot }
            case 'DUST':
              await tx.user.update({
                where: { id: userId },
                data: {
                  dust: { increment: loot.amount },
                  dustGenerated: { increment: loot.amount },
                },
              })
              return { ...battle, loot }
            case 'TOKENS':
              await creditTokensInTx(tx, userId, loot.amount, {
                upgrades,
                teamLoot: teamEffects.loot,
                cfg: c,
              })
              return { ...battle, loot }
            case 'CARD': {
              // Taux de base du gacha : ni chance, ni boost, ni pitié.
              const pool = await this.#cardRepository.findActiveForPullInTx(
                tx,
                false,
              )
              const card = pickWeightedRandom(pool)
              const variant = pickVariant(card.rarity, c)
              const { wasDuplicate } =
                await this.#userCardRepository.upsertInTx(
                  tx,
                  userId,
                  card.id,
                  variant,
                )
              return {
                ...battle,
                loot: {
                  kind: 'CARD',
                  amount: 1,
                  card: this.#cardDropPayload(
                    toCardCatalogEntry(card),
                    wasDuplicate,
                  ),
                },
              }
            }
          }
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      )
    })
  }

  /**
   * Sweep a stage N times (only on already-cleared stages). Applies farm rewards
   * N times in one TX. Cap N at 10 per request.
   */
  sweepStage(
    userId: string,
    stageId: string,
    runs: number,
  ): Promise<{
    runs: number
    totalGold: number
    totalDust: number
    totalXp: number
    totalEnergy: number
    dustDrops: number[]
    energyDrops: number[]
    // État du joueur AVANT que l'XP du balayage ne soit créditée — de quoi
    // laisser le front détecter la montée de niveau et jouer la célébration,
    // comme `BattleRewards` le permet au combat unique.
    xpBefore: number
    levelBefore: number
    equipmentDrops: EquipmentDropPayload[]
    cardDrops: CardDropPayload[]
    /** Un lot par passage, dans l'ordre. */
    runLots: SweepRunLot[]
    /** Énergie débitée pour l'ensemble du balayage. */
    energySpent: number
    /** Énergie rendue pour les passages non joués (arrêt sur défaites). */
    energyRefunded: number
  }> {
    if (runs < 1 || runs > 10) {
      throw Boom.badRequest(errorMessage('campaign.sweepRunsOutOfRange'))
    }

    return retryOnSerialization(async () => {
      // Lire la config ET les effets AVANT la transaction (évite les I/O async dans un tx Serializable)
      const [sweepCfg, effects, substatRanges, teamEffects] = await Promise.all(
        [
          this.#configService.getMany(
            'combat.sweepCost',
            'xp.sweepMult',
            'xp.base',
            'xp.slope',
            'xp.levelCap',
            'levelup.refillEnergy',
            ...VICTORY_DROP_CONFIG_KEYS,
          ),
          this.#combatEffects(userId),
          this.#getSubstatRanges(),
          this.#teamProgressionDomain.effectsForUser(userId),
        ],
      )
      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const stage = await tx.campaignStage.findUnique({
            where: { id: stageId },
          })
          if (!stage) {
            throw Boom.notFound(errorMessage('campaign.stageNotFound'))
          }

          // Debit PC par run (coût réduit par skill tree, minimum 1, depuis
          // GlobalConfig défaut 5). Passe par effectiveSweepCost, la même
          // fonction que GET /combat/points, pour que le prix affiché et le
          // prix débité ne puissent plus diverger.
          const sweepCostPerRun = effectiveSweepCost(
            sweepCfg['combat.sweepCost'],
            effects.sweepCostReduction,
          )
          await this.#combatPointsTx.debitInTx(
            tx,
            userId,
            sweepCostPerRun * runs,
            effects,
          )

          const progress = await tx.userCampaignProgress.findUnique({
            where: { userId },
          })
          if (!progress || !isStageCleared(stage, progress)) {
            throw Boom.forbidden(errorMessage('campaign.stageNotClearedYet'))
          }

          // Même bonus d'équipe `xp`, appliqué après le bonus skill-tree,
          // que le chemin combat unique (`attackStage`). Le % de poussière de farm
          // s'applique au lot tiré (`rollDrop`).
          const combatLoot = farmLootWithBonuses(
            (stage.lootTable as unknown as LootTable).farm,
            effects,
            teamEffects.xp,
          )
          // Un balayage rapporte moins d'XP qu'un combat joué (`xp.sweepMult`).
          const loot = {
            ...combatLoot,
            xp: Math.round(combatLoot.xp * sweepCfg['xp.sweepMult']),
          }
          const {
            totalGold,
            totalDust,
            totalXp,
            totalEnergy,
            dustDrops,
            energyDrops,
            equipmentDrops,
            cardDrops,
            runLots,
          } = await this.#runSweeps(
            tx,
            userId,
            stage.isBoss,
            loot,
            runs,
            substatRanges,
            (dust) =>
              rollVictoryDrop(dust, sweepCfg, Math.random, effects.farmDustPct),
          )

          // Bump XP and recompute level (parity with applyRewards / gacha).
          const { xpBefore, levelBefore } = await this.#creditGainsAndLevel(
            tx,
            userId,
            { gold: totalGold, dust: totalDust, xp: totalXp },
            {
              base: sweepCfg['xp.base'],
              slope: sweepCfg['xp.slope'],
              levelCap: sweepCfg['xp.levelCap'],
            },
            sweepCfg['levelup.refillEnergy'],
            effects,
          )
          // Endurant : chaque passage peut être remboursé.
          const energyRefunded =
            sweepCostPerRun *
            freeRuns(runs, effects.freeBattleChance, Math.random)
          await this.#combatPointsTx.creditInTx(
            tx,
            userId,
            totalEnergy + energyRefunded,
            effects,
          )

          return {
            runs,
            totalGold,
            totalDust,
            totalXp,
            totalEnergy,
            dustDrops,
            energyDrops,
            xpBefore,
            levelBefore,
            equipmentDrops,
            cardDrops,
            runLots,
            energySpent: sweepCostPerRun * runs,
            energyRefunded,
          }
        },
        { isolationLevel: 'Serializable' },
      )
    })
  }

  async #getSubstatRanges(): Promise<SubstatRanges> {
    const c = await this.#configService.getMany(...SUBSTAT_RANGE_CONFIG_KEYS)
    return substatRangesFromConfig(c)
  }

  /** Rejoue `runs` fois le butin de farm d'un étage déjà franchi. */
  async #runSweeps(
    tx: PrimaTransactionClient,
    userId: string,
    isBoss: boolean,
    loot: FarmLoot,
    runs: number,
    substatRanges: SubstatRanges,
    rollDrop: (baseDust: number) => ReturnType<typeof rollVictoryDrop>,
  ): Promise<{
    totalGold: number
    totalDust: number
    totalXp: number
    totalEnergy: number
    dustDrops: number[]
    energyDrops: number[]
    equipmentDrops: EquipmentDropPayload[]
    cardDrops: CardDropPayload[]
    runLots: SweepRunLot[]
  }> {
    let totalGold = 0
    let totalDust = 0
    let totalXp = 0
    let totalEnergy = 0
    const dustDrops: number[] = []
    const energyDrops: number[] = []
    const equipmentDrops: EquipmentDropPayload[] = []
    const cardDrops: CardDropPayload[] = []
    const runLots: SweepRunLot[] = []

    const { equipmentCatalog, activeCards } = await this.#loadSweepCatalogs(tx)

    for (let i = 0; i < runs; i++) {
      const drop = rollDrop(loot.dust)
      totalGold += loot.gold
      totalDust += drop.dust
      totalXp += loot.xp
      totalEnergy += drop.energy
      if (drop.dust > 0) {
        dustDrops.push(drop.dust)
      }
      if (drop.energy > 0) {
        energyDrops.push(drop.energy)
      }

      const equipmentDrop = await this.#rollSweepEquipmentDrop(
        tx,
        userId,
        { ...loot, equipmentDropChance: drop.equipment ? 1 : 0 },
        equipmentCatalog,
        substatRanges,
      )
      const equipmentIndex = equipmentDrop ? equipmentDrops.length : null
      if (equipmentDrop) {
        equipmentDrops.push(equipmentDrop)
      }

      const cardDrop = await this.#rollSweepCardDrop(
        tx,
        userId,
        loot,
        activeCards,
      )
      const cardIndex = cardDrop ? cardDrops.length : null
      if (cardDrop) {
        cardDrops.push(cardDrop)
      }
      runLots.push({
        outcome: 'WIN',
        dust: drop.dust,
        energy: drop.energy,
        equipmentIndex,
        cardIndex,
      })

      await this.#achievementsDomain.track(tx, userId, {
        kind: 'STAGE_CLEARED',
        source: 'CAMPAIGN',
        isBoss,
        viaSweep: true,
        flawless: false,
        understaffed: false,
      })
    }
    return {
      totalGold,
      totalDust,
      totalXp,
      totalEnergy,
      dustDrops,
      energyDrops,
      equipmentDrops,
      cardDrops,
      runLots,
    }
  }

  async #applyRewards(
    tx: PrimaTransactionClient,
    userId: string,
    loot: LootTable,
    isFirstClear: boolean,
    xpBase: number,
    xpSlope: number,
    xpLevelCap: number,
    substatRanges: SubstatRanges,
    refillEnergy: number,
    effects: SkillEffects,
    dropCfg: Parameters<typeof rollVictoryDrop>[1],
  ): Promise<BattleRewards> {
    // Le premier passage garde son butin fixe ; le farm tire UN lot.
    const drop = isFirstClear
      ? null
      : rollVictoryDrop(
          loot.farm.dust,
          dropCfg,
          Math.random,
          effects.farmDustPct,
        )
    const { gold, xp } = isFirstClear ? loot.firstClear : loot.farm
    const dust = drop ? drop.dust : loot.firstClear.dust
    const { equipmentDrop, cardDrop } = drop
      ? await this.#grantFarmDrops(
          tx,
          userId,
          { ...loot.farm, equipmentDropChance: drop.equipment ? 1 : 0 },
          substatRanges,
        )
      : await this.#grantFirstClearDrops(
          tx,
          userId,
          loot.firstClear,
          substatRanges,
        )

    // Increment XP, then recompute User.level so threshold crossings actually
    // bump the level (parity with gacha.domain). Without this, campaign XP
    // would never trigger level-ups or LEVEL_UP achievements.
    const { xpBefore, levelBefore } = await this.#creditGainsAndLevel(
      tx,
      userId,
      { gold, dust, xp },
      { base: xpBase, slope: xpSlope, levelCap: xpLevelCap },
      refillEnergy,
      effects,
    )
    // Après le plein éventuel de la montée de niveau : l'énergie gagnée
    // s'ajoute par-dessus le plafond au lieu d'être absorbée par lui.
    const energy = drop?.energy ?? 0
    await this.#combatPointsTx.creditInTx(tx, userId, energy, effects)

    return {
      gold,
      dust,
      xp,
      xpBefore,
      levelBefore,
      isFirstClear,
      energy,
      equipmentDrop,
      cardDrop,
    }
  }

  async #grantFirstClearDrops(
    tx: PrimaTransactionClient,
    userId: string,
    fc: FirstClearLoot,
    substatRanges: SubstatRanges,
  ): Promise<Pick<BattleRewards, 'equipmentDrop' | 'cardDrop'>> {
    const equipmentDrop = fc.guaranteedEquipment
      ? await this.#grantGuaranteedEquipment(
          tx,
          userId,
          fc,
          fc.guaranteedEquipment.minRarity,
          substatRanges,
        )
      : null
    const cardDrop = fc.guaranteedCard
      ? await this.#grantGuaranteedCard(
          tx,
          userId,
          fc,
          fc.guaranteedCard.minRarity,
        )
      : null
    return { equipmentDrop, cardDrop }
  }

  // Guaranteed equipment — broaden to any rarity >= minRarity if the
  // rolled rarity has no candidates, so a partial catalog never silently
  // drops the promised drop.
  async #grantGuaranteedEquipment(
    tx: PrimaTransactionClient,
    userId: string,
    fc: FirstClearLoot,
    guaranteedMinRarity: Rarity | undefined,
    substatRanges: SubstatRanges,
  ): Promise<EquipmentDropPayload | null> {
    const fcEquipRarity = rollFirstClearEquipmentRarity(fc, Math.random)
    const allowedRarities = raritiesFrom(
      guaranteedMinRarity ?? fcEquipRarity ?? 'COMMON',
    )
    const catalogRaw = await tx.equipment.findMany({
      where: {
        rarity: { in: allowedRarities },
        slot: { in: [...CAMPAIGN_EQUIPMENT_SLOTS] },
      },
      select: EQUIPMENT_CATALOG_SELECT,
    })
    const catalog = catalogRaw.map(toEquipmentCatalogEntry)
    // Prefer the rolled rarity; fall back to any allowed rarity if empty.
    let picked = fcEquipRarity
      ? pickEquipmentForRarity(catalog, fcEquipRarity, Math.random)
      : null
    if (!picked && catalog.length > 0) {
      picked = this.#pickWeighted(catalog, Math.random)
    }
    if (!picked) {
      return this.#logMissingEquipment(allowedRarities.join('/'))
    }
    return this.#createEquipmentDrop(
      tx,
      userId,
      picked,
      picked.rarity,
      substatRanges,
    )
  }

  // Guaranteed card — same fallback.
  async #grantGuaranteedCard(
    tx: PrimaTransactionClient,
    userId: string,
    fc: FirstClearLoot,
    guaranteedMinRarity: Rarity | undefined,
  ): Promise<CardDropPayload | null> {
    const fcCardRarity = rollFirstClearCardRarity(fc, Math.random)
    const allowedRarities = raritiesFrom(
      guaranteedMinRarity ?? fcCardRarity ?? 'COMMON',
    )
    // Prefer the rolled rarity; fall back to any allowed.
    let cardsRaw = fcCardRarity
      ? await tx.card.findMany({
          where: { ...DRAWABLE_WHERE, rarity: fcCardRarity },
          select: CARD_CATALOG_SELECT,
        })
      : []
    if (cardsRaw.length === 0) {
      cardsRaw = await tx.card.findMany({
        where: { ...DRAWABLE_WHERE, rarity: { in: allowedRarities } },
        select: CARD_CATALOG_SELECT,
      })
    }
    const cards = cardsRaw.map(toCardCatalogEntry)
    // Repli sur la dernière carte si le tirage pondéré ne rend rien.
    // `picked` est undefined quand cards est vide : rien à octroyer.
    const picked =
      this.#pickWeighted(cards, Math.random) ?? cards[cards.length - 1]
    return picked ? this.#createCardDrop(tx, userId, picked) : null
  }

  async #grantFarmDrops(
    tx: PrimaTransactionClient,
    userId: string,
    farm: FarmLoot,
    substatRanges: SubstatRanges,
  ): Promise<Pick<BattleRewards, 'equipmentDrop' | 'cardDrop'>> {
    let equipmentDrop: BattleRewards['equipmentDrop'] = null
    const droppedRarity = rollFarmEquipmentDrop(farm, Math.random)
    if (droppedRarity) {
      const catalogRaw = await tx.equipment.findMany({
        where: {
          rarity: droppedRarity,
          slot: { in: [...CAMPAIGN_EQUIPMENT_SLOTS] },
        },
        select: EQUIPMENT_CATALOG_SELECT,
      })
      const picked = pickEquipmentForRarity(
        catalogRaw.map(toEquipmentCatalogEntry),
        droppedRarity,
        Math.random,
      )
      if (picked) {
        equipmentDrop = await this.#createEquipmentDrop(
          tx,
          userId,
          picked,
          droppedRarity,
          substatRanges,
        )
      } else {
        this.#logMissingEquipment(droppedRarity)
      }
    }

    let cardDrop: BattleRewards['cardDrop'] = null
    if (rollFarmCardDrop(farm, Math.random)) {
      const cardsRaw = await tx.card.findMany({
        where: NORMAL_POOL_WHERE,
        select: CARD_CATALOG_SELECT,
      })
      const picked = this.#pickWeighted(
        cardsRaw.map(toCardCatalogEntry),
        Math.random,
      )
      if (picked) {
        cardDrop = await this.#createCardDrop(tx, userId, picked)
      }
    }
    return { equipmentDrop, cardDrop }
  }

  async #createEquipmentDrop(
    tx: PrimaTransactionClient,
    userId: string,
    picked: EquipmentCatalogEntry,
    rarity: Rarity,
    substatRanges: SubstatRanges,
  ): Promise<EquipmentDropPayload> {
    const ue = await tx.userEquipment.create({
      data: {
        userId,
        equipmentId: picked.id,
        substats: rollInitialSubstats(
          INITIAL_SUBSTATS_BY_RARITY[rarity],
          substatRanges,
          Math.random,
        ) as unknown as Prisma.InputJsonValue,
      },
    })
    const drop: EquipmentDropPayload = {
      userEquipmentId: ue.id,
      equipmentId: picked.id,
      name: picked.name,
      rarity,
      slot: picked.slot,
      setKey: picked.setKey,
      level: ue.level,
      bonuses: picked.bonuses,
      substats: (ue.substats ?? []) as { key: string; value: number }[],
      baseBoost: ue.baseBoost,
    }
    await this.#achievementsDomain.track(tx, userId, {
      kind: 'EQUIPMENT_OBTAINED',
      equipmentId: picked.id,
      rarity,
    })
    return drop
  }

  async #createCardDrop(
    tx: PrimaTransactionClient,
    userId: string,
    picked: CardCatalogEntry,
  ): Promise<CardDropPayload> {
    const { wasDuplicate } = await this.#grantCard(tx, userId, picked.id)
    return this.#cardDropPayload(picked, wasDuplicate)
  }

  #cardDropPayload(
    picked: CardCatalogEntry,
    wasDuplicate: boolean,
  ): CardDropPayload {
    return {
      cardId: picked.id,
      name: picked.name,
      rarity: picked.rarity,
      wasDuplicate,
      imageUrl: picked.imageUrl
        ? this.#storageClient.publicUrl(picked.imageUrl)
        : null,
      element: picked.element,
      setName: picked.setName,
    }
  }

  /**
   * Crédite or/poussière/XP, recalcule le niveau et déclenche les effets de
   * montée de niveau (succès, paliers, recharge d'énergie). Partagé par le
   * combat unique et le balayage. Rend l'état AVANT le crédit.
   */
  async #creditGainsAndLevel(
    tx: PrimaTransactionClient,
    userId: string,
    gains: { gold: number; dust: number; xp: number },
    xpCurve: { base: number; slope: number; levelCap: number },
    refillEnergy: number,
    effects: SkillEffects,
  ): Promise<{ xpBefore: number; levelBefore: number }> {
    const userBefore = await tx.user.findUnique({
      where: { id: userId },
      select: { xp: true, level: true, prestigeRank: true },
    })
    const oldLevel = userBefore?.level ?? 1
    const newXp = (userBefore?.xp ?? 0) + gains.xp
    const newLevel = levelAfterXpGain(
      oldLevel,
      newXp,
      xpCurve.base,
      xpCurve.slope,
      xpCurve.levelCap,
    )
    const gained = skillPointsGained(oldLevel, newLevel)
    await tx.user.update({
      where: { id: userId },
      data: {
        gold: { increment: gains.gold },
        dust: { increment: gains.dust },
        dustGenerated: { increment: gains.dust },
        xp: newXp,
        level: newLevel,
        ...(gained > 0 ? { skillPoints: { increment: gained } } : {}),
      },
    })
    if (newLevel > oldLevel) {
      await this.#achievementsDomain.track(tx, userId, {
        kind: 'LEVEL_UP',
        newLevel,
      })
      for (const pack of milestonesCrossed(
        oldLevel,
        newLevel,
        effects.milestoneBonus,
      )) {
        const milestoneReward = await tx.reward.create({
          data: { tokens: pack.tokens, dust: pack.dust, xp: 0 },
        })
        await this.#userRewardRepository.upsertInTx(tx, {
          userId,
          rewardId: milestoneReward.id,
          source: 'LEVEL_UP',
          sourceId: milestoneSourceId(
            pack.level,
            userBefore?.prestigeRank ?? 0,
          ),
        })
      }
      if (refillEnergy === 1) {
        await this.#combatPointsTx.refillToMaxInTx(tx, userId, effects)
      }
    }
    return { xpBefore: userBefore?.xp ?? 0, levelBefore: oldLevel }
  }

  async #resolveStageAccess(
    tx: PrimaTransactionClient,
    stage: StagePosition,
    progress: CampaignProgress,
  ): Promise<StageAccess> {
    const isAlreadyCleared = isStageCleared(stage, progress)
    const isCurrent =
      stage.chapter === progress.highestChapter &&
      stage.index === progress.highestIndex + 1
    // Cross-chapter unlock requires the previous chapter to be fully
    // cleared (i.e. highestIndex reached the last stage of that chapter,
    // which is the boss). Otherwise a player could clear stage 1-1 then
    // jump straight to 2-1, bypassing the boss gate.
    const isNewChapterFirst =
      stage.chapter === progress.highestChapter + 1 &&
      stage.index === 1 &&
      (await this.#isActiveChapterFullyCleared(tx, progress))
    if (!isAlreadyCleared && !isCurrent && !isNewChapterFirst) {
      throw Boom.forbidden(errorMessage('campaign.stageLocked'))
    }
    return { isAlreadyCleared, isCurrent, isNewChapterFirst }
  }

  async #isActiveChapterFullyCleared(
    tx: PrimaTransactionClient,
    progress: CampaignProgress,
  ): Promise<boolean> {
    const prevChapterMax = await tx.campaignStage.aggregate({
      where: { chapter: progress.highestChapter },
      _max: { index: true },
    })
    const prevMaxIndex = prevChapterMax._max.index ?? 0
    return prevMaxIndex > 0 && progress.highestIndex >= prevMaxIndex
  }

  async #advanceProgress(
    tx: PrimaTransactionClient,
    userId: string,
    stage: StagePosition,
    access: StageAccess,
  ): Promise<void> {
    if (access.isNewChapterFirst) {
      await tx.userCampaignProgress.update({
        where: { userId },
        data: { highestChapter: stage.chapter, highestIndex: stage.index },
      })
    } else if (access.isCurrent) {
      await tx.userCampaignProgress.update({
        where: { userId },
        data: { highestIndex: stage.index },
      })
    }
  }

  // Catalog snapshots used to pick drops. La campagne ne droppe que les slots
  // classiques : les slots de tour (AMULET/GLOVES/BOOTS/BELT) sont
  // l'exclusivité des tours (§5/§6 design spec).
  async #loadSweepCatalogs(tx: PrimaTransactionClient): Promise<{
    equipmentCatalog: EquipmentCatalogEntry[]
    activeCards: CardCatalogEntry[]
  }> {
    const equipmentCatalogRaw = await tx.equipment.findMany({
      where: { slot: { in: [...CAMPAIGN_EQUIPMENT_SLOTS] } },
      select: EQUIPMENT_CATALOG_SELECT,
    })
    const activeCardsRaw = await tx.card.findMany({
      where: NORMAL_POOL_WHERE,
      select: CARD_CATALOG_SELECT,
    })
    return {
      equipmentCatalog: equipmentCatalogRaw.map(toEquipmentCatalogEntry),
      activeCards: activeCardsRaw.map(toCardCatalogEntry),
    }
  }

  async #rollSweepEquipmentDrop(
    tx: PrimaTransactionClient,
    userId: string,
    loot: FarmLoot,
    catalog: EquipmentCatalogEntry[],
    substatRanges: SubstatRanges,
  ): Promise<EquipmentDropPayload | null> {
    const droppedRarity = rollFarmEquipmentDrop(loot, Math.random)
    if (!droppedRarity) {
      return null
    }
    const candidate = pickEquipmentForRarity(
      catalog,
      droppedRarity,
      Math.random,
    )
    if (!candidate) {
      return this.#logMissingEquipment(droppedRarity)
    }
    return await this.#createEquipmentDrop(
      tx,
      userId,
      candidate,
      droppedRarity,
      substatRanges,
    )
  }

  async #rollSweepCardDrop(
    tx: PrimaTransactionClient,
    userId: string,
    loot: FarmLoot,
    activeCards: CardCatalogEntry[],
  ): Promise<CardDropPayload | null> {
    if (!rollFarmCardDrop(loot, Math.random) || activeCards.length === 0) {
      return null
    }
    const picked = this.#pickWeighted(activeCards, Math.random)
    return picked ? await this.#createCardDrop(tx, userId, picked) : null
  }

  #pickWeighted<T extends { dropWeight: number }>(
    items: T[],
    prng: () => number,
  ): T | null {
    if (items.length === 0) {
      return null
    }
    const totalWeight = items.reduce((acc, c) => acc + c.dropWeight, 0)
    if (totalWeight <= 0) {
      return items[items.length - 1] ?? null
    }
    let r = prng() * totalWeight
    for (const c of items) {
      r -= c.dropWeight
      if (r <= 0) {
        return c
      }
    }
    return items[items.length - 1] ?? null
  }

  async #grantCard(
    tx: PrimaTransactionClient,
    userId: string,
    cardId: string,
  ): Promise<{ wasDuplicate: boolean }> {
    return await this.#userCardRepository.upsertInTx(
      tx,
      userId,
      cardId,
      'NORMAL',
    )
  }

  /**
   * Bâtit les deux équipes d'un niveau et les assoit sur son plateau. Les
   * ennemis sont ceux du niveau, sauf si l'appelant en impose (monstre
   * errant). Partagé par la préparation et le combat.
   */
  async #stageBattleInTx(
    tx: PrimaTransactionClient,
    userId: string,
    stage: { chapter: number; index: number },
    ctx: StageSimCtx,
    imposed?: () => GridUnit[],
  ): Promise<StageBattle> {
    const { cfg, setDefs } = ctx
    // Une ligne de niveau que le contenu du jeu ne décrit pas n'a pas
    // d'ennemis : elle n'est pas jouable.
    if (!hasCampaignEncounter(stage.chapter, stage.index)) {
      throw Boom.notFound(errorMessage('campaign.stageNotFound'))
    }
    const enemies = nameEncounter(
      imposed ? imposed() : campaignEncounter(stage.chapter, stage.index),
      getCurrentLocale(),
    )
    const { userCardIds, cells } = await this.#combatTeamTx.resolveIdsInTx(
      tx,
      userId,
      CAMPAIGN_TEAM_KEY,
    )
    if (userCardIds.length === 0) {
      throw Boom.badRequest(errorMessage('combat.noTeamComposed'))
    }

    const baseStats: CombatStatsBaseline = {
      critRate: cfg['combat.baseCritRate'],
      critDmg: cfg['combat.baseCritDmg'],
      armorPen: cfg['combat.baseArmorPen'],
      lifesteal: cfg['combat.baseLifesteal'],
    }
    const teamUnits = await buildPlayerGridUnits(tx, {
      userId,
      userCardIds,
      cells,
      baseStats,
      setDefs,
      publicUrl: (key) => this.#storageClient.publicUrl(key),
    })
    if (teamUnits.length === 0) {
      throw Boom.badRequest(errorMessage('combat.cardsNotOwnedByPlayer'))
    }
    const enemyUnits = enemies.map((unit) => ({
      ...unit,
      imageUrl: this.#resolveEnemyImage(unit.imageUrl),
    }))
    // Le monstre errant a son arène ; le niveau et son boss, leur plateau.
    const board = imposed
      ? BOARDS[WANDERER_BOARD_ID]
      : campaignBoard(stage.chapter, stage.index)
    return {
      board,
      theme: campaignTheme(stage.chapter),
      teamA: seatUnits(teamUnits, board.deployA),
      teamB: seatUnits(enemyUnits, board.deployB),
    }
  }

  /** Joue le combat d'un niveau sur la grille. */
  async #simulateStageInTx(
    tx: PrimaTransactionClient,
    userId: string,
    stage: { id: string; chapter: number; index: number },
    ctx: StageSimCtx,
    imposed?: () => GridUnit[],
  ): Promise<{
    won: boolean
    seed: string
    board: BoardView
    durationMs: number
    log: GridLogEntry[]
    teamA: GridUnit[]
    teamB: GridUnit[]
  }> {
    const { board, theme, teamA, teamB } = await this.#stageBattleInTx(
      tx,
      userId,
      stage,
      ctx,
      imposed,
    )
    const seed = `${userId}:${stage.id}:${Date.now()}`
    // Règles par défaut du moteur : celles sur lesquelles le contenu est réglé.
    const sim = simulateGridBattle({ board, teamA, teamB, seed })
    return {
      // Un combat fini au temps n'est pas une victoire.
      won: sim.won === 'A',
      seed,
      board: boardView(board, theme),
      durationMs: sim.durationMs,
      log: sim.log,
      teamA,
      teamB,
    }
  }

  async #stageSimCtx(): Promise<StageSimCtx> {
    const cfg = await this.#configService.getMany(
      ...STAGE_SIM_CONFIG_KEYS,
      ...SET_BONUS_CONFIG_KEYS,
    )
    return { cfg, setDefs: setBonusesFromConfig(cfg) }
  }

  /**
   * Ce que le joueur voit avant de lancer un niveau : le plateau et les deux
   * équipes posées. Ne débite rien et ne joue rien.
   */
  async prepareStage(userId: string, stageId: string): Promise<BattlePrep> {
    const ctx = await this.#stageSimCtx()
    return this.#postgresOrm.executeWithTransactionClient(async (tx) => {
      const stage = await tx.campaignStage.findUnique({
        where: { id: stageId },
      })
      if (!stage) {
        throw Boom.notFound(errorMessage('campaign.stageNotFound'))
      }
      return toPrep(await this.#stageBattleInTx(tx, userId, stage, ctx))
    })
  }

  /** La même vue pour le monstre errant en cours. */
  async prepareWanderer(userId: string): Promise<BattlePrep> {
    const ctx = await this.#stageSimCtx()
    return this.#postgresOrm.executeWithTransactionClient(async (tx) => {
      const monster = await tx.wanderingMonster.findFirst({
        ...activeWandererQuery(userId, new Date()),
        include: { stage: true },
      })
      if (!monster) {
        throw Boom.notFound(errorMessage('campaign.wandererNotFound'))
      }
      const { stage } = monster
      return toPrep(
        await this.#stageBattleInTx(tx, userId, stage, ctx, () =>
          wandererEncounter(stage.chapter, stage.index),
        ),
      )
    })
  }

  /**
   * Le défi de la semaine du joueur : le niveau le plus avancé qu'il a battu,
   * avec les modificateurs de la semaine. null tant qu'aucun niveau n'est
   * battu.
   */
  async getWeeklyChallenge(
    userId: string,
  ): Promise<WeeklyChallengeView | null> {
    const now = new Date()
    const weekKey = raidWeekKey(now)
    const [cfg, progress, cleared] = await Promise.all([
      this.#configService.getMany(
        'weeklyChallenge.astralCapsules',
        'weeklyChallenge.flawlessBonus',
      ),
      this.#getOrCreateProgress(userId),
      this.#postgresOrm.prisma.weeklyChallengeClear.findUnique({
        where: { userId_weekKey: { userId, weekKey } },
      }),
    ])
    const position = weeklyChallengeStage(progress)
    if (!position || !hasCampaignEncounter(position.chapter, position.index)) {
      return null
    }
    const stage = await this.#postgresOrm.prisma.campaignStage.findFirst({
      where: position,
    })
    if (!stage) {
      return null
    }
    const modifiers = weeklyModifiers(weekKey)
    const enemies = applyWeeklyModifiers(
      campaignEncounter(stage.chapter, stage.index),
      modifiers,
    )
    return {
      weekKey,
      endsAt: raidWeekEndsAt(weekKey).toISOString(),
      stageId: stage.id,
      stageLabel: stage.label,
      modifiers,
      enemies: encounterCast(enemies).map((e) => ({
        id: e.id,
        imageUrl: this.#resolveEnemyImage(e.imageUrl),
        power: gridUnitPower(e),
        element: e.element ?? null,
      })),
      recommendedPower: encounterPower(enemies),
      boardId: campaignBoardId(stage.chapter, stage.index),
      reward: {
        capsules: cfg['weeklyChallenge.astralCapsules'],
        flawlessBonus: cfg['weeklyChallenge.flawlessBonus'],
      },
      cleared: cleared
        ? { flawless: cleared.flawless, capsules: cleared.capsules }
        : null,
    }
  }

  /** Plateau et équipes du défi de la semaine, modificateurs appliqués. */
  async #weeklyBattleInTx(
    tx: PrimaTransactionClient,
    userId: string,
    weekKey: string,
    ctx: StageSimCtx,
  ): Promise<StageBattle & { modifiers: WeeklyChallengeModifier[] }> {
    const progress = await tx.userCampaignProgress.findUnique({
      where: { userId },
    })
    const position = progress ? weeklyChallengeStage(progress) : null
    if (!position) {
      throw Boom.forbidden(errorMessage('campaign.weeklyChallengeLocked'))
    }
    const modifiers = weeklyModifiers(weekKey)
    const battle = await this.#stageBattleInTx(tx, userId, position, ctx)
    return {
      ...battle,
      teamB: applyWeeklyModifiers(battle.teamB, modifiers),
      modifiers,
    }
  }

  async prepareWeeklyChallenge(userId: string): Promise<BattlePrep> {
    const ctx = await this.#stageSimCtx()
    const weekKey = raidWeekKey(new Date())
    return this.#postgresOrm.executeWithTransactionClient(async (tx) =>
      toPrep(await this.#weeklyBattleInTx(tx, userId, weekKey, ctx)),
    )
  }

  /**
   * Combat du défi de la semaine : gratuit, tentatives illimitées. La
   * première victoire de la semaine verse les capsules astrales, plus le
   * bonus si aucune carte n'est tombée ; la clé primaire
   * (userId, weekKey) empêche de les toucher deux fois.
   */
  fightWeeklyChallenge(userId: string): Promise<WeeklyChallengeBattle> {
    return retryOnSerialization(async () => {
      const [ctx, cfg] = await Promise.all([
        this.#stageSimCtx(),
        this.#configService.getMany(
          'weeklyChallenge.astralCapsules',
          'weeklyChallenge.flawlessBonus',
        ),
      ])
      return this.#postgresOrm.executeWithTransactionClient(
        async (tx) => {
          const weekKey = raidWeekKey(new Date())
          const { board, theme, teamA, teamB, modifiers } =
            await this.#weeklyBattleInTx(tx, userId, weekKey, ctx)
          const sim = simulateGridBattle({
            board,
            teamA,
            teamB,
            seed: `${userId}:weekly:${weekKey}:${Date.now()}`,
            rules: weeklyRules(modifiers),
          })
          const won = sim.won === 'A'
          const flawless = won && isFlawless(teamA, sim.log)
          const battle = {
            won,
            flawless,
            board: boardView(board, theme),
            durationMs: sim.durationMs,
            log: sim.log,
            teamA,
            teamB,
          }
          if (!won) {
            return { ...battle, reward: null }
          }
          const already = await tx.weeklyChallengeClear.findUnique({
            where: { userId_weekKey: { userId, weekKey } },
          })
          if (already) {
            return { ...battle, reward: null }
          }
          const capsules =
            cfg['weeklyChallenge.astralCapsules'] +
            (flawless ? cfg['weeklyChallenge.flawlessBonus'] : 0)
          await tx.weeklyChallengeClear.create({
            data: { userId, weekKey, flawless, capsules },
          })
          await this.#userCapsuleRepository.creditInTx(
            tx,
            userId,
            'ASTRAL',
            capsules,
          )
          return { ...battle, reward: { capsules } }
        },
        { isolationLevel: 'Serializable', maxWait: 5000, timeout: 10000 },
      )
    })
  }

  // Résout l'apparence d'un ennemi en URL publique MinIO (préfixe env comme les
  // cartes), ou null si pas d'apparence. Partagé aperçu d'étage / combat.
  #resolveEnemyImage(appearance: string | null | undefined): string | null {
    return resolveEnemyImageUrl(
      appearance,
      (key) => this.#storageClient.publicUrl(key),
      this.#config.isDevelopment ? 'staging/' : '',
    )
  }

  #getOrCreateProgress(userId: string) {
    return this.#postgresOrm.prisma.userCampaignProgress.upsert({
      where: { userId },
      create: { userId },
      update: {},
    })
  }
}
