import { describe, expect, it } from '@jest/globals'

import { hexBoard } from '../../main/domain/combat/grid/board'
import type { Spell } from '../../main/domain/combat/grid/spell'
import {
  type GridBattleInput,
  type GridLogEntry,
  type GridUnit,
  simulateGridBattle,
} from '../../main/domain/combat/grid/grid-simulator'
import {
  type Cell,
  cellKey,
  hexDistance,
  sameCell,
} from '../../main/domain/combat/grid/hex'
import { battle, dummy, ofType, unit } from './grid-fixtures'
import {
  CARD_BRICK_SPELLS as C,
  EXAMPLE_SPELLS as S,
} from './grid-spell-examples'

const TEAM_A: GridUnit[] = [
  unit('A0', -1, 0, { hp: 1700, atk: 70 }),
  unit('A1', -1, 1, { hp: 1150, atk: 125 }),
  unit('A2', -2, 0, { hp: 700, atk: 140, range: 3 }),
  unit('A3', -3, 1, { hp: 750, atk: 125, range: 4 }),
  unit('A4', -2, 2, { hp: 850, atk: 60, range: 3 }),
].map((u) => ({ ...u, critRate: 20 }))

/** Le miroir de l'équipe A par symétrie centrale. */
const TEAM_B: GridUnit[] = TEAM_A.map((u) => ({
  ...u,
  id: u.id.replace('A', 'B'),
  cell: { q: -u.cell.q, r: -u.cell.r },
}))

const mirror = (seed: string) => battle(TEAM_A, TEAM_B, { seed })

type Entry<T extends GridLogEntry['type']> = Extract<GridLogEntry, { type: T }>

/** Rejoue un journal et vérifie qu'aucune règle du combat n'est violée. */
function checkInvariants(input: GridBattleInput): void {
  const result = simulateGridBattle(input)
  const cells = new Set(input.board.cells.map(cellKey))
  const units = [...input.teamA, ...input.teamB]
  const byId = new Map(units.map((u) => [u.id, u]))
  const at = new Map<string, Cell>(units.map((u) => [u.id, u.cell]))
  const dead = new Set<string>()
  /** Fin du contrôle en cours de chaque unité. */
  const controlled = new Map<string, number>()
  /** Fin du dernier souffle en cours de chaque unité. */
  const enduring = new Map<string, number>()
  const revived = new Set<string>()
  /** L'invocation vivante de chaque lanceur. */
  const summonOf = new Map<string, string>()
  let last = 0

  const acts = (id: string, t: number) => {
    expect(dead.has(id)).toBe(false)
    expect(t).toBeGreaterThanOrEqual(controlled.get(id) ?? 0)
  }
  const relocate = (id: string, from: Cell, to: Cell) => {
    expect(sameCell(at.get(id) as Cell, from)).toBe(true)
    expect(cells.has(cellKey(to))).toBe(true)
    at.set(id, to)
  }
  const hp = (id: string, value: number) => {
    expect(dead.has(id)).toBe(false)
    expect(value).toBeGreaterThanOrEqual(0)
    expect(value).toBeLessThanOrEqual(byId.get(id)?.hp ?? 0)
  }
  const energy = (id: string, value: number | undefined) => {
    if (value !== undefined) {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThanOrEqual(byId.get(id)?.spell?.cost ?? -1)
    }
  }
  const onAttack = (e: Entry<'ATTACK'>) => {
    acts(e.attackerId, e.t)
    const distance = hexDistance(
      at.get(e.attackerId) as Cell,
      at.get(e.targetId) as Cell,
    )
    expect(distance).toBeLessThanOrEqual(byId.get(e.attackerId)?.range ?? 0)
    hp(e.targetId, e.targetHp)
    energy(e.attackerId, e.attackerEnergy)
    energy(e.targetId, e.targetEnergy)
  }
  const onStatus = (e: Entry<'STATUS'>) => {
    expect(dead.has(e.targetId)).toBe(false)
    if (e.resisted) {
      return
    }
    // Un bonus volé arrive avec la durée qu'il lui restait, parfois infime.
    expect(e.durationMs).toBeGreaterThan(0)
    if (e.status === 'STUN' || e.status === 'FREEZE') {
      controlled.set(e.targetId, e.t + e.durationMs)
    }
    if (e.status === 'ENDURE') {
      enduring.set(e.targetId, e.t + e.durationMs)
    }
  }
  const onSummon = (e: Entry<'SUMMON'>) => {
    acts(e.casterId, e.t)
    expect(cells.has(cellKey(e.cell))).toBe(true)
    const previous = summonOf.get(e.casterId)
    expect(previous === undefined || dead.has(previous)).toBe(true)
    summonOf.set(e.casterId, e.unit.id)
    expect(byId.has(e.unit.id)).toBe(false)
    units.push(e.unit)
    byId.set(e.unit.id, e.unit)
    at.set(e.unit.id, e.cell)
  }
  const onRevive = (e: Entry<'REVIVE'>) => {
    acts(e.casterId, e.t)
    expect(dead.has(e.targetId)).toBe(true)
    expect(revived.has(e.targetId)).toBe(false)
    expect(e.targetId.includes('+')).toBe(false)
    revived.add(e.targetId)
    dead.delete(e.targetId)
    controlled.delete(e.targetId)
    enduring.delete(e.targetId)
    expect(cells.has(cellKey(e.cell))).toBe(true)
    at.set(e.targetId, e.cell)
    expect(e.hp).toBeGreaterThan(0)
    hp(e.targetId, e.hp)
  }
  const handlers: {
    [T in GridLogEntry['type']]?: (e: Entry<T>) => void
  } = {
    MOVE: (e) => {
      acts(e.unitId, e.t)
      expect(hexDistance(e.from, e.to)).toBe(1)
      relocate(e.unitId, e.from, e.to)
    },
    ATTACK: onAttack,
    CAST: (e) => acts(e.casterId, e.t),
    DAMAGE: (e) => {
      hp(e.targetId, e.targetHp)
      energy(e.targetId, e.targetEnergy)
    },
    HEAL: (e) => hp(e.targetId, e.targetHp),
    STATUS: onStatus,
    STATUS_END: (e) => {
      if (e.status === 'STUN' || e.status === 'FREEZE') {
        controlled.set(e.targetId, e.t)
      }
      if (e.status === 'ENDURE') {
        enduring.set(e.targetId, e.t)
      }
    },
    ENERGY: (e) => {
      expect(dead.has(e.targetId)).toBe(false)
      expect(e.delta).not.toBe(0)
      energy(e.targetId, e.targetEnergy)
    },
    SUMMON: onSummon,
    REVIVE: onRevive,
    DISPLACE: (e) => {
      expect(dead.has(e.unitId)).toBe(false)
      relocate(e.unitId, e.from, e.to)
    },
    DEATH: (e) => {
      // Une invocation suit son lanceur, dernier souffle ou non.
      if (!e.unitId.includes('+')) {
        expect(e.t).toBeGreaterThanOrEqual(enduring.get(e.unitId) ?? 0)
      }
      dead.add(e.unitId)
    },
  }
  /** Jamais deux unités vivantes sur une case. */
  const noOverlap = () => {
    const alive = units.filter((u) => !dead.has(u.id))
    const taken = new Set(alive.map((u) => cellKey(at.get(u.id) as Cell)))
    expect(taken.size).toBe(alive.length)
  }

  for (const [index, e] of result.log.entries()) {
    expect(e.t).toBeGreaterThanOrEqual(last)
    last = e.t
    const handle = handlers[e.type] as ((e: GridLogEntry) => void) | undefined
    handle?.(e)
    // Un échange tient en deux entrées : on ne regarde qu'après la seconde.
    const next = result.log[index + 1]
    const midSwap =
      e.type === 'DISPLACE' &&
      e.kind === 'SWAP' &&
      next?.type === 'DISPLACE' &&
      next.kind === 'SWAP' &&
      !sameCell(at.get(next.unitId) as Cell, next.to)
    if (!midSwap) {
      noOverlap()
    }
  }
  const end = result.log.at(-1)
  expect(end?.type === 'WIN' || end?.type === 'TIMEOUT').toBe(true)
  expect(result.won).toBe(end?.type === 'WIN' ? end.side : null)
}

const attacks = (log: GridLogEntry[]) =>
  log.filter(
    (e): e is Extract<GridLogEntry, { type: 'ATTACK' }> => e.type === 'ATTACK',
  )

describe('propriétés du moteur sur grille', () => {
  it('respecte les invariants du plateau sur 300 graines', () => {
    for (let i = 0; i < 300; i++) {
      checkInvariants(mirror(`inv-${i}`))
    }
  })

  it('ne favorise aucun camp en combat miroir', () => {
    let a = 0
    let decided = 0
    for (let i = 0; i < 1000; i++) {
      const { won } = simulateGridBattle(mirror(`eq-${i}`))
      if (won) {
        decided += 1
        a += won === 'A' ? 1 : 0
      }
    }
    expect(decided).toBeGreaterThan(900)
    expect(a / decided).toBeGreaterThan(0.45)
    expect(a / decided).toBeLessThan(0.55)
  })

  it('ne dépend pas de l’orientation d’une formation en miroir gauche-droite', () => {
    const cellsA = [
      { q: -3, r: 0 },
      { q: -3, r: 2 },
      { q: -2, r: -1 },
    ]
    // Miroir gauche-droite, puis la même paire retournée haut-bas.
    const leftRight = (c: Cell) => ({ q: -c.q, r: c.r + c.q })
    const upDown = (c: Cell) => ({ q: c.q, r: -c.r - c.q })
    const rate = (flip: (c: Cell) => Cell, tag: string) => {
      let a = 0
      for (let i = 0; i < 1000; i++) {
        const { won } = simulateGridBattle(
          battle(
            cellsA.map((c, n) => unit(`A${n}`, flip(c).q, flip(c).r)),
            cellsA.map((c, n) => {
              const at = flip(leftRight(c))
              return unit(`B${n}`, at.q, at.r)
            }),
            { seed: `${tag}-${i}` },
          ),
        )
        a += won === 'A' ? 1 : 0
      }
      return a / 1000
    }
    for (const r of [rate((c) => c, 'lr'), rate(upDown, 'ud')]) {
      expect(r).toBeGreaterThan(0.45)
      expect(r).toBeLessThan(0.55)
    }
  })

  it('un tireur derrière son tank n’est pas visé tant que le tank tient', () => {
    for (let i = 0; i < 50; i++) {
      const { log } = simulateGridBattle(
        battle(
          [
            unit('TANK', -1, 0, { hp: 5000, mobile: false }),
            unit('TIREUR', -3, 0, { range: 4 }),
          ],
          [unit('B0', 1, 0), unit('B1', 1, -1)],
          { seed: `dist-${i}` },
        ),
      )
      const tankDeath = log.findIndex(
        (e) => e.type === 'DEATH' && e.unitId === 'TANK',
      )
      const before = tankDeath === -1 ? log : log.slice(0, tankDeath)
      expect(attacks(before).some((e) => e.targetId === 'TIREUR')).toBe(false)
    }
  })

  it('un bloqueur immobile ferme un couloir', () => {
    const line = [-3, -2, -1, 0, 1, 2, 3].map((q) => ({ q, r: 0 }))
    const board = {
      id: 'couloir',
      cells: line,
      deployA: line.slice(0, 2),
      deployB: line.slice(5),
    }
    for (let i = 0; i < 20; i++) {
      const { log } = simulateGridBattle(
        battle(
          [
            unit('TIREUR', -3, 0, { range: 2, atk: 0 }),
            unit('BLOC', -2, 0, { mobile: false, atk: 0, hp: 100_000 }),
          ],
          [unit('B0', 2, 0)],
          { board, seed: `couloir-${i}`, rules: { timeoutMs: 20_000 } },
        ),
      )
      expect(attacks(log).length).toBeGreaterThan(0)
      expect(attacks(log).some((e) => e.targetId === 'TIREUR')).toBe(false)
    }
  })

  it('un obstacle se contourne à pied et ne gêne pas un tir', () => {
    const full = hexBoard(3)
    const rock = { q: 0, r: 0 }
    const board = {
      ...full,
      id: 'rocher',
      cells: full.cells.filter((c) => !sameCell(c, rock)),
      obstacles: [rock],
    }
    const target = unit('B0', 1, 0, { mobile: false, atk: 0 })
    for (let i = 0; i < 20; i++) {
      const seed = `rocher-${i}`
      const melee = simulateGridBattle(
        battle([unit('A0', -1, 0)], [target], { board, seed }),
      )
      const moves = melee.log.filter((e) => e.type === 'MOVE')
      expect(moves.length).toBeGreaterThan(0)
      expect(moves.some((e) => e.type === 'MOVE' && sameCell(e.to, rock))).toBe(
        false,
      )
      expect(melee.won).toBe('A')

      const ranged = simulateGridBattle(
        battle([unit('A0', -2, 0, { range: 4 })], [target], { board, seed }),
      )
      expect(ranged.log.some((e) => e.type === 'MOVE')).toBe(false)
      expect(ranged.won).toBe('A')
    }
  })
})

/** Les deux équipes miroir, chaque poste portant le sort donné. */
function spellMirror(
  spells: Spell[],
  seed: string,
  flip: (c: Cell) => Cell = (c) => c,
): GridBattleInput {
  const place = (team: GridUnit[]) =>
    team.map((u, i) => ({ ...u, cell: flip(u.cell), spell: spells[i] }))
  return battle(place(TEAM_A), place(TEAM_B), { seed })
}

const upDown = (c: Cell): Cell => ({ q: c.q, r: 0 - c.r - c.q })

// Postes : deux corps-à-corps, puis portées 3, 4 et 3.
const KIT_1 = [S.provocation, S.sautAssassin, S.coneGel, S.lignePoussee, S.soinNettoyage]
const KIT_2 = [S.rage, S.echange, S.grappin, S.poison, S.execution]

/** Quatre unités et une tourelle par camp. */
function turretBattle(seed: string): GridBattleInput {
  const turret = (id: string, q: number, r: number, spell: Spell) =>
    dummy(id, q, r, {
      atk: 100,
      basicAttack: false,
      energyPerSec: 25,
      spell,
    })
  return battle(
    [...TEAM_A.slice(0, 4), turret('A4', -2, 2, S.tourelleBouclier)],
    [...TEAM_B.slice(0, 4), turret('B4', 2, -2, S.tourelleMalus)],
    { seed },
  )
}

const winRate = (inputs: GridBattleInput[]) => {
  const won = inputs.map((input) => simulateGridBattle(input).won)
  const decided = won.filter((side) => side !== null)
  return decided.filter((side) => side === 'A').length / decided.length
}

const seeds = (count: number, tag: string) =>
  Array.from({ length: count }, (_, i) => `${tag}-${i}`)

describe('propriétés du moteur avec sorts', () => {
  it('respecte les invariants sur 300 graines par jeu de sorts', () => {
    for (const seed of seeds(300, 'inv-sorts')) {
      checkInvariants(spellMirror(KIT_1, seed))
      checkInvariants(spellMirror(KIT_2, seed))
    }
    for (const seed of seeds(100, 'inv-tourelles')) {
      checkInvariants(turretBattle(seed))
    }
  })

  it.each([
    ['premier jeu', KIT_1],
    ['second jeu', KIT_2],
  ])('ne favorise aucun camp en miroir : %s', (_nom, kit) => {
    for (const flip of [undefined, upDown]) {
      const rate = winRate(
        seeds(1000, 'eq-sorts').map((seed) => spellMirror(kit, seed, flip)),
      )
      expect(rate).toBeGreaterThan(0.45)
      expect(rate).toBeLessThan(0.55)
    }
  })

  it('chaque sort d’exemple est lancé au moins une fois', () => {
    const cast = new Set<string>()
    for (const seed of seeds(50, 'lance')) {
      for (const input of [
        spellMirror(KIT_1, seed),
        spellMirror(KIT_2, seed),
        turretBattle(seed),
      ]) {
        for (const e of ofType(simulateGridBattle(input).log, 'CAST')) {
          cast.add(e.spellId)
        }
      }
    }
    expect([...cast].sort()).toEqual(
      Object.values(S)
        .map((spell) => spell.id)
        .sort(),
    )
  })

  it('un combat avec sorts reste court à calculer', () => {
    const started = Date.now()
    for (const seed of seeds(200, 'perf')) {
      const { log } = simulateGridBattle(spellMirror(KIT_1, seed))
      expect(log.length).toBeLessThan(2000)
    }
    expect(Date.now() - started).toBeLessThan(2000)
  })
})

// Postes : deux corps-à-corps, puis portées 3, 4 et 3.
const KIT_3 = [C.frappeSoin, C.executeur, C.bombe, C.drain, C.donEnergie]
const KIT_4 = [C.dernierSouffle, C.volBonus, C.invocation, C.resurrection, S.rage]

describe('propriétés du moteur avec les briques des cartes', () => {
  it('respecte les invariants sur 300 graines par jeu de sorts', () => {
    for (const seed of seeds(300, 'inv-cartes')) {
      checkInvariants(spellMirror(KIT_3, seed))
      checkInvariants(spellMirror(KIT_4, seed))
    }
  })

  it.each([
    ['troisième jeu', KIT_3],
    ['quatrième jeu', KIT_4],
  ])('ne favorise aucun camp en miroir : %s', (_nom, kit) => {
    for (const flip of [undefined, upDown]) {
      const rate = winRate(
        seeds(1000, 'eq-cartes').map((seed) => spellMirror(kit, seed, flip)),
      )
      expect(rate).toBeGreaterThan(0.45)
      expect(rate).toBeLessThan(0.55)
    }
  })

  it('chaque brique est lancée et produit son entrée de journal', () => {
    const cast = new Set<string>()
    const seen = new Set<string>()
    for (const seed of seeds(50, 'lance-cartes')) {
      for (const kit of [KIT_3, KIT_4]) {
        for (const e of simulateGridBattle(spellMirror(kit, seed)).log) {
          if (e.type === 'CAST') {
            cast.add(e.spellId)
          }
          seen.add(e.type === 'DAMAGE' ? `DAMAGE:${e.kind}` : e.type)
          if (e.type === 'STATUS' && !e.resisted) {
            seen.add(`STATUS:${e.status}`)
          }
        }
      }
    }
    expect([...cast]).toEqual(
      expect.arrayContaining(Object.values(C).map((spell) => spell.id)),
    )
    expect([...seen]).toEqual(
      expect.arrayContaining([
        'ENERGY',
        'SUMMON',
        'REVIVE',
        'DAMAGE:EXECUTE',
        'DAMAGE:BOMB',
        'STATUS:ENDURE',
        'STATUS:BOMB',
      ]),
    )
  })

  it('rend le même journal pour la même graine', () => {
    for (const kit of [KIT_3, KIT_4]) {
      const input = spellMirror(kit, 'meme-graine')
      expect(simulateGridBattle(input).log).toEqual(
        simulateGridBattle(input).log,
      )
    }
  })

  it('finit presque toujours avant la limite de temps', () => {
    for (const kit of [KIT_3, KIT_4]) {
      const timeouts = seeds(500, 'temps').filter(
        (seed) => simulateGridBattle(spellMirror(kit, seed)).won === null,
      )
      expect(timeouts.length).toBeLessThan(25)
    }
  })
})
