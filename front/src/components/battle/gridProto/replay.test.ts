import { describe, expect, it } from 'vitest'

import type { GridBattleBase, GridLogEntry } from '../../../api/combat.api.ts'
import fixture from './__fixtures__/battle.json'
import {
  type Fighter,
  initialFighters,
  replayWinner,
  stepReplay,
} from './replay.ts'

const battle = fixture as unknown as GridBattleBase

/** Joue tout le journal par pas de `stepMs` (un seul pas si infini). */
function play(stepMs: number): Fighter[] {
  const fighters = initialFighters(battle.teamA, battle.teamB)
  const cursor = { i: 0 }
  for (let until = stepMs; ; until += stepMs) {
    if (stepReplay(fighters, battle.log, cursor, until).done) {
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
