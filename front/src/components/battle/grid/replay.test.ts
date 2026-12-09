import { describe, expect, it } from 'vitest'

import type { GridBattleBase, GridLogEntry } from '../../../api/combat.api.ts'
import fixture from './__fixtures__/battle.json'
import gorgeFixture from './__fixtures__/battle-gorge.json'
import {
  boardCells,
  deployIds,
  type Fighter,
  initialFighters,
  obstacleCells,
  PLAIN_BOARD,
  replayWinner,
  rimCells,
  stepReplay,
} from './replay.ts'

const battle = fixture as unknown as GridBattleBase
const gorge = gorgeFixture as unknown as GridBattleBase

/**
 * Joue tout le journal par pas de `stepMs` (un seul pas si infini) ;
 * `onStep` regarde l'état après chaque pas.
 */
function play(
  stepMs: number,
  of: GridBattleBase = battle,
  onStep?: (fighters: Fighter[]) => void,
): Fighter[] {
  const fighters = initialFighters(of.teamA, of.teamB)
  const cursor = { i: 0 }
  for (let until = stepMs; ; until += stepMs) {
    const { done } = stepReplay(fighters, of.log, cursor, until)
    onStep?.(fighters)
    if (done) {
      return fighters
    }
  }
}

/**
 * Ce que le journal dit de la fin du combat : les morts, et les PV de chaque
 * unité dont le dernier changement de PV est donné tel quel par le journal
 * (un vol de vie ne donne que le soin, pas les PV du soigné).
 */
function expectedOutcome(log: GridLogEntry[]) {
  const dead = new Set<string>()
  const knownHp = new Map<string, number>()
  for (const e of log) {
    if (e.type === 'ATTACK' || e.type === 'DAMAGE') {
      knownHp.set(e.targetId, e.targetHp)
      if (e.healed) {
        knownHp.delete(e.type === 'ATTACK' ? e.attackerId : e.sourceId)
      }
    } else if (e.type === 'HEAL') {
      knownHp.set(e.targetId, e.targetHp)
    } else if (e.type === 'DEATH') {
      dead.add(e.unitId)
    } else if (e.type === 'REVIVE') {
      dead.delete(e.targetId)
      knownHp.set(e.targetId, e.hp)
    }
  }
  return { dead, knownHp }
}

const outcome = (fighters: Fighter[]) =>
  fighters
    .map((f) => ({
      id: f.id,
      hp: f.hp,
      alive: f.alive,
      c: f.c,
      r: f.r,
      shield: f.shield,
      statuses: f.statuses.map((s) => s.id).sort(),
    }))
    .sort((a, b) => a.id.localeCompare(b.id))

describe('lecture d’un combat de grille', () => {
  it('part des unités du serveur : toutes vivantes, pleines, côté A puis B', () => {
    const fighters = initialFighters(battle.teamA, battle.teamB)
    expect(fighters.map((f) => f.id)).toEqual(
      [...battle.teamA, ...battle.teamB].map((u) => u.id),
    )
    expect(fighters.map((f) => f.side)).toEqual([
      ...battle.teamA.map(() => 'A'),
      ...battle.teamB.map(() => 'B'),
    ])
    for (const f of fighters) {
      expect(f.alive).toBe(true)
      expect(f.hp).toBe(f.maxHp)
      expect(f.hp).toBeGreaterThan(0)
    }
    expect(fighters.find((f) => f.id === 'B0')?.boss).toBe(true)
  })

  it('joué d’un coup, il rend l’état que le journal décrit', () => {
    const fighters = play(Number.POSITIVE_INFINITY)
    const { dead, knownHp } = expectedOutcome(battle.log)
    expect(dead.size).toBeGreaterThan(0)
    expect(knownHp.size).toBeGreaterThan(0)
    for (const f of fighters) {
      expect(f.alive).toBe(!dead.has(f.id))
      expect(f.hp).toBeLessThanOrEqual(f.maxHp)
      if (f.alive && knownHp.has(f.id)) {
        expect(f.hp).toBe(knownHp.get(f.id))
      }
    }
  })

  it('par petits ou grands pas, l’état final est le même que d’un coup', () => {
    // Un seul pas, jusqu'à la fin du combat : c'est le saut de l'écran.
    const whole = outcome(play(battle.durationMs + 1))
    expect(outcome(play(250))).toEqual(whole)
    expect(outcome(play(1000))).toEqual(whole)
  })

  it('les invocations entrent avec un nom', () => {
    const fighters = initialFighters(battle.teamA, battle.teamB)
    stepReplay(
      fighters,
      battle.log,
      { i: 0 },
      Number.POSITIVE_INFINITY,
      'Invocation',
    )
    const summoned = fighters.filter((f) => f.id.includes('+'))
    expect(summoned.length).toBeGreaterThan(0)
    for (const f of summoned) {
      expect(f.name.length).toBeGreaterThan(0)
    }
  })

  it('lit le vainqueur sur le journal', () => {
    expect(replayWinner(battle.log)).toBe('A')
    const timeout: GridLogEntry[] = [{ t: 90000, type: 'TIMEOUT' }]
    expect(replayWinner(timeout)).toBeNull()
    expect(replayWinner([])).toBeNull()
  })
})

describe('plateau d’un combat', () => {
  const key = (at: { c: number; r: number }) => `${at.c},${at.r}`

  it('la plaine a ses 37 cases et aucun obstacle', () => {
    expect(boardCells(PLAIN_BOARD)).toHaveLength(37)
    expect(obstacleCells(PLAIN_BOARD)).toHaveLength(0)
  })

  it('un combat sans plateau se lit en plaine', () => {
    expect(battle.board).toBeUndefined()
    expect(boardCells(battle.board ?? PLAIN_BOARD)).toHaveLength(37)
  })

  it('un plateau rogné perd ses cases vides, sans rocher à leur place', () => {
    const board = {
      id: 'chasm',
      obstacles: [],
      holes: [
        { q: 0, r: 0 },
        { q: 0, r: 1 },
      ],
    }
    expect(boardCells(board)).toHaveLength(35)
    expect(obstacleCells(board)).toHaveLength(0)
  })

  it('un plateau qui annonce ses cases se dessine sur elles, quelle que soit sa taille', () => {
    const board = {
      id: 'corridor',
      obstacles: [],
      cells: [
        { q: -5, r: 2 },
        { q: -4, r: 2 },
        { q: 4, r: -2 },
      ],
      deployA: [{ q: -5, r: 2 }],
      deployB: [{ q: 4, r: -2 }],
    }
    expect(boardCells(board)).toHaveLength(3)
    expect(deployIds(board, 'A').size).toBe(1)
    expect(deployIds(board, 'B').size).toBe(1)
  })

  it('sans annonce, les camps sont les trois colonnes de chaque côté', () => {
    expect(deployIds(PLAIN_BOARD, 'A').size).toBe(15)
    expect(deployIds(PLAIN_BOARD, 'B').size).toBe(15)
  })

  it('le pourtour entoure le terrain sans mordre sur les vides', () => {
    expect(rimCells(PLAIN_BOARD)).toHaveLength(24)
    const lake = { id: 'x', obstacles: [], holes: [{ q: 0, r: 0 }] }
    expect(rimCells(lake)).toHaveLength(24)
  })

  it('le Défilé perd ses quatre cases d’obstacle', () => {
    const board = gorge.board
    if (!board) {
      throw new Error('le combat de référence du Défilé porte son plateau')
    }
    expect(board.id).toBe('gorge')
    const blocked = new Set(obstacleCells(board).map(key))
    expect(blocked.size).toBe(4)
    const cells = boardCells(board)
    expect(cells).toHaveLength(33)
    expect(cells.some((at) => blocked.has(key(at)))).toBe(false)
  })

  it('sur le Défilé, aucune unité ne se tient sur un obstacle, à aucun pas', () => {
    const blocked = new Set(obstacleCells(gorge.board ?? PLAIN_BOARD).map(key))
    let steps = 0
    const end = play(250, gorge, (fighters) => {
      steps++
      for (const f of fighters) {
        if (f.alive) {
          expect(blocked.has(key(f))).toBe(false)
        }
      }
    })
    expect(steps).toBeGreaterThan(10)
    expect(outcome(end)).toEqual(outcome(play(gorge.durationMs + 1, gorge)))
  })
})

describe('provocation', () => {
  it('garde le provocateur sur le statut de l’unité provoquée', () => {
    const fighters = initialFighters(battle.teamA, battle.teamB)
    const [taunter] = battle.teamA
    const [taunted] = battle.teamB
    const log = [
      {
        t: 100,
        type: 'STATUS',
        sourceId: taunter?.id,
        targetId: taunted?.id,
        status: 'TAUNT',
        durationMs: 2000,
      },
    ] as GridLogEntry[]
    stepReplay(fighters, log, { i: 0 }, 250)
    expect(fighters.find((f) => f.id === taunted?.id)?.statuses).toEqual([
      { id: 'TAUNT', until: 2100, source: taunter?.id },
    ])
  })
})

describe('statuts posés', () => {
  it('annonce chaque statut posé ou résisté, sans le bouclier', () => {
    const fighters = initialFighters(battle.teamA, battle.teamB)
    const [source] = battle.teamA
    const [target] = battle.teamB
    const status = (s: string, resisted?: string) => ({
      t: 100,
      type: 'STATUS',
      sourceId: source?.id,
      targetId: target?.id,
      status: s,
      durationMs: 2000,
      ...(resisted && { resisted }),
    })
    const log = [
      status('STUN'),
      status('FREEZE', 'CONTROL'),
      status('SHIELD'),
    ] as GridLogEntry[]
    const { afflictions } = stepReplay(fighters, log, { i: 0 }, 250)
    expect(afflictions).toEqual([
      {
        target: target?.id,
        source: source?.id,
        status: 'STUN',
        resisted: false,
      },
      {
        target: target?.id,
        source: source?.id,
        status: 'FREEZE',
        resisted: true,
      },
    ])
    // Le statut résisté ne s'installe pas.
    expect(
      fighters.find((f) => f.id === target?.id)?.statuses.map((s) => s.id),
    ).toEqual(['STUN', 'SHIELD'])
  })
})
