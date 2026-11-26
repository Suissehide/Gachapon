import {
  prestigeBlocker,
  prestigePoints,
} from '../../main/domain/prestige/prestige-rules'

const ok = {
  level: 100,
  levelCap: 100,
  campaign: { highestChapter: 20, highestIndex: 10 },
  activeDuels: 0,
  activeBets: 0,
  pendingRewards: 0,
}

describe('prestigeBlocker', () => {
  it('éligible au niveau max avec 20-10 battue', () =>
    expect(prestigeBlocker(ok)).toBeNull())
  it('niveau 99 → LEVEL', () =>
    expect(prestigeBlocker({ ...ok, level: 99 })).toBe('LEVEL'))
  it('20-9 → CAMPAIGN', () =>
    expect(
      prestigeBlocker({
        ...ok,
        campaign: { highestChapter: 20, highestIndex: 9 },
      }),
    ).toBe('CAMPAIGN'))
  it('sans progression → CAMPAIGN', () =>
    expect(prestigeBlocker({ ...ok, campaign: null })).toBe('CAMPAIGN'))
  it('duel actif → DUEL', () =>
    expect(prestigeBlocker({ ...ok, activeDuels: 1 })).toBe('DUEL'))
  it('pari actif → BET', () =>
    expect(prestigeBlocker({ ...ok, activeBets: 1 })).toBe('BET'))
  it('récompense en attente → PENDING_REWARDS', () =>
    expect(prestigeBlocker({ ...ok, pendingRewards: 1 })).toBe(
      'PENDING_REWARDS',
    ))
  it('ordre : LEVEL avant les autres', () =>
    expect(
      prestigeBlocker({ ...ok, level: 1, activeDuels: 1, pendingRewards: 2 }),
    ).toBe('LEVEL'))
})

describe('prestigePoints', () => {
  it('rang × pointsPerRank', () => {
    expect(prestigePoints(0, 15)).toBe(0)
    expect(prestigePoints(3, 15)).toBe(45)
  })
})
