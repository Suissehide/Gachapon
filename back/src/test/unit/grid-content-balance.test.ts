import { beforeAll, describe, expect, it } from '@jest/globals'

import {
  campaignProfile,
  towerFloorProfile,
  WANDERER_TARGET,
} from '../../../prisma/seed/balance-calibration'
import { TOWER_ELEMENTS } from '../../main/domain/tower/tower-slots'
import {
  campaignWinRateOnGrid,
  towerWinRateOnGrid,
  wandererWinRateOnGrid,
} from '../helpers/grid-calibration'

// Garde du contenu de grille : sur un échantillon de combats, le joueur de
// référence gagne au taux visé, avec l'échelle de la table et les graines du
// réglage (scripts/grid-fit-content.ts). C'est une relecture du réglage, pas
// une mesure d'équilibre : elle dit qu'une fiche de monstre, une règle du
// moteur ou une stat a bougé depuis, rien sur des combats neufs — pour cela,
// `npx tsx scripts/grid-fit-content.ts validate`. Quand elle casse : relancer
// le réglage puis `freeze`, ne pas élargir la tolérance.
const TOLERANCE = 0.08

type Sample = { label: string; target: number; measure: () => number }

const CHAPTERS = [1, 2, 3, 8, 15, 20]
const SAMPLES: Sample[] = [
  ...CHAPTERS.flatMap((chapter) =>
    [1, 5, 10].map((index) => ({
      label: `campagne ${chapter}-${index}`,
      target: campaignProfile(chapter, index).target,
      measure: () => campaignWinRateOnGrid(chapter, index),
    })),
  ),
  ...[3, 15].flatMap((chapter) =>
    [3, 7].map((index) => ({
      label: `errant ${chapter}-${index}`,
      target: WANDERER_TARGET,
      measure: () => wandererWinRateOnGrid(chapter, index),
    })),
  ),
  ...TOWER_ELEMENTS.flatMap((element) =>
    [1, 10, 20].map((floor) => ({
      label: `tour ${element} ${floor}`,
      target: towerFloorProfile(floor).target,
      measure: () => towerWinRateOnGrid(element, floor),
    })),
  ),
]

describe('équilibre du contenu de grille', () => {
  const measured = new Map<string, number>()

  beforeAll(() => {
    for (const sample of SAMPLES) {
      measured.set(sample.label, sample.measure())
    }
  })

  it.each(SAMPLES.map((s) => [s.label, s] as const))('%s tient sa cible', (label, sample) => {
    const rate = measured.get(label) ?? -1
    expect(Math.abs(rate - sample.target)).toBeLessThanOrEqual(TOLERANCE + 1e-9)
  })
})
