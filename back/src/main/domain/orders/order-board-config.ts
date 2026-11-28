import type { UserUpgradeEffects } from '../../types/domain/economy/economy.types'

type BoardConfig = {
  slots: number
  cooldownMinutes: number
  freeDismissPerDay: number
}

/** Config du tableau de commandes après les bonus de compétences. */
export function effectiveBoardConfig(
  cfg: BoardConfig,
  fx: Pick<
    UserUpgradeEffects,
    'orderSlots' | 'orderCooldownReduction' | 'orderFreeDismiss'
  >,
): BoardConfig {
  return {
    slots: cfg.slots + fx.orderSlots,
    cooldownMinutes: Math.max(
      0,
      cfg.cooldownMinutes - fx.orderCooldownReduction,
    ),
    freeDismissPerDay: cfg.freeDismissPerDay + fx.orderFreeDismiss,
  }
}
