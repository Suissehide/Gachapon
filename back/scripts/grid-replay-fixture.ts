// Écrit le combat de référence que le front rejoue dans ses tests : un vrai
// journal du moteur, avec boss, totems et sorts de zone.
//   npx tsx scripts/grid-replay-fixture.ts
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { towerFloorProfile } from '../prisma/seed/balance-calibration'
import { DEFAULT_BOARD } from '../src/main/domain/combat/grid/board'
import { simulateGridBattle } from '../src/main/domain/combat/grid/grid-simulator'
import { nameEncounter } from '../src/main/domain/content/monsters/encounter-names'
import { campaignEncounter } from '../src/main/domain/content/monsters/encounters'
import { gridReferenceTeam } from '../src/test/helpers/grid-calibration'

const teamA = gridReferenceTeam(towerFloorProfile(10), {
  size: 5,
  element: null,
  seed: 1,
})
const teamB = nameEncounter(campaignEncounter(9, 10), 'FR')
const { log, durationMs, won } = simulateGridBattle({
  board: DEFAULT_BOARD,
  teamA,
  teamB,
  seed: 'fixture',
})
const out = resolve(
  __dirname,
  '../../front/src/components/battle/gridProto/__fixtures__/battle.json',
)
writeFileSync(out, `${JSON.stringify({ won, durationMs, teamA, teamB, log })}\n`)
console.log(`${out} : ${log.length} entrées, ${durationMs} ms, vainqueur ${won}`)
