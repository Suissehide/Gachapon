// Écrit le combat de référence que le front rejoue dans ses tests : un vrai
// journal du moteur, avec boss, totems et sorts de zone, et un second sur un
// plateau à obstacles.
//   npx tsx scripts/grid-replay-fixture.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { towerFloorProfile } from '../prisma/seed/balance-calibration'
import { type Board, DEFAULT_BOARD } from '../src/main/domain/combat/grid/board'
import { simulateGridBattle } from '../src/main/domain/combat/grid/grid-simulator'
import {
  boardView,
  campaignBoard,
} from '../src/main/domain/content/monsters/encounter-boards'
import { nameEncounter } from '../src/main/domain/content/monsters/encounter-names'
import { campaignEncounter } from '../src/main/domain/content/monsters/encounters'
import { gridReferenceTeam } from '../src/test/helpers/grid-calibration'

const teamA = gridReferenceTeam(towerFloorProfile(10), {
  size: 5,
  element: null,
  seed: 1,
})
const fixtures = resolve(
  __dirname,
  '../../front/src/components/battle/grid/__fixtures__',
)

/** Joue un boss de campagne et écrit le combat ; `board` : le plateau annoncé. */
function write(file: string, chapter: number, board?: Board) {
  const teamB = nameEncounter(campaignEncounter(chapter, 10), 'FR')
  const { log, durationMs, won } = simulateGridBattle({
    board: board ?? DEFAULT_BOARD,
    teamA,
    teamB,
    seed: 'fixture',
  })
  const out = resolve(fixtures, file)
  writeFileSync(
    out,
    `${JSON.stringify({
      won,
      durationMs,
      teamA,
      teamB,
      log,
      ...(board && { board: boardView(board) }),
    })}\n`,
  )
  console.log(
    `${out} : ${log.length} entrées, ${durationMs} ms, vainqueur ${won}`,
  )
}

// Sans plateau : c'est aussi le rejeu d'avant les plateaux, lu en plaine.
write('battle.json', 9)
write('battle-gorge.json', 12, campaignBoard(12))
