import Boom from '@hapi/boom'

import { errorMessage } from '../../infra/i18n/error-messages'
import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'

export type Feature = 'orders' | 'alchemy' | 'wanderer'

type UnlockEffects = Pick<
  UserUpgradeEffects,
  'unlockOrders' | 'unlockAlchemy' | 'unlockWanderer'
>

const EFFECT_BY_FEATURE = {
  orders: 'unlockOrders',
  alchemy: 'unlockAlchemy',
  wanderer: 'unlockWanderer',
} as const satisfies Record<Feature, keyof UnlockEffects>

export function isFeatureUnlocked(
  effects: UnlockEffects,
  feature: Feature,
): boolean {
  return effects[EFFECT_BY_FEATURE[feature]] > 0
}

export function assertFeatureUnlocked(
  effects: UnlockEffects,
  feature: Feature,
): void {
  if (!isFeatureUnlocked(effects, feature)) {
    throw Boom.forbidden(errorMessage('skills.featureLocked'))
  }
}
