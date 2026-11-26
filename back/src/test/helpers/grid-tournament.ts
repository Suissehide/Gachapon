// Tournoi de mesure des sorts : chaque carte prend, dans une équipe de
// référence, le poste de son archétype, et affronte cette même équipe. Son
// taux de victoire dit ce que vaut son sort (et, hors `flatStats`, sa rareté).
// Cœur partagé par scripts/grid-tournament.ts et spell-balance.test.ts.

import { DEFAULT_BOARD } from '../../main/domain/combat/grid/board'
import { gridBaseStats } from '../../main/domain/combat/grid/grid-card-stats'
import {
  DEFAULT_GRID_RULES,
  type GridRules,
} from '../../main/domain/combat/grid/grid-rules'
import {
  type GridSide,
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import { toGridUnit } from '../../main/domain/combat/grid/grid-unit-builder'
import type { Spell } from '../../main/domain/combat/grid/spell'
import { CARD_ROSTER } from '../../main/domain/content/card-roster'
import { setBonusesFromConfig } from '../../main/domain/equipment/set-bonuses'
import type { CardArchetype } from '../../main/types/domain/combat/archetype.types'

export type Entrant = { code: string; spell: Spell }

export type TournamentOptions = {
  /** Combats par carte, moitié de chaque côté du plateau. */
  fights: number
  level: number
  palier: number
  /** Donne à la carte testée les stats d'une rare : mesure le sort seul. */
  flatStats?: boolean
  rules?: Partial<GridRules>
  seed: string
}

export type CardResult = {
  code: string
  /** Part des combats décidés que son équipe gagne. */
  winRate: number
  timeouts: number
  /** Lancements de son sort, tous combats confondus. */
  casts: number
  fights: number
}

const SET_DEFS = setBonusesFromConfig({
  'set.fureurCritDmgPct': 35,
  'set.affutCritRatePct': 25,
  'set.sangsueLifestealPct': 8,
  'set.perceeArmorPenPct': 20,
  'set.assautAtkPct': 16,
  'set.colosseHpPct': 12,
  'set.celeriteSpdPct': 8,
})
const BASE_STATS = { critRate: 5, critDmg: 150, armorPen: 0, lifesteal: 0 }

/** Les cinq postes, de l'avant vers l'arrière, côté A. */
const SLOTS: { archetype: CardArchetype; q: number; r: number; spell: Spell }[] =
  [
    {
      archetype: 'TANK',
      q: -1,
      r: 0,
      spell: {
        id: 'ref-tank',
        cost: 100,
        shape: { type: 'RING', radius: 1 },
        effects: [
          { type: 'STATUS', status: 'TAUNT', durationMs: 2000 },
          { type: 'SHIELD', defPct: 150, durationMs: 3000, to: 'SELF' },
        ],
      },
    },
    {
      archetype: 'FIGHTER',
      q: -1,
      r: 1,
      spell: {
        id: 'ref-fighter',
        cost: 100,
        shape: { type: 'TARGET_ADJACENT' },
        effects: [{ type: 'DAMAGE', atkPct: 125 }],
      },
    },
    {
      archetype: 'MAGE',
      q: -2,
      r: 0,
      spell: {
        id: 'ref-mage',
        cost: 100,
        shape: { type: 'CONE', length: 3 },
        effects: [{ type: 'DAMAGE', atkPct: 105 }],
      },
    },
    {
      archetype: 'RANGER',
      q: -3,
      r: 1,
      spell: {
        id: 'ref-ranger',
        cost: 100,
        shape: { type: 'LINE', length: 4 },
        effects: [{ type: 'DAMAGE', atkPct: 155 }],
      },
    },
    {
      archetype: 'SUPPORT',
      q: -2,
      r: 2,
      spell: {
        id: 'ref-support',
        cost: 100,
        shape: { type: 'LOWEST_ALLY' },
        effects: [{ type: 'HEAL', maxHpPct: 30 }],
      },
    },
  ]

/** Le poste que prend une carte : celui de son archétype, ou le plus proche. */
const SLOT_OF: Record<CardArchetype, number> = {
  TANK: 0,
  FIGHTER: 1,
  BALANCED: 1,
  MAGE: 2,
  RANGER: 3,
  ASSASSIN: 3,
  SUPPORT: 4,
}

const rareOf = (archetype: CardArchetype): string => {
  const found = Object.entries(CARD_ROSTER).find(
    ([, c]) => c.rarity === 'RARE' && c.archetype === archetype,
  )
  if (!found) {
    throw new Error(`Aucune rare ${archetype}`)
  }
  return found[0]
}

/** L'équipe de référence : une rare par poste, au sort simple. */
export const REFERENCE_TEAM: Entrant[] = SLOTS.map((slot) => ({
  code: rareOf(slot.archetype),
  spell: slot.spell,
}))

function unitOf(
  entrant: Entrant,
  slot: number,
  side: GridSide,
  options: TournamentOptions,
  flat: boolean,
): GridUnit {
  const rules = { ...DEFAULT_GRID_RULES, ...options.rules }
  const at = SLOTS[slot] as (typeof SLOTS)[number]
  const sign = side === 'A' ? 1 : -1
  const unit = toGridUnit(
    {
      id: `${side}${slot}`,
      cell: { q: sign * at.q, r: sign * at.r },
      code: entrant.code,
      level: options.level,
      palier: options.palier,
      finishes: [],
      pieces: [],
      setDefs: SET_DEFS,
      baseStats: BASE_STATS,
      spell: entrant.spell,
    },
    rules,
  )
  if (!flat) {
    return unit
  }
  const card = CARD_ROSTER[entrant.code]
  if (!card) {
    return unit
  }
  const own = gridBaseStats(card.rarity, card.archetype)
  const rare = gridBaseStats('RARE', card.archetype)
  return {
    ...unit,
    hp: Math.round((unit.hp * rare.hp) / own.hp),
    atk: Math.round((unit.atk * rare.atk) / own.atk),
    def: Math.round((unit.def * rare.def) / own.def),
  }
}

const team = (
  entrants: Entrant[],
  side: GridSide,
  options: TournamentOptions,
  tested = -1,
): GridUnit[] =>
  entrants.map((entrant, slot) =>
    unitOf(entrant, slot, side, options, options.flatStats === true && slot === tested),
  )

type Fight = { won: GridSide | null; durationMs: number; casts: number }

function fight(
  entrant: Entrant | null,
  side: GridSide,
  options: TournamentOptions,
  seed: string,
): Fight {
  const card = entrant ? CARD_ROSTER[entrant.code] : undefined
  const slot = card ? SLOT_OF[card.archetype] : -1
  const mine = REFERENCE_TEAM.map((ref, i) =>
    i === slot && entrant ? entrant : ref,
  )
  const other: GridSide = side === 'A' ? 'B' : 'A'
  const units = {
    [side]: team(mine, side, options, slot),
    [other]: team(REFERENCE_TEAM, other, options),
  } as Record<GridSide, GridUnit[]>
  const result = simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA: units.A,
    teamB: units.B,
    seed,
    ...(options.rules && { rules: options.rules }),
  })
  const id = `${side}${slot}`
  return {
    won: result.won,
    durationMs: result.durationMs,
    casts: result.log.filter((e) => e.type === 'CAST' && e.casterId === id)
      .length,
  }
}

const median = (values: number[]): number =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0

export function runTournament(
  entrants: Entrant[],
  options: TournamentOptions,
): { cards: CardResult[]; medianDurationMs: number; mirrorWinRate: number } {
  const durations: number[] = []
  const cards = entrants.map((entrant): CardResult => {
    let wins = 0
    let timeouts = 0
    let casts = 0
    for (let i = 0; i < options.fights; i++) {
      const side: GridSide = i % 2 === 0 ? 'A' : 'B'
      const f = fight(entrant, side, options, `${options.seed}-${entrant.code}-${i}`)
      durations.push(f.durationMs)
      casts += f.casts
      timeouts += f.won === null ? 1 : 0
      wins += f.won === side ? 1 : 0
    }
    const decided = options.fights - timeouts
    return {
      code: entrant.code,
      winRate: decided > 0 ? wins / decided : 0.5,
      timeouts,
      casts,
      fights: options.fights,
    }
  })
  let mirrorWins = 0
  let mirrorDecided = 0
  for (let i = 0; i < options.fights; i++) {
    const { won } = fight(null, 'A', options, `${options.seed}-miroir-${i}`)
    mirrorDecided += won ? 1 : 0
    mirrorWins += won === 'A' ? 1 : 0
  }
  return {
    cards,
    medianDurationMs: median(durations),
    mirrorWinRate: mirrorDecided > 0 ? mirrorWins / mirrorDecided : 0.5,
  }
}
