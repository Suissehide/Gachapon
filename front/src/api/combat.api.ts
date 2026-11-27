import type { CardArchetype, CardElement } from '../constants/card.constant.ts'
import { apiUrl } from '../constants/config.constant.ts'
import i18n from '../i18n/index.ts'
import { handleHttpError } from '../libs/httpErrorHandler.ts'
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
  passiveKey: string | null
  passiveLabel: string | null
  archetype: CardArchetype
  ultimateLabel: string
  ultimateDescription: string
  stats: { hp: number; atk: number; def: number; spd: number }
}

export type CombatTeamView = { team: TeamUnit[]; inherited: boolean }

export type AttackPattern =
  | 'BASIC'
  | 'AOE_3'
  | 'MULTI_2'
  | 'MONO_AMPLIFIED'
  | 'MONO_DOUBLE'

export type SimulatorUnit = {
  id: string
  name?: string
  imageUrl?: string | null
  /** Card rarity for ally units (ennemis = undefined → rose placeholder). */
  rarity?: string | null
  variant?: string | null
  setName?: string | null
  level?: number | null
  hp: number
  atk: number
  def: number
  spd: number
  attackPattern: AttackPattern
  passiveKey: string | null
  /** Élément du domaine (FIRE/WATER/NATURE/EARTH/LIGHT/DARK) ; null = neutre. */
  element?: string | null
  /** Archétype (alliés) : porte l'ultime ; absent pour les ennemis. */
  archetype?: CardArchetype | null
  palier: number
}

export type UnitStatus = {
  key:
    | 'BURN'
    | 'POISON'
    | 'STUN'
    | 'WEAKEN'
    | 'SUNDER'
    | 'SHIELD'
    | 'HUNTED'
    | 'EMPOWER'
    | 'FORTIFY'
    | 'BANNER'
    | 'FURY'
    | 'ULTIMATE'
  turns?: number
  value?: number
}

export type BattleLogEntry = Record<string, unknown> & { type: string }

export type DebugBattleResult = {
  won: 'A' | 'B' | null
  log: BattleLogEntry[]
  turns: number
}

export type DummySpec = {
  element: CardElement | null
  def: number
  /** 0 = il encaisse sans riposter. */
  atk: number
  attackPattern: AttackPattern
}

export type DummyBattleResult = {
  teamA: SimulatorUnit[]
  teamB: SimulatorUnit[]
  log: BattleLogEntry[]
  damageByDummy: number[]
  turns: number
}

export type CombatPointsView = {
  combatPoints: number
  maxStock: number
  regenSeconds: number
  battleCost: number
  sweepCost: number
  nextCombatPointAt: string | null
}

// ── Combat sur grille (moteur v2, écran de mise au point) ───────────────────

/** Le sort d'une carte, décrit aux chiffres d'un palier. */
export type CardSpellView = {
  nameFr: string
  nameEn: string
  cost: number
  startEnergy: number
  linesFr: string[]
  linesEn: string[]
}

/** Case en coordonnées axiales, celles du moteur. */
export type GridCell = { q: number; r: number }
export type GridDebugEntrant = {
  code: string
  cell: GridCell
  level: number
  boss?: boolean
}
export type GridDebugUnit = {
  id: string
  side: 'A' | 'B'
  code: string
  cell: GridCell
  level: number
  hp: number
  range: number
  boss: boolean
  rarity: string
  archetype: CardArchetype
  element: CardElement
  spellCost: number
  startEnergy: number
  spell: {
    nameFr: string
    nameEn: string
    linesFr: string[]
    linesEn: string[]
  }
}
type GridHit = {
  targetId: string
  damage: number
  crit?: boolean
  absorbed?: number
  healed?: number
  targetHp: number
  targetEnergy?: number
}
/** Le journal du moteur, réduit aux champs que l'écran lit. */
export type GridLogEntry = { t: number } & (
  | { type: 'MOVE'; unitId: string; to: GridCell }
  | {
      type: 'DISPLACE'
      unitId: string
      to: GridCell
      kind: 'PUSH' | 'PULL' | 'LEAP' | 'SWAP'
    }
  | ({ type: 'ATTACK'; attackerId: string; attackerEnergy?: number } & GridHit)
  | ({ type: 'DAMAGE'; sourceId: string; kind: string } & GridHit)
  | {
      type: 'CAST'
      casterId: string
      targetIds: string[]
      /** Cases couvertes, pour les formes de zone. */
      cells?: GridCell[]
    }
  | { type: 'ENERGY'; targetId: string; targetEnergy: number }
  | { type: 'HEAL'; targetId: string; healed: number; targetHp: number }
  | {
      type: 'STATUS'
      targetId: string
      status: string
      amount?: number
      durationMs: number
      resisted?: string
    }
  | { type: 'STATUS_END'; targetId: string; status: string }
  | {
      type: 'SUMMON'
      cell: GridCell
      unit: {
        id: string
        hp: number
        range: number
        mobile: boolean
        element: CardElement | null
      }
    }
  | { type: 'REVIVE'; targetId: string; cell: GridCell; hp: number }
  | { type: 'DEATH'; unitId: string }
  | { type: 'TIMEOUT' }
  | { type: 'WIN'; side: 'A' | 'B' }
)
export type GridDebugResult = {
  units: GridDebugUnit[]
  won: 'A' | 'B' | null
  durationMs: number
  log: GridLogEntry[]
}

export const CombatApi = {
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
    userCardIds: string[],
  ): Promise<CombatTeamView> => {
    const res = await fetchWithAuth(
      `${apiUrl}/combat/teams/${encodeURIComponent(key)}`,
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userCardIds }),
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

  debugBattle: async (input: {
    teamA: SimulatorUnit[]
    teamB: SimulatorUnit[]
    seed: string
    timeoutTurns?: number
  }): Promise<DebugBattleResult> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/debug/battle`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.operations.simulate'))
    }
    return res.json()
  },

  gridDebugBattle: async (input: {
    teamA: GridDebugEntrant[]
    teamB: GridDebugEntrant[]
    seed: string
  }): Promise<GridDebugResult> => {
    const res = await fetchWithAuth(`${apiUrl}/combat/grid/debug`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    })
    if (!res.ok) {
      handleHttpError(res, {}, i18n.t('combat:apiTitles.operations.simulate'))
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
