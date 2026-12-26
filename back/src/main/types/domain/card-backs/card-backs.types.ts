import type { TowerElement } from '../../../domain/tower/tower-slots'

/** Comment un dos s'obtient. Tout sauf SHOP et RESERVE se débloque tout seul. */
export type CardBackUnlock =
  | { kind: 'SHOP' }
  | { kind: 'TOWER'; element: TowerElement; floor: number }
  | { kind: 'ALL_TOWERS'; floor: number }
  | { kind: 'LEGENDARIES'; count: number }
  | { kind: 'HOLO_LEGENDARY' }
  | { kind: 'RAID' }
  | { kind: 'RAID_WINS'; count: number }
  | { kind: 'PRESTIGE'; rank: number }
  | { kind: 'STREAK'; days: number }
  | { kind: 'ORDERS'; count: number }
  | { kind: 'ASTRAL_PULL' }
  | { kind: 'FAMILY'; family: string }
  | { kind: 'ALL_CARDS' }
  | { kind: 'CHAPTER'; chapter: number }
  | { kind: 'FLAWLESS_WEEKS'; count: number }
  | { kind: 'PULLS'; count: number }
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
  /** Possède une légendaire en finition holographique. */
  holoLegendary: boolean
  /** Boss de raid vaincus en ayant porté au moins une attaque. */
  raidWins: number
  prestigeRank: number
  bestStreak: number
  ordersDelivered: number
  astralPulled: boolean
  /** Cartes possédées et disponibles par famille. */
  families: Record<string, { owned: number; total: number }>
  /** Cartes possédées et disponibles, toutes familles confondues. */
  cards: { owned: number; total: number }
  chaptersCleared: number
  /** Défis de la semaine remportés sans perte. */
  flawlessWeeks: number
  pulls: number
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
  /** `null` : dos de base. */
  selected: string | null
  backs: CardBackView[]
}
