import type { CardArchetype, CardElement } from '../constants/card.constant.ts'
import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
import type { PowerStats } from '../utils/cardStats.ts'
import { fetchWithAuth } from './fetchWithAuth.ts'

export type TeamUnit = {
  userCardId: string
  /** Case de la carte sur le plateau, en coordonnées du moteur. */
  cell: { q: number; r: number }
  cardId: string
  cardName: string
  cardImageUrl: string | null
  element: string | null
  rarity: 'COMMON' | 'UNCOMMON' | 'RARE' | 'EPIC' | 'LEGENDARY'
  variant: 'NORMAL' | 'BRILLIANT' | 'HOLOGRAPHIC'
  level: number
  palier: number
  archetype: CardArchetype
  stats: PowerStats
}

export type CombatTeamView = { team: TeamUnit[]; inherited: boolean }

export type DummySpec = {
  element: CardElement | null
  def: number
  /** 0 = il encaisse sans riposter. */
  atk: number
}

export type DummyBattleResult = GridBattleBase & {
  damageByDummy: number[]
}

export type CombatPointsView = {
  combatPoints: number
  maxStock: number
  regenSeconds: number
  battleCost: number
  sweepCost: number
  nextCombatPointAt: string | null
}

// ── Combat sur grille ───────────────────────────────────────────────────────

/** Le sort d'une carte, décrit aux chiffres d'un palier. */
export type CardSpellView = {
  nameFr: string
  nameEn: string
  cost: number
  startEnergy: number
  linesFr: string[]
  linesEn: string[]
  /** Nature de chaque ligne, pour son icône. */
  kinds?: string[]
}

/** Case en coordonnées axiales, celles du moteur. */
export type GridCell = { q: number; r: number }
/** Une unité telle que le moteur la joue, avec ses champs d'affichage. */
export type GridUnit = {
  id: string
  cell: GridCell
  hp: number
  atk: number
  def: number
  spd: number
  critRate: number
  critDmg: number
  armorPen: number
  lifesteal: number
  range: number
  mobile: boolean
  element: string | null
  /** La fiche du sort ; l'écran n'en lit que la jauge. */
  spell?: { id: string; cost: number; startEnergy?: number }
  basicAttack?: boolean
  energyPerSec?: number
  openingLeap?: boolean
  boss?: boolean
  name?: string
  /** Nom du sort, quand l'appelant le connaît : montré à l'annonce. */
  spellName?: string
  /** Ce que fait le sort, dans la langue du joueur : à la préparation seulement. */
  spellLines?: string[]
  spellKinds?: string[]
  imageUrl?: string | null
  rarity?: string | null
  variant?: string | null
  level?: number | null
  archetype?: CardArchetype | null
}

type GridHit = {
  targetId: string
  damage: number
  /** Présent seulement s'il diffère de 1. */
  elementMult?: number
  absorbed?: number
  healed?: number
  /** PV de la cible après le coup. */
  targetHp: number
  targetEnergy?: number
}
/** Le journal du moteur de grille, tel que le serveur l'émet. */
export type GridLogEntry = { t: number } & (
  | {
      type: 'MOVE'
      unitId: string
      from: GridCell
      to: GridCell
      durationMs: number
    }
  | {
      type: 'DISPLACE'
      unitId: string
      from: GridCell
      to: GridCell
      kind: 'PUSH' | 'PULL' | 'LEAP' | 'SWAP'
      durationMs: number
    }
  | ({
      type: 'ATTACK'
      attackerId: string
      crit: boolean
      /** Riposte : hors de l'horloge d'attaque de l'attaquant. */
      counter?: true
      attackerEnergy?: number
    } & GridHit)
  | ({
      type: 'DAMAGE'
      sourceId: string
      kind: 'SPELL' | 'DOT' | 'REFLECT' | 'EXECUTE' | 'BOMB'
      crit?: true
    } & GridHit)
  | {
      type: 'CAST'
      casterId: string
      spellId: string
      targetIds: string[]
      targetId?: string
      /** Cases couvertes, pour les formes de zone. */
      cells?: GridCell[]
      durationMs: number
    }
  | {
      type: 'ENERGY'
      sourceId: string
      targetId: string
      delta: number
      targetEnergy: number
    }
  | {
      type: 'HEAL'
      sourceId: string
      targetId: string
      healed: number
      targetHp: number
    }
  | {
      type: 'STATUS'
      sourceId: string
      targetId: string
      status: string
      pct?: number
      /** Montant du bouclier, ou dégât par tick. */
      amount?: number
      durationMs: number
      replacedOldest?: true
      resisted?: 'IMMUNITY' | 'CONTROL'
    }
  | { type: 'STATUS_END'; targetId: string; status: string }
  | { type: 'SUMMON'; casterId: string; unit: GridUnit; cell: GridCell }
  | {
      type: 'REVIVE'
      casterId: string
      targetId: string
      cell: GridCell
      hp: number
    }
  | { type: 'DEATH'; unitId: string }
  | { type: 'TIMEOUT' }
  | { type: 'WIN'; side: 'A' | 'B' }
)
/**
 * Le plateau d'un combat. Un rejeu gardé d'avant les silhouettes ne porte que
 * `id` et `obstacles` : il se lit sur l'hexagone de rayon 3, en prairie.
 */
export type GridBoard = {
  id: string
  /** Décor : voir `boardThemes.ts`. */
  theme?: string
  /** Cases praticables. */
  cells?: GridCell[]
  obstacles: GridCell[]
  /** Cases laissées sans terre : un lac, un bras d'eau. */
  holes?: GridCell[]
  deployA?: GridCell[]
  deployB?: GridCell[]
}
/** Avant le combat : le plateau et les deux équipes posées. */
export type BattlePrepView = {
  board: GridBoard
  teamA: GridUnit[]
  teamB: GridUnit[]
}
/** Ce que toute réponse de combat porte pour être rejouée. */
export type GridBattleBase = {
  /** Absent d'un rejeu gardé d'avant les plateaux : il se lit en plaine. */
  board?: GridBoard
  durationMs: number
  log: GridLogEntry[]
  teamA: GridUnit[]
  teamB: GridUnit[]
}
export const CombatApi = {
  getBoards: async (): Promise<{ boards: GridBoard[] }> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/boards`)
    if (!res.ok) {
      throw new Error(`GET /combat/boards: ${res.status}`)
    }
    return res.json()
  },
  getPoints: async (): Promise<CombatPointsView> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/points`)
    if (!res.ok) {
      handleHttpError(
        res,
        {},
        i18n.t('combat:apiTitles.operations.loadCombatPoints'),
      )
    }
    return res.json()
  },

  /** `path` : la route de préparation du mode, ex. `/tower/FIRE/3/prep`. */
  getPrep: async (path: string): Promise<BattlePrepView> => {
    const res = await fetchWithAuth(`${apiUrl}${path}`)
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.battle'))
    }
    return res.json()
  },

  getTeam: async (key: string): Promise<CombatTeamView> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/teams/${encodeURIComponent(key)}`,
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.operations.loadTeam'))
    }
    return res.json()
  },

  getAllTeams: async (): Promise<{ teams: Record<string, CombatTeamView> }> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/teams`)
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.operations.loadTeams'))
    }
    return res.json()
  },

  setTeam: async (
    key: string,
    team: { userCardIds: string[]; cells?: GridCell[] },
  ): Promise<CombatTeamView> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/teams/${encodeURIComponent(key)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(team),
      },
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:toasts.setTeamErrorTitle'))
    }
    return res.json()
  },

  clearTeam: async (key: string): Promise<void> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/teams/${encodeURIComponent(key)}`,
      { method: 'DELETE' },
    )
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:toasts.clearTeamErrorTitle'))
    }
  },

  fightDummy: async (dummies: DummySpec[]): Promise<DummyBattleResult> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/dummy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dummies }),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.battle'))
    }
    return res.json()
  },

  /** Une carte qui lance son sort une fois sur des mannequins. */
  spellDemo: async (
    code: string,
    palier: number,
    level: number,
  ): Promise<GridBattleBase> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/spells/${encodeURIComponent(code)}/demo?palier=${palier}&level=${level}`,
    )
    if (!res.ok) {
      throw new Error(String(res.status))
    }
    return res.json()
  },
  cardSpell: async (code: string, palier: number): Promise<CardSpellView> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/spells/${encodeURIComponent(code)}?palier=${palier}`,
    )
    if (!res.ok) {
      throw new Error(String(res.status))
    }
    return res.json()
  },
}
