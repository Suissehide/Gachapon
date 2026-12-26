import { describe, expect, it } from '@jest/globals'

import { campaignProfile } from '../../../prisma/seed/balance-calibration'
import {
  applyWeeklyModifiers,
  WEEKLY_CHALLENGE_MODIFIERS,
  type WeeklyChallengeModifier,
  weeklyRules,
} from '../../main/domain/campaign/weekly-challenge-rules'
import { seatUnits } from '../../main/domain/combat/grid/formation'
import { simulateGridBattle } from '../../main/domain/combat/grid/grid-simulator'
import { campaignBoard } from '../../main/domain/content/monsters/encounter-boards'
import {
  campaignEncounter,
  stageSize,
} from '../../main/domain/content/monsters/encounters'
import {
  counterElementOf,
  gridReferenceTeam,
} from '../helpers/grid-calibration'

// Garde du défi de la semaine : chaque modificateur, seul ou par paire,
// laisse au joueur de référence d'un niveau une vraie chance sans rendre le
// combat gagné d'avance. Le niveau seul est réglé à 88 % (campagne).
const RUNS = Number(process.env.WEEKLY_RUNS ?? 120)
// Moyenne sur les niveaux de l'échantillon, et plancher par niveau.
const BAND = { min: 0.45, max: 0.92, floor: 0.2 }
const STAGES = [
  [1, 5],
  [3, 9],
  [8, 5],
  [15, 9],
] as const

function winRate(
  chapter: number,
  index: number,
  modifiers: readonly WeeklyChallengeModifier[],
): number {
  const base = campaignEncounter(chapter, index)
  const enemies = applyWeeklyModifiers(base, modifiers)
  const element = counterElementOf(base)
  const board = campaignBoard(chapter, index)
  const profile = campaignProfile(chapter, index)
  let win = 0
  for (let i = 0; i < RUNS; i++) {
    const { won } = simulateGridBattle({
      board,
      teamA: seatUnits(
        gridReferenceTeam(profile, {
          size: stageSize(chapter),
          element,
          seed: i,
        }),
        board.deployA,
      ),
      teamB: seatUnits(enemies, board.deployB),
      seed: `defi-${chapter}-${index}-${i}`,
      rules: weeklyRules(modifiers),
    })
    win += won === 'A' ? 1 : 0
  }
  return win / RUNS
}

const pairs = WEEKLY_CHALLENGE_MODIFIERS.flatMap((a, i) =>
  WEEKLY_CHALLENGE_MODIFIERS.slice(i + 1).map((b) => [a, b] as const),
)

describe('défi de la semaine — calibration des modificateurs', () => {
  if (process.env.WEEKLY_RUNS) {
    it('référence sans modificateur', () => {
      console.log('BASE', STAGES.map(([c, i]) => winRate(c, i, []).toFixed(2)))
    })
  }

  it.each([
    ...WEEKLY_CHALLENGE_MODIFIERS.map((m) => [m] as const),
    ...pairs,
  ])('%s %s : jouable sans être gagné d’avance', (...modifiers) => {
    const rates = STAGES.map(([c, i]) => winRate(c, i, modifiers))
    if (process.env.WEEKLY_RUNS) {
      console.log(modifiers.join('+'), rates.map((r) => r.toFixed(2)))
    }
    const mean = rates.reduce((a, b) => a + b, 0) / rates.length
    expect(mean).toBeGreaterThanOrEqual(BAND.min)
    expect(mean).toBeLessThanOrEqual(BAND.max)
    // Aucun niveau ne doit devenir un mur.
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(BAND.floor)
  })
})
