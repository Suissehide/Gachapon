import type { TowerElement } from '../../../domain/tower/tower-slots'

/** Comment un dos s'obtient. Tout sauf SHOP et RESERVE se débloque tout seul. */
export type CardBackUnlock =
  | { kind: 'SHOP' }
  | { kind: 'TOWER'; element: TowerElement; floor: number }
  | { kind: 'ALL_TOWERS'; floor: number }
  | { kind: 'LEGENDARIES'; count: number }
  | { kind: 'RAID' }
  | { kind: 'PRESTIGE'; rank: number }
  | { kind: 'STREAK'; days: number }
  | { kind: 'ORDERS'; count: number }
  | { kind: 'ASTRAL_PULL' }
  | { kind: 'FAMILY'; family: string }
  | { kind: 'RESERVE' }

export type CardBackDefinition = {
  code: string
  nameFr: string
  nameEn: string
  hintFr: string
  hintEn: string
  unlock: CardBackUnlock
}

/** Ce que les règles de déblocage lisent de la progression d'un joueur. */
export type CardBackFacts = {
  /** Meilleur étage battu par tour. */
  towerFloors: Partial<Record<TowerElement, number>>
  legendaries: number
  raidWon: boolean
  prestigeRank: number
  bestStreak: number
  ordersDelivered: number
  astralPulled: boolean
  /** Cartes possédées et disponibles par famille. */
  families: Record<string, { owned: number; total: number }>
}

export type CardBackProgress = { current: number; target: number }

export type OwnedCardBack = { code: string; seenAt: Date | null }

export type CardBackView = {
  code: string
  name: string
  hint: string
  source: 'SHOP' | 'UNLOCK' | 'RESERVE'
  owned: boolean
  isNew: boolean
  /** `null` : rien à compter (boutique, réserve, ou déjà possédé). */
  progress: CardBackProgress | null
}

export type CardBacksState = {
  /** `null` : dos classique. */
  selected: string | null
  backs: CardBackView[]
}
