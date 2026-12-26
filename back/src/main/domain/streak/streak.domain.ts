import type { IocContainer } from '../../types/application/ioc'
import type { PrimaTransactionClient } from '../../types/infra/orm/client'
import type { AchievementsDomainInterface } from '../achievements/achievements.domain.interface'
import type { UnlockedAchievement } from '../achievements/events.types'
import { encodeDailySourceId } from './streak-source-id'

type StreakInput = {
  lastLoginAt: Date | null
  streakDays: number
  bestStreak: number
  /** « Constance » : jours manqués pardonnés sur 28 jours, et dernier pardon. */
  shieldPer28Days?: number
  shieldUsedAt?: Date | null
  now?: Date
}

type StreakUpdateResult = {
  shouldSkip: boolean
  newStreakDays: number
  newBestStreak: number
  shieldUsed: boolean
}

/** Un seul jour manqué est pardonné, au plus une fois tous les floor(28 / N) jours. */
function canUseShield(
  per28Days: number,
  usedAt: Date | null,
  now: Date,
): boolean {
  if (per28Days <= 0) {
    return false
  }
  return usedAt === null || utcDayGap(usedAt, now) >= Math.floor(28 / per28Days)
}

/** Nombre de jours calendaires UTC entre deux instants. */
export function utcDayGap(from: Date, to: Date): number {
  return Math.round(
    (utcDayStart(to).getTime() - utcDayStart(from).getTime()) /
      (24 * 60 * 60 * 1000),
  )
}

/** Pure function — no I/O. Computes new streak state. */
export function calculateStreakUpdate(input: StreakInput): StreakUpdateResult {
  const { lastLoginAt, streakDays, bestStreak } = input
  const now = input.now ?? new Date()

  if (lastLoginAt === null) {
    return {
      shouldSkip: false,
      newStreakDays: 1,
      newBestStreak: Math.max(bestStreak, 1),
      shieldUsed: false,
    }
  }

  const dayGap = utcDayGap(lastLoginAt, now)

  if (dayGap === 0) {
    return {
      shouldSkip: true,
      newStreakDays: streakDays,
      newBestStreak: bestStreak,
      shieldUsed: false,
    }
  }

  let newStreakDays: number
  let newBestStreak = bestStreak
  const shieldUsed =
    dayGap === 2 &&
    canUseShield(input.shieldPer28Days ?? 0, input.shieldUsedAt ?? null, now)

  if (dayGap === 1 || shieldUsed) {
    newStreakDays = streakDays + 1
  } else {
    newBestStreak = Math.max(bestStreak, streakDays)
    newStreakDays = 1
  }

  newBestStreak = Math.max(newBestStreak, newStreakDays)
  return { shouldSkip: false, newStreakDays, newBestStreak, shieldUsed }
}

function utcDayStart(date: Date): Date {
  const d = new Date(date)
  d.setUTCHours(0, 0, 0, 0)
  return d
}

export class StreakDomain {
  readonly #userRepository: IocContainer['userRepository']
  readonly #streakMilestoneRepository: IocContainer['streakMilestoneRepository']
  readonly #userRewardRepository: IocContainer['userRewardRepository']
  readonly #achievementsDomain: AchievementsDomainInterface
  readonly #returnBonusDomain: IocContainer['returnBonusDomain']
  readonly #skillTreeRepository: IocContainer['skillTreeRepository']

  constructor({
    userRepository,
    streakMilestoneRepository,
    userRewardRepository,
    achievementsDomain,
    returnBonusDomain,
    skillTreeRepository,
  }: Pick<
    IocContainer,
    | 'skillTreeRepository'
    | 'userRepository'
    | 'streakMilestoneRepository'
    | 'userRewardRepository'
    | 'achievementsDomain'
    | 'returnBonusDomain'
  >) {
    this.#userRepository = userRepository
    this.#streakMilestoneRepository = streakMilestoneRepository
    this.#userRewardRepository = userRewardRepository
    this.#achievementsDomain = achievementsDomain
    this.#returnBonusDomain = returnBonusDomain
    this.#skillTreeRepository = skillTreeRepository
  }

  /** Call this inside an existing transaction after successful auth. */
  async updateStreak(
    userId: string,
    tx: PrimaTransactionClient,
  ): Promise<UnlockedAchievement[]> {
    const user = await this.#userRepository.findByIdOrThrowInTx(tx, userId)
    const existingStreakDays = user.streakDays
    const now = new Date()
    const { streakShieldPer28Days } =
      await this.#skillTreeRepository.getEffectsForUser(userId, tx)
    const { shouldSkip, newStreakDays, newBestStreak, shieldUsed } =
      calculateStreakUpdate({
        lastLoginAt: user.lastLoginAt,
        streakDays: user.streakDays,
        bestStreak: user.bestStreak,
        shieldPer28Days: streakShieldPer28Days,
        shieldUsedAt: user.streakShieldUsedAt,
        now,
      })

    if (shouldSkip) {
      return []
    }

    // La journée se prend une seule fois : si une requête simultanée l'a déjà
    // validée, on s'arrête là. Sans cette garde, un coffre de retour déjà
    // réclamé entre-temps était recréé.
    const claimedDay = await this.#userRepository.updateStreakInTx(
      tx,
      userId,
      {
        streakDays: newStreakDays,
        bestStreak: newBestStreak,
        lastLoginAt: now,
        ...(shieldUsed ? { streakShieldUsedAt: now } : {}),
      },
      user.lastLoginAt,
    )
    if (!claimedDay) {
      return []
    }

    if (user.lastLoginAt !== null) {
      await this.#returnBonusDomain.grantInTx(
        tx,
        userId,
        utcDayGap(user.lastLoginAt, new Date()),
      )
    }

    await this.#grantWakeTokensInTx(tx, userId)

    // Check for an exact milestone match first, then fall back to the daily default
    const milestone =
      (await this.#streakMilestoneRepository.findExactMilestoneForDay(
        newStreakDays,
      )) ?? (await this.#streakMilestoneRepository.findDefault())

    if (!milestone) {
      return []
    }

    // sourceId uniqueness drives upsert idempotency. Milestones use their UUID (earned once);
    // daily defaults encode the streak day so each login accumulates a separate reward.
    const sourceId =
      milestone.day === 0 ? encodeDailySourceId(newStreakDays) : milestone.id

    // TODO(remove after 2026-06-01): cleans up rewards written before the "day:N" format,
    // where all default rewards shared the milestone UUID as sourceId, causing upsert collisions.
    if (milestone.day === 0) {
      await this.#userRewardRepository.deleteLegacyDefaultStreakRewardInTx(
        tx,
        userId,
        milestone.id,
      )
    }

    await this.#userRewardRepository.upsertInTx(tx, {
      userId,
      rewardId: milestone.rewardId,
      source: 'STREAK',
      sourceId,
    })

    const unlocks =
      newStreakDays > existingStreakDays
        ? await this.#achievementsDomain.track(tx, userId, {
            kind: 'STREAK_UPDATED',
            days: newStreakDays,
          })
        : []

    return unlocks
  }

  /** « Réveil » : jetons de la première connexion du jour, un lot par jour UTC. */
  async #grantWakeTokensInTx(
    tx: PrimaTransactionClient,
    userId: string,
  ): Promise<void> {
    const { wakeTokens } = await this.#skillTreeRepository.getEffectsForUser(
      userId,
      tx,
    )
    if (wakeTokens <= 0) {
      return
    }
    const reward = await tx.reward.create({
      data: { tokens: wakeTokens, labelFr: 'Réveil', labelEn: 'Wake-up' },
    })
    await this.#userRewardRepository.upsertInTx(tx, {
      userId,
      rewardId: reward.id,
      source: 'STREAK',
      sourceId: `wake:${new Date().toISOString().slice(0, 10)}`,
    })
  }
}
