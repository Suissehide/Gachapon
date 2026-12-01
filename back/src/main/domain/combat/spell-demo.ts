import { type BoardView, boardView } from '../content/monsters/encounter-boards'
import { DEFAULT_BOARD } from './grid/board'
import {
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from './grid/grid-simulator'
import type { Cell } from './grid/hex'
import type { Spell } from './grid/spell'

export type SpellDemo = {
  teamA: GridUnit[]
  teamB: GridUnit[]
  log: GridLogEntry[]
  board: BoardView
  durationMs: number
}

/** Ce qu'on laisse voir après le lancement : les effets, pas la suite du combat. */
const AFTER_CAST_MS = 3000

const ENEMY_CELLS: readonly Cell[] = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 1, r: 1 },
]
const ALLY_CELLS: readonly Cell[] = [
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: -2, r: 1 },
]

const ALLY_SHAPES: ReadonlySet<string> = new Set([
  'LOWEST_ALLY',
  'ALL_ALLIES',
  'DEAD_ALLY',
])

/** Vrai si le sort soigne, protège ou relève quelqu'un d'autre que son lanceur. */
function concernsAllies(spell: Spell): boolean {
  return (
    ALLY_SHAPES.has(spell.shape.type) ||
    spell.effects.some(
      (e) =>
        e.to === 'LOWEST_ALLY' ||
        e.to === 'ALL_ALLIES' ||
        e.when?.if === 'ALLY_DEAD',
    )
  )
}

/** Vrai si le sort a besoin d'un allié tombé pour montrer son effet. */
function needsFallenAlly(spell: Spell): boolean {
  return (
    spell.shape.type === 'DEAD_ALLY' ||
    spell.effects.some((e) => e.when?.if === 'ALLY_DEAD')
  )
}

/** Une unité d'exercice : plantée sur sa case, sans sort. */
function prop(id: string, cell: Cell, hp: number, atk: number): GridUnit {
  return {
    id,
    cell,
    hp,
    atk,
    def: 0,
    spd: 100,
    critRate: 0,
    critDmg: 100,
    armorPen: 0,
    lifesteal: 0,
    range: 6,
    mobile: false,
    basicAttack: atk > 0,
    element: null,
  }
}

/**
 * Un sort montré seul : son lanceur face à trois mannequins, avec des alliés
 * si le sort les concerne. Le lanceur charge vite, lance une fois, et la
 * démo s'arrête quelques secondes après. Sans hasard utile : même carte, même
 * démo.
 */
export function simulateSpellDemo(caster: GridUnit): SpellDemo {
  const spell = caster.spell
  if (!spell) {
    throw new Error(`Pas de sort à montrer pour ${caster.id}`)
  }
  const same = (c: Cell) => c.q === caster.cell.q && c.r === caster.cell.r
  const allyCells = ALLY_CELLS.filter((c) => !same(c))
  const allies = concernsAllies(spell)
    ? [
        // Le premier tombe au premier coup quand le sort attend un allié mort.
        prop(
          'A1',
          allyCells[0] as Cell,
          needsFallenAlly(spell) ? 1 : caster.hp,
          0,
        ),
        prop('A2', allyCells[1] as Cell, caster.hp, 0),
      ]
    : []
  const teamA: GridUnit[] = [
    {
      ...caster,
      id: 'A0',
      spell: { ...spell, startEnergy: Math.round(spell.cost * 0.6) },
      energyPerSec: spell.cost / 5,
    },
    ...allies,
  ]
  // Des mannequins qui égratignent : un soin ou un vol de vie a quelque chose
  // à rendre, et leurs PV sont assez bas pour que la barre bouge.
  const teamB = ENEMY_CELLS.map((cell, i) =>
    prop(`B${i}`, cell, caster.atk * 40, Math.round(caster.hp * 0.06)),
  )
  const sim = simulateGridBattle({
    board: DEFAULT_BOARD,
    teamA,
    teamB,
    seed: `spell-demo:${spell.id}`,
  })
  const cast = sim.log.find((e) => e.type === 'CAST' && e.casterId === 'A0')
  const durationMs = cast ? cast.t + AFTER_CAST_MS : sim.durationMs
  return {
    teamA,
    teamB,
    log: sim.log.filter((e) => e.t <= durationMs),
    board: boardView(DEFAULT_BOARD),
    durationMs,
  }
}
