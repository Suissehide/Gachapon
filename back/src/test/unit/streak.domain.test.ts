import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { calculateStreakUpdate, StreakDomain } from '../../main/domain/streak/streak.domain'

const DAY = 24 * 60 * 60 * 1000

function daysAgo(n: number): Date {
  const d = new Date()
  d.setUTCHours(0, 0, 0, 0)
  d.setTime(d.getTime() - n * DAY)
  return d
}

describe('calculateStreakUpdate', () => {
  it('first login: streak = 1, bestStreak = 1', () => {
    const result = calculateStreakUpdate({ lastLoginAt: null, streakDays: 0, bestStreak: 0 })
    expect(result.newStreakDays).toBe(1)
    expect(result.newBestStreak).toBe(1)
    expect(result.shouldSkip).toBe(false)
  })

  it('same day login: returns shouldSkip = true', () => {
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    const result = calculateStreakUpdate({ lastLoginAt: today, streakDays: 5, bestStreak: 5 })
    expect(result.shouldSkip).toBe(true)
  })

  it('consecutive day: increments streak', () => {
    const result = calculateStreakUpdate({ lastLoginAt: daysAgo(1), streakDays: 4, bestStreak: 4 })
    expect(result.newStreakDays).toBe(5)
    expect(result.newBestStreak).toBe(5)
    expect(result.shouldSkip).toBe(false)
  })

  it('missed day: resets streak to 1, preserves bestStreak', () => {
    const result = calculateStreakUpdate({ lastLoginAt: daysAgo(2), streakDays: 10, bestStreak: 10 })
    expect(result.newStreakDays).toBe(1)
    expect(result.newBestStreak).toBe(10)
    expect(result.shouldSkip).toBe(false)
  })

  it('new bestStreak captured when streak grows', () => {
    const result = calculateStreakUpdate({ lastLoginAt: daysAgo(1), streakDays: 7, bestStreak: 7 })
    expect(result.newStreakDays).toBe(8)
    expect(result.newBestStreak).toBe(8)
  })

  it('Constance: one missed day is forgiven, then cooldown floor(28 / N) days', () => {
    const base = { lastLoginAt: daysAgo(2), streakDays: 10, bestStreak: 10, shieldPer28Days: 2 }
    const fresh = calculateStreakUpdate({ ...base, shieldUsedAt: null })
    expect(fresh.newStreakDays).toBe(11)
    expect(fresh.shieldUsed).toBe(true)
    expect(calculateStreakUpdate({ ...base, shieldUsedAt: daysAgo(13) }).shieldUsed).toBe(false)
    expect(calculateStreakUpdate({ ...base, shieldUsedAt: daysAgo(14) }).shieldUsed).toBe(true)
  })

  it('Constance: never covers two missed days, nor without the leaf', () => {
    const twoMissed = calculateStreakUpdate({
      lastLoginAt: daysAgo(3), streakDays: 10, bestStreak: 10, shieldPer28Days: 4, shieldUsedAt: null,
    })
    expect(twoMissed.newStreakDays).toBe(1)
    expect(twoMissed.shieldUsed).toBe(false)
    expect(
      calculateStreakUpdate({ lastLoginAt: daysAgo(2), streakDays: 10, bestStreak: 10, shieldUsedAt: null }).shieldUsed,
    ).toBe(false)
  })
})

describe('StreakDomain.updateStreak', () => {
  const mockUserRepo = {
    findByIdOrThrowInTx: jest.fn<(...args: any[]) => Promise<any>>(),
    updateStreakInTx: jest.fn<(...args: any[]) => Promise<void>>(),
  }
  const mockMilestoneRepo = {
    findExactMilestoneForDay: jest.fn<(...args: any[]) => Promise<any>>(),
    findDefault: jest.fn<(...args: any[]) => Promise<any>>(),
    findAllActive: jest.fn<(...args: any[]) => Promise<any[]>>(),
  }
  const mockUserRewardRepo = {
    upsertInTx: jest.fn<(...args: any[]) => Promise<void>>(),
    deleteLegacyDefaultStreakRewardInTx: jest.fn<(...args: any[]) => Promise<void>>(),
  }
  const mockAchievementsDomain = {
    track: jest.fn<(...args: any[]) => Promise<any[]>>(),
    listForUser: jest.fn<(...args: any[]) => Promise<any[]>>(),
    listFamilies: jest.fn<(...args: any[]) => Promise<any[]>>(),
  }
  const mockReturnBonusDomain = {
    grantInTx: jest.fn<(...args: any[]) => Promise<void>>(),
    findPending: jest.fn<(...args: any[]) => Promise<any>>(),
  }
  const mockSkillTreeRepo = {
    getEffectsForUser: jest.fn<(...args: any[]) => Promise<any>>(),
  }
  const domain = new StreakDomain({
    skillTreeRepository: mockSkillTreeRepo as any,
    userRepository: mockUserRepo as any,
    streakMilestoneRepository: mockMilestoneRepo as any,
    userRewardRepository: mockUserRewardRepo as any,
    achievementsDomain: mockAchievementsDomain as any,
    returnBonusDomain: mockReturnBonusDomain as any,
  })
  const fakeTx = {} as any

  beforeEach(() => {
    jest.clearAllMocks()
    mockUserRepo.updateStreakInTx.mockResolvedValue(undefined)
    mockUserRewardRepo.upsertInTx.mockResolvedValue(undefined)
    mockUserRewardRepo.deleteLegacyDefaultStreakRewardInTx.mockResolvedValue(undefined)
    mockAchievementsDomain.track.mockResolvedValue([])
    mockSkillTreeRepo.getEffectsForUser.mockResolvedValue({ wakeTokens: 0 })
  })

  it('Réveil : verse ses jetons une fois par jour, en plus de la série', async () => {
    mockUserRepo.findByIdOrThrowInTx.mockResolvedValue({
      lastLoginAt: daysAgo(1), streakDays: 2, bestStreak: 2,
    })
    mockMilestoneRepo.findExactMilestoneForDay.mockResolvedValue(null)
    mockMilestoneRepo.findDefault.mockResolvedValue(null)
    mockSkillTreeRepo.getEffectsForUser.mockResolvedValue({ wakeTokens: 4 })
    const create = jest.fn<(...args: any[]) => Promise<any>>().mockResolvedValue({ id: 'rw-wake' })

    await domain.updateStreak('user-1', { reward: { create } } as any)

    expect(create).toHaveBeenCalledWith({
      data: { tokens: 4, labelFr: 'Réveil', labelEn: 'Wake-up' },
    })
    expect(mockUserRewardRepo.upsertInTx).toHaveBeenCalledWith(expect.anything(), {
      userId: 'user-1',
      rewardId: 'rw-wake',
      source: 'STREAK',
      sourceId: `wake:${new Date().toISOString().slice(0, 10)}`,
    })
  })

  it('grants exact milestone reward when day matches a milestone', async () => {
    mockUserRepo.findByIdOrThrowInTx.mockResolvedValue({
      lastLoginAt: null, streakDays: 0, bestStreak: 0,
    })
    const milestone = { id: 'ms-1', rewardId: 'rw-1', reward: { tokens: 5, dust: 8, xp: 15 } }
    mockMilestoneRepo.findExactMilestoneForDay.mockResolvedValue(milestone)

    await domain.updateStreak('user-1', fakeTx)

    expect(mockMilestoneRepo.findExactMilestoneForDay).toHaveBeenCalledWith(1)
    expect(mockMilestoneRepo.findDefault).not.toHaveBeenCalled()
    expect(mockUserRewardRepo.upsertInTx).toHaveBeenCalledWith(fakeTx, expect.objectContaining({
      rewardId: 'rw-1', source: 'STREAK', sourceId: 'ms-1',
    }))
  })

  it('grants default reward when day has no milestone', async () => {
    mockUserRepo.findByIdOrThrowInTx.mockResolvedValue({
      lastLoginAt: null, streakDays: 0, bestStreak: 0,
    })
    const defaultMilestone = { id: 'ms-0', rewardId: 'rw-0', reward: { tokens: 2, dust: 3, xp: 5 } }
    mockMilestoneRepo.findExactMilestoneForDay.mockResolvedValue(null)
    mockMilestoneRepo.findDefault.mockResolvedValue(defaultMilestone)

    await domain.updateStreak('user-1', fakeTx)

    expect(mockMilestoneRepo.findExactMilestoneForDay).toHaveBeenCalledWith(1)
    expect(mockMilestoneRepo.findDefault).toHaveBeenCalled()
    expect(mockUserRewardRepo.upsertInTx).toHaveBeenCalledWith(fakeTx, expect.objectContaining({
      rewardId: 'rw-0', source: 'STREAK', sourceId: 'ms-0',
    }))
  })

  it('skips reward grant when same-day login', async () => {
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    mockUserRepo.findByIdOrThrowInTx.mockResolvedValue({
      lastLoginAt: today, streakDays: 3, bestStreak: 3,
    })

    await domain.updateStreak('user-1', fakeTx)

    expect(mockMilestoneRepo.findExactMilestoneForDay).not.toHaveBeenCalled()
    expect(mockUserRewardRepo.upsertInTx).not.toHaveBeenCalled()
  })
})
