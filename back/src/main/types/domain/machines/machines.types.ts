/** Période de vente annuelle, bornes incluses, en UTC (`MM-JJ`). */
export type MachineSeason = { from: string; to: string }

/** Comment une machine s'obtient. Tout sauf SHOP se débloque tout seul. */
export type MachineUnlock =
  | { kind: 'SHOP'; season?: MachineSeason }
  | { kind: 'CARDS'; count: number }
  | { kind: 'CHAPTER'; chapter: number }
  | { kind: 'PRESTIGE'; rank: number }

export type MachineDefinition = {
  /** Identifiant de la machine côté front (`machineRegistry.ts`). */
  code: string
  nameFr: string
  nameEn: string
  hintFr: string
  hintEn: string
  unlock: MachineUnlock
}

/** Ce que les règles de déblocage lisent de la progression d'un joueur. */
export type MachineFacts = {
  /** Cartes différentes possédées. */
  cards: number
  /** Chapitres de campagne battus en entier. */
  chaptersCleared: number
  prestigeRank: number
}

export type MachineProgress = { current: number; target: number }

export type OwnedMachine = { code: string; seenAt: Date | null }

export type MachineView = {
  code: string
  name: string
  hint: string
  source: 'SHOP' | 'UNLOCK'
  /** En vente en ce moment : faux hors saison, et pour ce qui ne se vend pas. */
  onSale: boolean
  owned: boolean
  isNew: boolean
  /** `null` : rien à compter (boutique, ou déjà possédée). */
  progress: MachineProgress | null
}

export type MachinesState = {
  /** `null` : machine de base. */
  selected: string | null
  machines: MachineView[]
}
