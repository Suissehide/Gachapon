import { DEFAULTS } from '../../../infra/config/config.service'
import { MAX_PALIER } from '../../card-leveling/card-leveling.domain'
import { CARD_ROSTER, type RosterCard } from '../../content/card-roster'
import { cardSpell } from '../../content/spells/catalog'
import { describeSpell } from '../../content/spells/describe-spell'
import { setBonusesFromConfig } from '../../equipment/set-bonuses'
import { DEFAULT_BOARD } from './board'
import { DEFAULT_GRID_RULES } from './grid-rules'
import {
  type GridLogEntry,
  type GridSide,
  type GridUnit,
  simulateGridBattle,
} from './grid-simulator'
import { toGridUnit } from './grid-unit-builder'
import type { Cell } from './hex'

export type GridDebugEntrant = {
  /** Code de la carte, ex. "HUM-037". */
  code: string
  cell: Cell
  level: number
  boss?: boolean
}

export type GridDebugInput = {
  teamA: GridDebugEntrant[]
  teamB: GridDebugEntrant[]
  seed: string
}

/** Une unité telle qu'elle entre au combat, avec de quoi afficher son sort. */
export type GridDebugUnit = RosterCard & {
  id: string
  side: GridSide
  code: string
  cell: Cell
  level: number
  hp: number
  range: number
  boss: boolean
  spellCost: number
  startEnergy: number
  spell: {
    nameFr: string
    nameEn: string
    linesFr: string[]
    linesEn: string[]
  }
}

export type GridDebugResult = {
  units: GridDebugUnit[]
  won: GridSide | null
  durationMs: number
  log: GridLogEntry[]
}

// ponytail: PV de boss en dur, le temps que le contenu (chantier 5) définisse
// de vrais boss.
const BOSS_HP_MULT = 4
const SET_DEFS = setBonusesFromConfig(DEFAULTS)
const BASE_STATS = {
  critRate: DEFAULTS['combat.baseCritRate'],
  critDmg: DEFAULTS['combat.baseCritDmg'],
  armorPen: 0,
  lifesteal: 0,
}

function enter(entrant: GridDebugEntrant, id: string): GridUnit {
  if (!CARD_ROSTER[entrant.code]) {
    throw new Error(`Carte inconnue : ${entrant.code}`)
  }
  const unit = toGridUnit(
    {
      id,
      cell: entrant.cell,
      code: entrant.code,
      level: entrant.level,
      palier: Math.min(MAX_PALIER, Math.max(1, Math.ceil(entrant.level / 10))),
      finishes: [],
      pieces: [],
      setDefs: SET_DEFS,
      baseStats: BASE_STATS,
      spell: cardSpell(entrant.code).spell,
    },
    DEFAULT_GRID_RULES,
  )
  return entrant.boss
    ? { ...unit, boss: true, hp: unit.hp * BOSS_HP_MULT }
    : unit
}

function view(
  unit: GridUnit,
  side: GridSide,
  entrant: GridDebugEntrant,
): GridDebugUnit {
  const { nameFr, nameEn } = cardSpell(entrant.code)
  const spell = unit.spell
  return {
    ...(CARD_ROSTER[entrant.code] as RosterCard),
    id: unit.id,
    side,
    code: entrant.code,
    cell: unit.cell,
    level: entrant.level,
    hp: unit.hp,
    range: unit.range,
    boss: unit.boss === true,
    spellCost: spell?.cost ?? DEFAULT_GRID_RULES.spellCost,
    startEnergy: spell?.startEnergy ?? 0,
    spell: {
      nameFr,
      nameEn,
      linesFr: spell ? describeSpell(spell, 'fr') : [],
      linesEn: spell ? describeSpell(spell, 'en') : [],
    },
  }
}

/**
 * Un combat du moteur sur grille entre deux équipes de cartes nues (sans
 * équipement), pour l'écran de mise au point. Aucun mode de jeu ne passe ici.
 */
export function runGridDebugBattle(input: GridDebugInput): GridDebugResult {
  const teamA = input.teamA.map((e, i) => enter(e, `A${i}`))
  const teamB = input.teamB.map((e, i) => enter(e, `B${i}`))
  const result = simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA,
    teamB,
    seed: input.seed,
  })
  return {
    units: [
      ...teamA.map((u, i) => view(u, 'A', input.teamA[i] as GridDebugEntrant)),
      ...teamB.map((u, i) => view(u, 'B', input.teamB[i] as GridDebugEntrant)),
    ],
    ...result,
  }
}
