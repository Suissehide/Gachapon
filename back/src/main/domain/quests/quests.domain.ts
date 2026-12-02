/**
 * QuestsDomain — orchestrates quest progress tracking and reward delivery.
 *
 * ## Quest cache
 * Active Quest rows are cached in a process-level Map keyed by
 * `${locale}:${periodKey}` with a TTL of 60 s. When the calendar week rolls
 * over the periodKey changes and the new key causes a fresh DB load. Admin
 * CRUD (create/update/delete Quest) invalidates the cache naively through TTL
 * expiry — changes will be visible within 60 s. If you need immediate
 * invalidation, restart the process or add an explicit `clearQuestCache()`
 * call from the admin route.
 *
 * The locale is part of the key — not an afterthought — because Prisma's
 * `result` extension computed fields (`name`/`description`, see
 * `localized.extension.ts`) are memoized on first read: the getter computes
 * once per object, then the value is frozen on that instance for every
 * subsequent access, whatever locale is active at read time. `QuestsDomain`
 * is an Awilix singleton, so a `periodKey`-only cache would let the first
 * request that warms an entry freeze every other player's language on it for
 * up to 60 s — a cross-request locale leak, not a typing detail. Keying by
 * locale means each locale gets its own cached objects, each memoized to
 * itself.
 */

import type { Prisma, Reward } from '../../../generated/client'
import { CardRarity, type QuestPeriod } from '../../../generated/enums'
import { getCurrentLocale } from '../../infra/i18n/locale-context'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type {
  IQuestsDomain,
  QuestState,
  QuestStateItem,
} from '../../types/domain/quests/quests.domain.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { LocalizedQuest } from '../../types/infra/orm/localized'
import type { ISkillTreeRepository } from '../../types/infra/orm/repositories/skill-tree.repository.interface'
import type { IUserQuestRepository } from '../../types/infra/orm/repositories/user-quest.repository.interface'
import type { UserRewardRepositoryInterface } from '../../types/infra/orm/repositories/user-reward.repository.interface'
import type { Logger } from '../../types/utils/logger'
import type {
  AchievementEvent,
  AchievementEventKind,
} from '../achievements/events.types'
import { isPrismaSerializationError } from '../shared/retry-serialization'
import { type Feature, isFeatureUnlocked } from '../skills/feature-unlocks'
import { QUEST_DEFINITIONS, type QuestDefinition } from './quest-definitions'
import { isQuestEligible, weeklyQuestsForUser } from './quest-eligibility'
import type { QuestCriterion } from './quest-matching'
import {
  boostQuestReward,
  mondayOfUtcWeek,
  questIncrement,
  WEEKLY_BONUS_REWARD,
} from './quest-matching'

// ---------------------------------------------------------------------------
// Internal types
// ---------------------------------------------------------------------------

// LocalizedQuest (pas le `Quest` brut de generated/client) : c'est le seul
// type qui porte les champs calculés `name`/`description` de
// localized.extension.ts — voir src/main/types/infra/orm/localized.ts.
type QuestWithReward = LocalizedQuest & {
  period: QuestPeriod
  reward: Pick<Reward, 'id' | 'tokens' | 'dust' | 'xp' | 'gold'> | null
}

interface ActiveQuestPool {
  oneshot: QuestWithReward[]
  weekly: QuestWithReward[]
}

interface CacheEntry {
  pool: ActiveQuestPool
  expiresAt: number
}

// ---------------------------------------------------------------------------
// QuestsDomain
// ---------------------------------------------------------------------------

/**
 * `criterion` est une colonne Json : rien ne garantit que `filter.rarity`
 * contienne une rarete connue. Cette garde restreint le `string` brut a
 * l'enum Prisma — a la place d'un cast, qui laissait passer `"BOGUS"` dans un
 * critere en apparence valide, dont le filtre n'aurait alors jamais matche,
 * silencieusement.
 */
function isCardRarity(value: unknown): value is CardRarity {
  return typeof value === 'string' && Object.hasOwn(CardRarity, value)
}

const weeklyBonusSourceId = (weeklyPeriodKey: string) =>
  `weekly-bonus:${weeklyPeriodKey}`

/** sourceIds des récompenses QUEST que la page des quêtes expose. */
function questSourceIds(
  weeklyQuests: QuestWithReward[],
  oneshotQuests: QuestWithReward[],
  weeklyPeriodKey: string,
): string[] {
  return [
    ...weeklyQuests.map((q) => `${q.key}:${weeklyPeriodKey}`),
    ...oneshotQuests.map((q) => `${q.key}:oneshot`),
    weeklyBonusSourceId(weeklyPeriodKey),
  ]
}

export class QuestsDomain implements IQuestsDomain {
  readonly #postgresOrm: PostgresOrm
  readonly #userQuestRepository: IUserQuestRepository
  readonly #userRewardRepository: UserRewardRepositoryInterface
  readonly #skillTreeRepository: ISkillTreeRepository
  readonly #logger: Logger | undefined

  /** Process-level cache keyed by `${locale}:${periodKey}`. TTL = 60 s (see module doc). */
  readonly #cache = new Map<string, CacheEntry>()
  static readonly CACHE_TTL_MS = 60_000

  constructor({
    postgresOrm,
    userQuestRepository,
    userRewardRepository,
    skillTreeRepository,
    logger,
  }: Pick<
    IocContainer,
    | 'postgresOrm'
    | 'userQuestRepository'
    | 'userRewardRepository'
    | 'skillTreeRepository'
    | 'logger'
  >) {
    this.#postgresOrm = postgresOrm
    this.#userQuestRepository = userQuestRepository
    this.#userRewardRepository = userRewardRepository
    this.#skillTreeRepository = skillTreeRepository
    this.#logger = logger
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  /**
   * Track an event against all applicable quests inside an existing transaction.
   *
   * Fail-safe: errors are caught/logged, except P2034 which is re-thrown for retry.
   */
  async trackInTx(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<void> {
    try {
      await this.#trackImpl(tx, userId, event)
    } catch (err) {
      if (isPrismaSerializationError(err)) {
        throw err
      }
      this.#logger?.warn(
        `Quest tracking error — skipped (userId=${userId}, kind=${event.kind}): ${String(err)}`,
      )
    }
  }

  /**
   * Returns the current quest state for a user.
   * Lazy-initialises missing UserQuest rows for the current week and oneshot.
   */
  async getStateForUser(userId: string): Promise<QuestState> {
    const weeklyPeriodKey = mondayOfUtcWeek(new Date())
    const pool = await this.#getActiveQuestPool(weeklyPeriodKey)
    const { weekly: weeklyQuests, oneshot: oneshotQuests } =
      await this.#questsForUser(userId, pool, weeklyPeriodKey)

    // Load existing UserQuests
    const existing = await this.#userQuestRepository.findByUserAndPeriodKeys(
      userId,
      ['oneshot', weeklyPeriodKey],
    )
    const uqMap = new Map(
      existing.map((uq) => [`${uq.questId}:${uq.periodKey}`, uq]),
    )

    // Lazy-init missing rows
    const toCreate: Array<{
      userId: string
      questId: string
      periodKey: string
    }> = []
    for (const q of weeklyQuests) {
      if (!uqMap.has(`${q.id}:${weeklyPeriodKey}`)) {
        toCreate.push({ userId, questId: q.id, periodKey: weeklyPeriodKey })
      }
    }
    for (const q of oneshotQuests) {
      if (!uqMap.has(`${q.id}:oneshot`)) {
        toCreate.push({ userId, questId: q.id, periodKey: 'oneshot' })
      }
    }
    if (toCreate.length > 0) {
      await this.#userQuestRepository.createManySkipDuplicates(toCreate)
      // Reload to pick up freshly created rows
      const reloaded = await this.#userQuestRepository.findByUserAndPeriodKeys(
        userId,
        ['oneshot', weeklyPeriodKey],
      )
      for (const uq of reloaded) {
        uqMap.set(`${uq.questId}:${uq.periodKey}`, uq)
      }
    }

    // Batch-load the QUEST UserRewards backing every quest + the weekly bonus,
    // so the front can claim each completed quest's reward directly.
    const bonusSourceId = weeklyBonusSourceId(weeklyPeriodKey)
    const sourceIds = questSourceIds(
      weeklyQuests,
      oneshotQuests,
      weeklyPeriodKey,
    )
    const rewardRows =
      await this.#userRewardRepository.findManyByUserSourceAndSourceIds(
        userId,
        'QUEST',
        sourceIds,
      )
    const claimBySourceId = new Map(
      rewardRows
        .filter((r): r is typeof r & { sourceId: string } => r.sourceId != null)
        .map((r) => [
          r.sourceId,
          { rewardId: r.id, claimed: r.claimedAt !== null },
        ]),
    )

    const buildItem = (
      q: QuestWithReward,
      periodKey: string,
    ): QuestStateItem => {
      const uq = uqMap.get(`${q.id}:${periodKey}`)
      return {
        key: q.key,
        name: q.name,
        description: q.description,
        progress: uq?.progress ?? 0,
        target: this.#parseTarget(q.criterion),
        completed: uq?.completed ?? false,
        reward: q.reward
          ? {
              tokens: q.reward.tokens,
              dust: q.reward.dust,
              xp: q.reward.xp,
              gold: q.reward.gold,
            }
          : null,
        claim: claimBySourceId.get(`${q.key}:${periodKey}`) ?? null,
      }
    }

    const weekly: QuestStateItem[] = weeklyQuests.map((q) =>
      buildItem(q, weeklyPeriodKey),
    )
    const oneshot: QuestStateItem[] = oneshotQuests.map((q) =>
      buildItem(q, 'oneshot'),
    )
    const weeklyBonusClaim = claimBySourceId.get(bonusSourceId) ?? null

    return {
      weekly,
      weeklyBonusCompleted: weeklyBonusClaim !== null,
      weeklyBonusClaim,
      oneshot,
    }
  }

  async claimableSourceIds(userId: string): Promise<string[]> {
    const weeklyPeriodKey = mondayOfUtcWeek(new Date())
    const pool = await this.#getActiveQuestPool(weeklyPeriodKey)
    const { weekly, oneshot } = await this.#questsForUser(
      userId,
      pool,
      weeklyPeriodKey,
    )
    return questSourceIds(weekly, oneshot, weeklyPeriodKey)
  }

  /**
   * Crée les quêtes manquantes et réaligne les récompenses sur le fichier de
   * définitions.
   *
   * La quête elle-même reste create-only : une quête retouchée à chaud en base
   * (renommée, désactivée, cible ajustée) doit survivre au redémarrage suivant.
   * La récompense, elle, n'a aucune surface d'édition (l'admin ne l'expose pas),
   * donc `quest-definitions.ts` en est la seule source de vérité — sans cette
   * synchro, un rééquilibrage de jetons ne prendrait effet que sur base fraîche
   * et resterait invisible en production.
   *
   * Le `create` imbriqué (Quest + Reward) est atomique côté Prisma, donc une
   * collision de clé avec un bootstrap concurrent — deux instances qui
   * démarrent ensemble — ne laisse aucune Reward orpheline derrière elle.
   */
  async bootstrap(): Promise<void> {
    const existing = await this.#postgresOrm.prisma.quest.findMany({
      select: { key: true, rewardId: true, reward: true },
    })
    const existingByKey = new Map(existing.map((q) => [q.key, q]))

    for (const def of QUEST_DEFINITIONS) {
      const current = existingByKey.get(def.key)
      if (current) {
        await this.#syncReward(def, current.rewardId, current.reward)
        continue
      }
      const {
        rewardTokens,
        rewardDust,
        rewardXp = 0,
        criterion,
        ...questData
      } = def
      try {
        await this.#postgresOrm.prisma.quest.create({
          data: {
            ...questData,
            criterion: criterion as unknown as Prisma.InputJsonValue,
            reward: {
              create: { tokens: rewardTokens, dust: rewardDust, xp: rewardXp },
            },
          },
        })
      } catch (err) {
        if (!isPrismaUniqueConstraintError(err)) {
          throw err
        }
        this.#logger?.debug(
          `[quests] bootstrap: ${def.key} créée entre-temps par un autre démarrage`,
        )
      }
    }
  }

  /**
   * Aligne la Reward d'une quête existante sur sa définition.
   *
   * La ligne Reward est propre à la quête (chaque `bootstrap` la crée en
   * imbriqué), donc la mettre à jour ne touche aucun autre contenu. Les
   * UserReward déjà en attente pointent dessus : un joueur qui n'a pas encore
   * réclamé touchera le nouveau montant, ce qui est le comportement voulu pour
   * un rééquilibrage à la hausse.
   */
  async #syncReward(
    def: QuestDefinition,
    rewardId: string | null,
    reward: { tokens: number; dust: number; xp: number } | null,
  ): Promise<void> {
    const target = {
      tokens: def.rewardTokens,
      dust: def.rewardDust,
      xp: def.rewardXp ?? 0,
    }

    if (!rewardId || !reward) {
      await this.#postgresOrm.prisma.quest.update({
        where: { key: def.key },
        data: { reward: { create: target } },
      })
      this.#logger?.debug(
        `[quests] bootstrap: récompense créée pour ${def.key}`,
      )
      return
    }

    if (
      reward.tokens === target.tokens &&
      reward.dust === target.dust &&
      reward.xp === target.xp
    ) {
      return
    }

    await this.#postgresOrm.prisma.reward.update({
      where: { id: rewardId },
      data: target,
    })
    this.#logger?.debug(
      `[quests] bootstrap: récompense de ${def.key} alignée sur ${target.tokens} jetons / ${target.dust} poussière / ${target.xp} XP`,
    )
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  async #trackImpl(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<void> {
    const periodKey = mondayOfUtcWeek(new Date())
    const pool = await this.#getActiveQuestPool(periodKey)

    const {
      weekly: weeklyQuests,
      oneshot,
      isUnlocked,
      questRewardPct,
    } = await this.#questsForUser(userId, pool, periodKey, tx)

    // Une hebdo figée dont la fonctionnalité s'est reverrouillée reste dans le
    // tirage mais n'avance pas tant qu'elle est verrouillée.
    const candidates = [
      ...oneshot.map((q) => ({ quest: q, questPeriodKey: 'oneshot' })),
      ...weeklyQuests
        .filter((q) => {
          const criterion = this.#parseCriterion(q.criterion)
          return criterion && isQuestEligible(criterion.event, isUnlocked)
        })
        .map((q) => ({ quest: q, questPeriodKey: periodKey })),
    ]

    let anyWeeklyCompleted = false

    for (const { quest, questPeriodKey } of candidates) {
      const criterion = this.#parseCriterion(quest.criterion)
      if (!criterion) {
        continue
      }

      const inc = questIncrement(criterion, event)
      if (inc === 0) {
        continue
      }

      const justCompleted = await this.#applyIncrement(
        tx,
        userId,
        quest,
        questPeriodKey,
        inc,
        criterion.target,
        questPeriodKey === periodKey ? questRewardPct : 0,
      )
      // Only run the weekly bonus check when a WEEKLY quest actually completes
      if (questPeriodKey === periodKey && justCompleted) {
        anyWeeklyCompleted = true
      }
    }

    // Check whether all weekly quests are done → grant weekly bonus.
    // Gate on anyWeeklyCompleted so the DB count query is skipped on events
    // that didn't advance any weekly quest to completion.
    if (anyWeeklyCompleted && weeklyQuests.length > 0) {
      await this.#checkAndGrantWeeklyBonus(
        tx,
        userId,
        weeklyQuests,
        periodKey,
        questRewardPct,
      )
    }
  }

  /**
   * Quêtes visibles pour ce joueur : les hebdos de son tirage et les uniques
   * éligibles. Le tirage hebdo est figé dès sa première matérialisation (les
   * lignes UserQuest de la période) : un (dé)verrouillage en cours de semaine ne
   * le change plus. Sans ligne, il est calculé sur les déblocages courants
   * (une quête verrouillée est remplacée) puis matérialisé aussitôt.
   * Avec `tx`, toutes les lectures passent par la transaction.
   */
  async #questsForUser(
    userId: string,
    pool: ActiveQuestPool,
    periodKey: string,
    tx?: PrimaTransactionClient,
  ): Promise<
    ActiveQuestPool & {
      isUnlocked: (feature: Feature) => boolean
      questRewardPct: number
    }
  > {
    const effects = await this.#skillTreeRepository.getEffectsForUser(
      userId,
      tx,
    )
    const isUnlocked = (f: Feature) => isFeatureUnlocked(effects, f)

    const rows = await this.#userQuestRepository.findByUserAndPeriodKeys(
      userId,
      [periodKey],
      tx,
    )
    const materializedIds = new Set(rows.map((r) => r.questId))
    const materialized = new Set(
      pool.weekly.filter((q) => materializedIds.has(q.id)).map((q) => q.key),
    )
    const weeklyView = pool.weekly.flatMap((quest) => {
      const criterion = this.#parseCriterion(quest.criterion)
      return criterion ? [{ key: quest.key, criterion, quest }] : []
    })
    const weekly = weeklyQuestsForUser(
      weeklyView,
      periodKey,
      isUnlocked,
      3,
      materialized,
    ).map((w) => w.quest)
    if (materialized.size === 0) {
      await this.#userQuestRepository.createManySkipDuplicates(
        weekly.map((q) => ({ userId, questId: q.id, periodKey })),
        tx,
      )
    }

    // Une unique gagnée et non réclamée reste visible même si sa
    // fonctionnalité s'est reverrouillée depuis : elle reste réclamable et
    // bloque le prestige. Seule la progression reste masquée.
    const earnedRows =
      await this.#userRewardRepository.findManyByUserSourceAndSourceIds(
        userId,
        'QUEST',
        pool.oneshot.map((q) => `${q.key}:oneshot`),
        tx,
      )
    const earned = new Set(
      earnedRows.filter((r) => r.claimedAt === null).map((r) => r.sourceId),
    )
    return {
      weekly,
      oneshot: pool.oneshot.filter((q) => {
        const criterion = this.#parseCriterion(q.criterion)
        return (
          criterion !== null &&
          (earned.has(`${q.key}:oneshot`) ||
            isQuestEligible(criterion.event, isUnlocked))
        )
      }),
      isUnlocked,
      questRewardPct: effects.questRewardPct,
    }
  }

  /**
   * Atomically applies an increment to a UserQuest row.
   * If the quest completes, marks it done and queues the reward.
   * Returns true if the quest just transitioned to completed.
   */
  async #applyIncrement(
    tx: PrimaTransactionClient,
    userId: string,
    quest: QuestWithReward,
    periodKey: string,
    inc: number,
    target: number,
    rewardPct: number,
  ): Promise<boolean> {
    const existing = await this.#userQuestRepository.findUniqueInTx(tx, {
      userId,
      questId: quest.id,
      periodKey,
    })

    if (existing?.completed) {
      return false // already completed — nothing to do
    }

    const currentProgress = existing?.progress ?? 0
    const newProgress = Math.min(currentProgress + inc, target)
    const justCompleted = newProgress >= target

    if (justCompleted && quest.rewardId) {
      // Create the reward FIRST (idempotent via unique constraint) so that a
      // non-P2034 error between writes never leaves a quest marked completed
      // without its reward. The inverse partial state (reward without flag)
      // self-repairs on the next event that re-runs this path.
      // « Assidu » : une copie majorée du lot, propre au joueur.
      const rewardId =
        rewardPct > 0 && quest.reward
          ? (
              await tx.reward.create({
                data: boostQuestReward(quest.reward, rewardPct),
              })
            ).id
          : quest.rewardId
      await this.#userRewardRepository.upsertInTx(tx, {
        userId,
        rewardId,
        source: 'QUEST',
        sourceId: `${quest.key}:${periodKey}`,
      })
    }

    await this.#userQuestRepository.upsertInTx(tx, {
      userId,
      questId: quest.id,
      periodKey,
      progress: newProgress,
      completed: justCompleted,
      completedAt: justCompleted ? new Date() : null,
    })

    return justCompleted
  }

  /**
   * If all weekly quests for the given periodKey are completed, grants a bonus
   * reward (gold 2000, xp 300) idempotently.
   *
   * The bonus Reward row is created fresh (no shared template) — the UserReward
   * unique constraint `[userId, source, sourceId]` guarantees the bonus is
   * granted only once per user per week.
   */
  async #checkAndGrantWeeklyBonus(
    tx: PrimaTransactionClient,
    userId: string,
    weeklyQuests: QuestWithReward[],
    periodKey: string,
    rewardPct: number,
  ): Promise<void> {
    const completedCount = await tx.userQuest.count({
      where: {
        userId,
        questId: { in: weeklyQuests.map((q) => q.id) },
        periodKey,
        completed: true,
      },
    })

    if (completedCount < weeklyQuests.length) {
      return
    }

    const bonusSourceId = weeklyBonusSourceId(periodKey)

    // Idempotency check — skip if already granted
    const existingBonus = await tx.userReward.findUnique({
      where: {
        userId_source_sourceId: {
          userId,
          source: 'QUEST',
          sourceId: bonusSourceId,
        },
      },
    })
    if (existingBonus) {
      return
    }

    // Create the bonus Reward (not a template — created on demand)
    const bonusReward = await tx.reward.create({
      data: boostQuestReward(WEEKLY_BONUS_REWARD, rewardPct),
    })

    await tx.userReward.create({
      data: {
        userId,
        rewardId: bonusReward.id,
        source: 'QUEST',
        sourceId: bonusSourceId,
      },
    })
  }

  /**
   * Loads active quests from the DB (or returns from cache).
   * Cache key = `${locale}:${periodKey}`; TTL = 60 s.
   *
   * Locale is part of the key, not just periodKey: the Quest rows cached
   * here carry the computed `name`/`description` fields from
   * `localized.extension.ts`, which memoize on first read (see the module
   * doc). Caching by periodKey alone would let whichever locale warms an
   * entry freeze that language on it for every locale, for up to 60 s.
   */
  async #getActiveQuestPool(periodKey: string): Promise<ActiveQuestPool> {
    const cacheKey = `${getCurrentLocale()}:${periodKey}`
    const cached = this.#cache.get(cacheKey)
    if (cached && Date.now() < cached.expiresAt) {
      return cached.pool
    }

    const quests = await this.#postgresOrm.prisma.quest.findMany({
      where: { isActive: true },
      include: {
        reward: {
          select: { id: true, tokens: true, dust: true, xp: true, gold: true },
        },
      },
    })

    const pool: ActiveQuestPool = {
      oneshot: quests.filter(
        (q) => q.period === 'ONESHOT',
      ) as QuestWithReward[],
      weekly: quests.filter((q) => q.period === 'WEEKLY') as QuestWithReward[],
    }

    this.#cache.set(cacheKey, {
      pool,
      expiresAt: Date.now() + QuestsDomain.CACHE_TTL_MS,
    })

    // Evict expired entries for old (locale, periodKey) pairs
    for (const [key, entry] of this.#cache) {
      if (key !== cacheKey && Date.now() >= entry.expiresAt) {
        this.#cache.delete(key)
      }
    }

    return pool
  }

  /**
   * Parses the criterion Json field into a typed QuestCriterion.
   * Returns null if the criterion is malformed.
   */
  #parseCriterion(json: unknown): QuestCriterion | null {
    if (typeof json !== 'object' || json === null) {
      return null
    }
    const j = json as Record<string, unknown>
    if (typeof j.event !== 'string' || typeof j.target !== 'number') {
      return null
    }

    const criterion: QuestCriterion = {
      event: j.event as AchievementEventKind,
      target: j.target,
    }

    if (
      j.filter !== undefined &&
      typeof j.filter === 'object' &&
      j.filter !== null
    ) {
      const f = j.filter as Record<string, unknown>
      criterion.filter = {}
      if (isCardRarity(f.rarity)) {
        criterion.filter.rarity = f.rarity
      }
      if (f.uniqueOnly === true) {
        criterion.filter.uniqueOnly = true
      }
    }

    return criterion
  }

  /** Extracts target from the criterion Json, defaulting to 1. */
  #parseTarget(json: unknown): number {
    if (typeof json !== 'object' || json === null) {
      return 1
    }
    const j = json as Record<string, unknown>
    return typeof j.target === 'number' ? j.target : 1
  }
}

/** Prisma signale `P2002` quand une contrainte d'unicité est violée. */
function isPrismaUniqueConstraintError(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'code' in err &&
    (err as { code: string }).code === 'P2002'
  )
}
