import { describe, expect, it } from '@jest/globals'

import type { AchievementEventKind } from '../../main/domain/achievements/events.types'
import {
  questFeature,
  weeklyQuestsForUser,
} from '../../main/domain/quests/quest-eligibility'
import { pickWeeklyQuests } from '../../main/domain/quests/quest-matching'

const q = (key: string, event: AchievementEventKind) => ({
  key,
  criterion: { event },
})
const pool = [
  q('weekly_orders_10', 'ORDER_DELIVERED'),
  q('weekly_alchemy_5', 'ALCHEMY_TRANSMUTED'),
  q('weekly_wanderer_3', 'WANDERER_DEFEATED'),
  q('weekly_a', 'PULL_COMPLETED'),
  q('weekly_b', 'STAGE_CLEARED'),
  q('weekly_c', 'CARD_LEVELED'),
  q('weekly_d', 'GOLD_SPENT'),
]

// Premier lundi dont le tirage commun contient weekly_orders_10.
const periodKey =
  Array.from({ length: 60 }, (_, i) =>
    new Date(Date.UTC(2026, 10, 30 + 7 * i)).toISOString().slice(0, 10),
  ).find((k) =>
    pickWeeklyQuests(pool, k, 3).some((x) => x.key === 'weekly_orders_10'),
  ) ?? ''

describe('quêtes éligibles', () => {
  it('associe les événements aux fonctionnalités', () => {
    expect(questFeature('ORDER_DELIVERED')).toBe('orders')
    expect(questFeature('ALCHEMY_TRANSMUTED')).toBe('alchemy')
    expect(questFeature('WANDERER_DEFEATED')).toBe('wanderer')
    expect(questFeature('PULL_COMPLETED')).toBeNull()
  })

  it('le joueur verrouillé reçoit une quête de remplacement, les autres le tirage commun', () => {
    const common = pickWeeklyQuests(pool, periodKey, 3)
    expect(common.some((x) => x.key === 'weekly_orders_10')).toBe(true)
    const all = () => true
    expect(weeklyQuestsForUser(pool, periodKey, all).map((x) => x.key)).toEqual(
      common.map((x) => x.key),
    )
    const locked = weeklyQuestsForUser(pool, periodKey, (f) => f !== 'orders')
    expect(locked).toHaveLength(3)
    expect(
      locked.some((x) => questFeature(x.criterion.event) === 'orders'),
    ).toBe(false)
  })

  it('tirage figé : déverrouiller en cours de semaine ne change pas les 3 quêtes', () => {
    const locked = weeklyQuestsForUser(pool, periodKey, (f) => f !== 'orders')
    const frozen = new Set(locked.map((x) => x.key))
    const afterUnlock = weeklyQuestsForUser(
      pool,
      periodKey,
      () => true,
      3,
      frozen,
    )
    expect(afterUnlock.map((x) => x.key)).toEqual(locked.map((x) => x.key))
    // Et l'inverse : une quête figée qui se reverrouille reste dans le tirage.
    const common = weeklyQuestsForUser(pool, periodKey, () => true)
    const relocked = weeklyQuestsForUser(
      pool,
      periodKey,
      (f) => f !== 'orders',
      3,
      new Set(common.map((x) => x.key)),
    )
    expect(relocked.map((x) => x.key)).toEqual(common.map((x) => x.key))
  })
})
