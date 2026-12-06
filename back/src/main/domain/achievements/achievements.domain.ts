import type { CardRarity } from '../../../generated/enums'
import type { PostgresOrm } from '../../infra/orm/postgres-client'
import type { IocContainer } from '../../types/application/ioc'
import type { IQuestsDomain } from '../../types/domain/quests/quests.domain.interface'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { LocalizedAchievement } from '../../types/infra/orm/localized'
import {
  MAX_PALIER,
  maxLevelInPalier,
} from '../card-leveling/card-leveling.domain'
import type {
  AchievementsDomainInterface,
  AchievementWithProgress,
} from './achievements.domain.interface'
import { computeDelta } from './counter-dispatcher'
import {
  type AchievementCriterion,
  AchievementCriterionSchema,
} from './criterion.types'
import { getCustomHandler } from './custom-handlers'
import {
  counterTypesFor,
  isCounterCriterion,
  isStateCriterion,
  stateTypesFor,
} from './dispatch'
import type { AchievementEvent, UnlockedAchievement } from './events.types'
import {
  computeStateProgress,
  type UserAchievementState,
} from './state-dispatcher'

type AchievementWithReward = LocalizedAchievement & {
  reward: {
    id: string
    tokens: number
    dust: number
    xp: number
    cardRarity: CardRarity | null
    createdAt: Date
  } | null
}

interface EvaluateResult {
  unlocked: boolean
  progress: number
  threshold: number
}

export class AchievementsDomain implements AchievementsDomainInterface {
  readonly #postgresOrm: PostgresOrm
  readonly #questsDomain: IQuestsDomain

  constructor({
    postgresOrm,
    questsDomain,
  }: Pick<IocContainer, 'postgresOrm' | 'questsDomain'>) {
    this.#postgresOrm = postgresOrm
    this.#questsDomain = questsDomain
  }

  async track(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<UnlockedAchievement[]> {
    const unlocked = await this.#trackAchievements(tx, userId, event)

    // Fan-out: every tracked event also feeds the quest engine.
    // trackInTx is fail-safe (errors are caught inside, except P2034 which
    // must propagate so the caller's serialization retry loop can handle it).
    await this.#questsDomain.trackInTx(tx, userId, event)

    return unlocked
  }

  async #trackAchievements(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<UnlockedAchievement[]> {
    const candidates = await this.#loadCandidates(tx, userId, event)
    if (candidates.length === 0) {
      return []
    }

    const unlocked: UnlockedAchievement[] = []
    const state = await this.#loadUserState(tx, userId)

    for (const achievement of candidates) {
      const criterion = AchievementCriterionSchema.parse(achievement.criterion)
      const result = await this.#evaluate(
        tx,
        userId,
        criterion,
        event,
        state,
        achievement,
      )
      if (!result.unlocked) {
        continue
      }
      const inserted = await this.#tryInsertUnlock(tx, userId, achievement)
      if (inserted) {
        unlocked.push(inserted)
      }
    }

    return unlocked
  }

  listForUser(userId: string): Promise<AchievementWithProgress[]> {
    return this.#listForUserImpl(userId)
  }

  async #listForUserImpl(userId: string): Promise<AchievementWithProgress[]> {
    const [achievements, unlocked, progressRows, state] = await Promise.all([
      this.#postgresOrm.prisma.achievement.findMany({
        where: { isActive: true },
        include: { reward: true },
        orderBy: [{ family: 'asc' }, { tier: 'asc' }, { sortOrder: 'asc' }],
      }),
      this.#postgresOrm.prisma.userAchievement.findMany({ where: { userId } }),
      this.#postgresOrm.prisma.userAchievementProgress.findMany({
        where: { userId },
      }),
      this.#postgresOrm.executeWithTransactionClient(
        (tx) => this.#loadUserState(tx, userId),
        { isolationLevel: 'ReadCommitted' },
      ),
    ])

    const unlockedMap = new Map(
      unlocked.map((u) => [u.achievementId, u.unlockedAt]),
    )
    const progressMap = new Map(
      progressRows.map((p) => [p.achievementId, p.progress]),
    )

    return achievements.map((a) => {
      let criterion: AchievementCriterion
      try {
        criterion = AchievementCriterionSchema.parse(a.criterion)
      } catch {
        return this.#maskedEntry(a, 0, 1, false, null)
      }

      const unlockedAt = unlockedMap.get(a.id) ?? null
      let progress = 0
      let threshold = 1

      if (isCounterCriterion(criterion)) {
        progress = progressMap.get(a.id) ?? 0
        threshold = (criterion as { threshold: number }).threshold
      } else if (isStateCriterion(criterion)) {
        const result = computeStateProgress(criterion, state)
        progress = result.progress
        threshold = result.threshold
      } else {
        threshold = 1
        progress = unlockedAt ? 1 : 0
      }

      return this.#maskedEntry(a, progress, threshold, !!unlockedAt, unlockedAt)
    })
  }

  async listFamilies(
    userId: string,
  ): Promise<Array<{ family: string; total: number; unlocked: number }>> {
    const [achievements, userUnlocked] = await Promise.all([
      this.#postgresOrm.prisma.achievement.findMany({
        where: { isActive: true, family: { not: null } },
        select: { id: true, family: true },
      }),
      this.#postgresOrm.prisma.userAchievement.findMany({
        where: { userId },
        select: { achievementId: true },
      }),
    ])

    const unlockedSet = new Set(userUnlocked.map((u) => u.achievementId))
    const totals = new Map<string, { total: number; unlocked: number }>()
    for (const a of achievements) {
      if (!a.family) {
        continue
      }
      const entry = totals.get(a.family) ?? { total: 0, unlocked: 0 }
      entry.total += 1
      if (unlockedSet.has(a.id)) {
        entry.unlocked += 1
      }
      totals.set(a.family, entry)
    }
    return [...totals.entries()].map(([family, v]) => ({ family, ...v }))
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  #maskedEntry(
    a: AchievementWithReward,
    progress: number,
    threshold: number,
    unlocked: boolean,
    unlockedAt: Date | null,
  ): AchievementWithProgress {
    const masked = a.hidden && !unlocked
    return {
      key: a.key,
      name: masked ? '???' : a.name,
      description: masked ? '???' : a.description,
      family: a.family,
      tier: a.tier,
      hidden: a.hidden,
      iconKey: masked ? null : a.iconKey,
      sortOrder: a.sortOrder,
      // Un succès d'état se recalcule sur l'état courant (collection, niveau…),
      // qui peut redescendre après un prestige : un succès débloqué reste plein.
      progress: unlocked ? Math.max(progress, threshold) : progress,
      threshold,
      unlocked,
      unlockedAt: unlockedAt?.toISOString() ?? null,
      reward: a.reward
        ? {
            tokens: a.reward.tokens,
            dust: a.reward.dust,
            xp: a.reward.xp,
            cardRarity: a.reward.cardRarity,
          }
        : null,
    }
  }

  async #loadCandidates(
    tx: PrimaTransactionClient,
    userId: string,
    event: AchievementEvent,
  ): Promise<AchievementWithReward[]> {
    const counterTypes = counterTypesFor(event.kind)
    const stateTypes = stateTypesFor(event.kind)

    // Collect criterion type strings that apply to this event
    const applicableTypes = new Set([...counterTypes, ...stateTypes])

    // Custom criteria are always candidates when a CUSTOM_EVENT key matches
    // We'll include CUSTOM_EVENT achievements and filter by handler below
    const allActive = await tx.achievement.findMany({
      where: {
        isActive: true,
        userAchievements: {
          none: { userId },
        },
      },
      include: { reward: true },
    })

    return allActive.filter((a) => {
      const parsed = AchievementCriterionSchema.safeParse(a.criterion)
      if (!parsed.success) {
        return false
      }
      const criterion = parsed.data
      if (criterion.type === 'CUSTOM_EVENT') {
        const handler = getCustomHandler(criterion.handlerKey)
        if (!handler) {
          return false
        }
        return handler.listensTo.includes(event.kind)
      }
      return applicableTypes.has(criterion.type)
    }) as AchievementWithReward[]
  }

  async #evaluate(
    tx: PrimaTransactionClient,
    userId: string,
    criterion: AchievementCriterion,
    event: AchievementEvent,
    state: UserAchievementState,
    achievement: AchievementWithReward,
  ): Promise<EvaluateResult> {
    switch (criterion.type) {
      case 'CUSTOM_EVENT': {
        const handler = getCustomHandler(criterion.handlerKey)
        if (!handler) {
          return { unlocked: false, progress: 0, threshold: 0 }
        }
        const result = await handler.evaluate(tx, userId, event)
        return {
          unlocked: result.unlocked,
          progress: result.progress ?? (result.unlocked ? 1 : 0),
          threshold: 1,
        }
      }

      case 'PULL_COUNT':
      case 'DUST_SPENT':
      case 'TOKENS_SPENT':
      case 'CARDS_RECYCLED':
      case 'REWARDS_CLAIMED':
      case 'STAGES_CLEARED_COUNT':
      case 'BOSS_DEFEATS_COUNT':
      case 'FLAWLESS_CLEARS_COUNT':
      case 'UNDERSTAFFED_CLEARS_COUNT': {
        const delta = computeDelta(criterion, event)
        if (delta === 0) {
          return {
            unlocked: false,
            progress: 0,
            threshold: criterion.threshold,
          }
        }
        const updated = await tx.userAchievementProgress.upsert({
          where: {
            userId_achievementId: { userId, achievementId: achievement.id },
          },
          create: { userId, achievementId: achievement.id, progress: delta },
          update: { progress: { increment: delta } },
        })
        return {
          unlocked: updated.progress >= criterion.threshold,
          progress: updated.progress,
          threshold: criterion.threshold,
        }
      }

      case 'OWN_RARITY_COUNT':
      case 'COLLECTION_COMPLETE':
      case 'SETS_COMPLETED':
      case 'LEVEL_REACHED':
      case 'STREAK_REACHED':
      case 'MACHINES_OWNED':
      case 'CAMPAIGN_CHAPTER_REACHED':
      case 'CARDS_AT_MAX_LEVEL': {
        const result = computeStateProgress(criterion, state)
        return result
      }

      default:
        return { unlocked: false, progress: 0, threshold: 0 }
    }
  }

  async #loadUserState(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<UserAchievementState> {
    const maxCardLevel = maxLevelInPalier(MAX_PALIER)
    const [user, ownedCards, machinesOwned, campaignProgress] =
      await Promise.all([
        tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { level: true, streakDays: true },
        }),
        tx.userCard.findMany({
          where: { userId },
          select: {
            finishes: true,
            quantity: true,
            level: true,
            palier: true,
            card: { select: { id: true, rarity: true, setId: true } },
          },
        }),
        this.#countMachinesOwned(tx, userId),
        tx.userCampaignProgress.findUnique({
          where: { userId },
          select: { highestChapter: true },
        }),
      ])

    // Exemplaires par rareté ; par vernis, le nombre de CARTES qui le portent
    // (un vernis se débloque une fois, il n'a pas d'exemplaires). Le NORMAL,
    // implicite, garde le compte d'exemplaires.
    const ownedByRarity: Record<string, number> = {}
    const ownedByRarityVariant: Record<string, number> = {}
    const bump = (key: string, n: number) => {
      ownedByRarityVariant[key] = (ownedByRarityVariant[key] ?? 0) + n
    }

    for (const uc of ownedCards) {
      const rarity = uc.card.rarity as string
      ownedByRarity[rarity] = (ownedByRarity[rarity] ?? 0) + uc.quantity
      bump(`${rarity}_NORMAL`, uc.quantity)
      for (const finish of uc.finishes) {
        bump(`${rarity}_${finish}`, 1)
      }
    }

    const completedCollections = await this.#computeCompletions(tx, ownedCards)
    const completedSetsCount = await this.#computeCompletedSets(tx, ownedCards)

    let cardsAtMaxLevel = 0
    for (const uc of ownedCards) {
      if (uc.palier === MAX_PALIER && uc.level === maxCardLevel) {
        cardsAtMaxLevel += 1
      }
    }

    return {
      ownedByRarity: ownedByRarity as Record<CardRarity, number>,
      ownedByRarityVariant,
      completedCollections,
      completedSetsCount,
      level: user.level,
      streakDays: user.streakDays,
      machinesOwned,
      highestChapter: campaignProgress?.highestChapter ?? 1,
      cardsAtMaxLevel,
    }
  }

  async #countMachinesOwned(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<number> {
    return await tx.purchase.count({
      where: {
        userId,
        shopItem: { type: 'MACHINE' },
      },
    })
  }

  async #computeCompletions(
    tx: PrimaTransactionClient,
    ownedCards: Array<{
      quantity: number
      card: { rarity: CardRarity }
    }>,
  ): Promise<UserAchievementState['completedCollections']> {
    // Total cards per rarity in the catalog
    const totalByRarity = await tx.card.groupBy({
      by: ['rarity'],
      _count: { id: true },
    })

    // Owned distinct cards per rarity (quantity > 0 means at least one copy owned)
    // `Partial<Record<CardRarity, …>>` et non `Record<string, …>` : la rareté
    // vient déjà typée de Prisma des DEUX côtés (le paramètre `ownedCards` et
    // le `groupBy` ci-dessus). L'élargir en `string` était la seule raison du
    // `as any` sur l'écriture indexée plus bas.
    const ownedDistinctByRarity: Partial<Record<CardRarity, number>> = {}
    for (const uc of ownedCards) {
      const rarity = uc.card.rarity
      // Une ligne par carte : compter les lignes compte les cartes distinctes.
      if (uc.quantity > 0) {
        ownedDistinctByRarity[rarity] = (ownedDistinctByRarity[rarity] ?? 0) + 1
      }
    }

    const result: UserAchievementState['completedCollections'] = { ALL: false }
    let allComplete = true

    for (const row of totalByRarity) {
      const rarity = row.rarity
      const total = row._count.id
      const owned = ownedDistinctByRarity[rarity] ?? 0
      const complete = owned >= total
      result[rarity] = complete
      if (!complete) {
        allComplete = false
      }
    }

    result.ALL = allComplete && totalByRarity.length > 0
    return result
  }

  // Nombre de sets entièrement possédés (au moins un exemplaire de chaque carte
  // du set). Ce compteur alimente les succès SETS_COMPLETED, qui scalent avec le
  // contenu — contrairement à un « tout compléter » qui devient un objectif mouvant.
  async #computeCompletedSets(
    tx: PrimaTransactionClient,
    ownedCards: Array<{
      quantity: number
      card: { id: string; setId: string }
    }>,
  ): Promise<number> {
    // Total de cartes par set dans le catalogue
    const totalBySet = await tx.card.groupBy({
      by: ['setId'],
      _count: { id: true },
    })

    // Cartes distinctes possédées par set (déduplication par carte : plusieurs
    // variantes d'une même carte ne comptent que pour une seule carte du set).
    const ownedCardIdsBySet: Record<string, Set<string>> = {}
    for (const uc of ownedCards) {
      if (uc.quantity > 0) {
        const { id, setId } = uc.card
        let owned = ownedCardIdsBySet[setId]
        if (!owned) {
          owned = new Set()
          ownedCardIdsBySet[setId] = owned
        }
        owned.add(id)
      }
    }

    let completed = 0
    for (const row of totalBySet) {
      const total = row._count.id
      const owned = ownedCardIdsBySet[row.setId]?.size ?? 0
      if (total > 0 && owned >= total) {
        completed++
      }
    }
    return completed
  }

  async #tryInsertUnlock(
    tx: PrimaTransactionClient,
    userId: string,
    achievement: AchievementWithReward,
  ): Promise<UnlockedAchievement | null> {
    try {
      await tx.userAchievement.create({
        data: { userId, achievementId: achievement.id },
      })

      // Queue the reward as a pending UserReward if the achievement has one
      if (achievement.rewardId) {
        await tx.userReward.create({
          data: {
            userId,
            rewardId: achievement.rewardId,
            source: 'ACHIEVEMENT',
            sourceId: achievement.id,
          },
        })
      }

      const reward = achievement.reward
        ? {
            tokens: achievement.reward.tokens,
            dust: achievement.reward.dust,
            xp: achievement.reward.xp,
            cardRarity: achievement.reward.cardRarity,
          }
        : null

      return {
        key: achievement.key,
        name: achievement.name,
        iconKey: achievement.iconKey,
        reward,
      }
    } catch (err: unknown) {
      // Unique constraint violation = already unlocked (idempotent)
      if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'P2002'
      ) {
        return null
      }
      throw err
    }
  }
}
